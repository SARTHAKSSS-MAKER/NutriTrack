const dns = require("dns");
dns.setDefaultResultOrder("ipv4first");
require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const { spawn } = require("child_process");
const { GoogleGenAI } = require("@google/genai");

const auth = require("./middleware/auth");
const User = require("./models/User");
const authRoutes = require("./routes/auth");
const mealRoutes = require("./routes/meals");
const adminRoutes = require("./routes/admin");

const app = express();
const DAILY_SCAN_LIMIT = Number(process.env.DAILY_SCAN_LIMIT) || 15;
const textCache = new Map();

// ---------------- Middleware ----------------
app.use(express.json({ limit: "10mb" }));

const allowedOrigins = (process.env.FRONTEND_URL || "http://localhost:3000")
  .split(",")
  .map((o) => o.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin) || allowedOrigins.includes("*")) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);

// ---------------- MongoDB ----------------
mongoose
  .connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB connected"))
  .catch((err) => console.error("❌ MongoDB connection error:", err));

// ---------------- Scan Quota Helpers (15/day for users, Unlimited for Admin) ----------------
function getTodayIST() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
}

function buildQuotaPayload(user) {
  const isAdmin = user.role === "admin";
  const today = getTodayIST();
  const used = user.lastScanDate === today ? user.dailyScans || 0 : 0;
  return {
    used,
    limit: isAdmin ? null : DAILY_SCAN_LIMIT,
    remaining: isAdmin ? null : Math.max(0, DAILY_SCAN_LIMIT - used),
    unlimited: isAdmin,
    totalScans: user.totalScans || 0,
  };
}

function hasQuotaRemaining(user) {
  if (user.role === "admin") return true;
  const today = getTodayIST();
  const used = user.lastScanDate === today ? user.dailyScans || 0 : 0;
  return used < DAILY_SCAN_LIMIT;
}

async function consumeScanQuota(user) {
  const today = getTodayIST();
  if (user.lastScanDate !== today) {
    user.dailyScans = 1;
    user.lastScanDate = today;
  } else {
    user.dailyScans = (user.dailyScans || 0) + 1;
  }
  user.totalScans = (user.totalScans || 0) + 1;
  user.lastActiveAt = new Date();
  await User.updateOne(
    { _id: user._id },
    {
      $set: {
        dailyScans: user.dailyScans,
        lastScanDate: user.lastScanDate,
        totalScans: user.totalScans,
        lastActiveAt: user.lastActiveAt,
      },
    }
  );
  return buildQuotaPayload(user);
}

// ---------------- Gemini Vision Client ----------------
const ai = process.env.GEMINI_API_KEY
  ? new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY })
  : null;

const VISION_MODELS = ["gemini-3.5-flash-lite", "gemini-4-hydrogen"];
const TEXT_MODELS = ["gemini-3.5-flash-lite", "gemini-4-hydrogen"];

function withTimeout(promise, ms, label) {
  return Promise.race([
    promise,
    new Promise((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out after ${ms / 1000}s`)), ms)
    ),
  ]);
}

async function generateStructuredJSON(contents, models = VISION_MODELS) {
  if (!ai) {
    throw new Error("GEMINI_API_KEY is missing in backend/.env");
  }

  let lastError;
  for (const model of models) {
    const t0 = Date.now();
    try {
      console.log(`🤖 Calling ${model}...`);
      const config = {
        responseMimeType: "application/json",
        maxOutputTokens: 700,
        thinkingConfig: {
          thinkingLevel: model === "gemini-3.5-flash-lite" ? "minimal" : "low",
        },
      };

      const response = await withTimeout(
        ai.models.generateContent({ model, contents, config }),
        10000,
        model
      );

      const rawText = (response.text || "").trim();
      const cleaned = rawText
        .replace(/^```json\s*/i, "")
        .replace(/^```\s*/i, "")
        .replace(/```$/i, "")
        .trim();

      console.log(`✅ ${model} finished in ${Date.now() - t0}ms`);
      return { data: JSON.parse(cleaned), modelUsed: model };
    } catch (err) {
      console.warn(`⚠️ ${model} failed in ${Date.now() - t0}ms:`, err.message);
      lastError = err;
    }
  }
  throw lastError;
}

const NUTRITION_PROMPT = `You are a precision sports nutritionist and computer-vision food analyst.
Analyze the uploaded food image carefully. Identify EVERY distinct food item visible on the plate/bowl (including Indian, Asian, and global dishes, gravies, rice, rotis, chutneys, sides, and cooking oils where visible).

Estimate realistic portion weights in grams using visual cues (plate diameter, bowl depth, utensils, hand/cutlery scale, standard piece counts).

Return ONLY valid JSON with this exact structure:
{
  "isFood": true,
  "dishSummary": "Short catchy title for the whole meal (e.g., Tandoori Chicken, Steamed Rice & Mint Chutney)",
  "suggestedMealType": "Breakfast | Lunch | Dinner | Snack",
  "items": [
    {
      "name": "Specific dish name (e.g., Roasted Tandoori Chicken)",
      "estimatedGrams": 240,
      "portionNote": "e.g., 2 medium drumsticks + thigh",
      "per100g": {
        "calories": 195,
        "protein_g": 26.5,
        "carbs_g": 2.0,
        "fat_g": 9.2,
        "fiber_g": 0.4
      },
      "confidence": 0.94
    }
  ],
  "healthScore": 8,
  "aiTip": "One concise, practical nutrition tip tailored to this meal (max 22 words)."
}

Rules:
- If the image does NOT contain food or beverages, return {"isFood": false, "error": "No food detected in this image. Please snap a clear photo of your meal."}.
- All numeric values must be realistic numbers (never strings or null) matching USDA / IFCT (Indian Food Composition Tables) standards.
- confidence must be between 0.50 and 0.99.
- healthScore must be an integer from 1 to 10.`;

// ---------------- Multer Memory Upload ----------------
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },
});

const UPLOAD_DIR = path.join(__dirname, "uploads");
if (!fs.existsSync(UPLOAD_DIR)) fs.mkdirSync(UPLOAD_DIR);

// ---------------- Routes ----------------
app.use("/auth", authRoutes);
app.use("/meals", mealRoutes);
app.use("/admin", adminRoutes);

app.get("/", (req, res) => {
  res.json({
    status: "ok",
    service: "NutriTrack 2.0 Hybrid AI API",
    geminiReady: Boolean(ai),
    googleAuthReady: Boolean(process.env.GOOGLE_CLIENT_ID),
  });
});

// Helper: run local TensorFlow CNN (food_model.h5)
function runLocalCNN(buffer, originalname) {
  return new Promise((resolve, reject) => {
    const tempPath = path.join(
      UPLOAD_DIR,
      `${Date.now()}${path.extname(originalname || ".jpg")}`
    );
    fs.writeFileSync(tempPath, buffer);

    const pythonExecutable = process.env.PYTHON_PATH || "python";
    const pythonScript = path.join(__dirname, "../ml-model/predict.py");
    const python = spawn(pythonExecutable, [pythonScript, tempPath]);

    let result = "";
    let stderr = "";

    python.stdout.on("data", (d) => (result += d.toString()));
    python.stderr.on("data", (d) => (stderr += d.toString()));

    python.on("close", (code) => {
      fs.unlink(tempPath, () => {});
      if (code !== 0) {
        return reject(new Error(stderr || `CNN exited with code ${code}`));
      }
      try {
        resolve(JSON.parse(result.trim()));
      } catch (err) {
        reject(new Error(`Failed to parse CNN output: ${result}`));
      }
    });
  });
}

// ---------------- POST /analyze/food-image (Protected + 15/day Quota) ----------------
app.post("/analyze/food-image", auth, upload.single("image"), async (req, res) => {
  if (!req.file) {
    return res.status(400).json({ message: "No image uploaded" });
  }

  const mode = (req.body.mode || "ai").toLowerCase();
  const startTime = Date.now();

  try {
    if (mode === "cnn") {
      const cnnOut = await runLocalCNN(req.file.buffer, req.file.originalname);
      if (cnnOut.error) {
        return res.status(500).json({ message: cnnOut.error });
      }

      const prettyName = cnnOut.label
        .replace(/_/g, " ")
        .replace(/\b\w/g, (c) => c.toUpperCase());
      const per100g = {
        calories: cnnOut.nutrition?.calories || 150,
        protein_g: cnnOut.nutrition?.protein_g || 8,
        carbs_g: cnnOut.nutrition?.carbs_g || 15,
        fat_g: cnnOut.nutrition?.fat_g || 5,
        fiber_g: cnnOut.nutrition?.fiber_g || 2,
      };

      return res.json({
        isFood: true,
        engine: "local-cnn",
        modelUsed: "Custom TensorFlow CNN (food_model.h5)",
        latencyMs: Date.now() - startTime,
        scanQuota: buildQuotaPayload(req.userDoc),
        dishSummary: prettyName,
        suggestedMealType: "Lunch",
        items: [
          {
            name: prettyName,
            estimatedGrams: 150,
            portionNote: "Default serving (adjust slider)",
            per100g,
            confidence: cnnOut.confidence || 0.75,
          },
        ],
        healthScore: 7,
        aiTip:
          "Classified via custom 11-class TensorFlow CNN. Switch to Vision AI for automatic portion weights & multi-item plates.",
        label: cnnOut.label,
        confidence: cnnOut.confidence,
        nutrition: per100g,
      });
    }

    // Check daily Gemini AI scan limit before calling API
    if (!hasQuotaRemaining(req.userDoc)) {
      return res.status(429).json({
        message: `Daily AI scan limit (${DAILY_SCAN_LIMIT}/day) reached. Resets at midnight IST.`,
        scanQuota: buildQuotaPayload(req.userDoc),
      });
    }

    const contents = [
      {
        inlineData: {
          mimeType: req.file.mimetype || "image/jpeg",
          data: req.file.buffer.toString("base64"),
        },
      },
      { text: NUTRITION_PROMPT },
    ];

    const { data, modelUsed } = await generateStructuredJSON(contents);

    if (data.isFood === false) {
      return res.status(422).json({
        isFood: false,
        message: data.error || "No food detected in this photo. Try a clearer meal shot!",
        scanQuota: buildQuotaPayload(req.userDoc),
      });
    }

    const updatedQuota = await consumeScanQuota(req.userDoc);
    const items = Array.isArray(data.items) ? data.items : [];
    const primary = items[0];

    return res.json({
      isFood: true,
      engine: "gemini-vision",
      modelUsed,
      latencyMs: Date.now() - startTime,
      scanQuota: updatedQuota,
      dishSummary: data.dishSummary || primary?.name || "Detected Meal",
      suggestedMealType: data.suggestedMealType || "Lunch",
      items: items.map((it) => ({
        name: it.name || "Food Item",
        estimatedGrams: Math.max(10, Math.round(Number(it.estimatedGrams) || 150)),
        portionNote: it.portionNote || "Estimated visually",
        per100g: {
          calories: Number(it.per100g?.calories) || 0,
          protein_g: Number(it.per100g?.protein_g) || 0,
          carbs_g: Number(it.per100g?.carbs_g) || 0,
          fat_g: Number(it.per100g?.fat_g) || 0,
          fiber_g: Number(it.per100g?.fiber_g) || 0,
        },
        confidence: Number(it.confidence) || 0.92,
      })),
      healthScore: Math.min(10, Math.max(1, Math.round(Number(data.healthScore) || 7))),
      aiTip: data.aiTip || "Balanced meal logged—stay hydrated throughout the day!",
      label: data.dishSummary || primary?.name || "meal",
      confidence: primary?.confidence || 0.92,
      nutrition: primary?.per100g || {},
    });
  } catch (err) {
    console.error("❌ Analysis error:", err);
    return res.status(500).json({
      message: err.message || "AI analysis failed. Check GEMINI_API_KEY and try again.",
    });
  }
});

// ---------------- POST /analyze/text (Protected + 15/day Quota) ----------------
app.post("/analyze/text", auth, async (req, res) => {
  const { query } = req.body;
  if (!query || !query.trim()) {
    return res.status(400).json({ message: "Please describe what you ate." });
  }

  const normalized = query.trim().toLowerCase();
  const startTime = Date.now();

  if (textCache.has(normalized)) {
    return res.json({
      ...textCache.get(normalized),
      cached: true,
      scanQuota: buildQuotaPayload(req.userDoc),
      latencyMs: Date.now() - startTime,
    });
  }

  if (!hasQuotaRemaining(req.userDoc)) {
    return res.status(429).json({
      message: `Daily AI scan limit (${DAILY_SCAN_LIMIT}/day) reached. Resets at midnight IST.`,
      scanQuota: buildQuotaPayload(req.userDoc),
    });
  }

  try {
    const prompt = `Return ONLY valid JSON with USDA/Indian (IFCT) nutrition for: "${query.trim()}".
Schema:
{"isFood":true,"dishSummary":"short title","suggestedMealType":"Breakfast|Lunch|Dinner|Snack","items":[{"name":"item","estimatedGrams":200,"portionNote":"e.g. 6 whole eggs","per100g":{"calories":155,"protein_g":13,"carbs_g":1.1,"fat_g":11,"fiber_g":0},"confidence":0.96}],"healthScore":8,"aiTip":"1 short tip (max 18 words)"}`;

    const { data, modelUsed } = await generateStructuredJSON(
      [{ text: prompt }],
      TEXT_MODELS
    );

    const updatedQuota = await consumeScanQuota(req.userDoc);
    const payload = {
      ...data,
      engine: "gemini-text",
      modelUsed,
    };

    if (textCache.size > 100) textCache.clear();
    textCache.set(normalized, payload);

    return res.json({
      ...payload,
      scanQuota: updatedQuota,
      latencyMs: Date.now() - startTime,
    });
  } catch (err) {
    console.error("❌ Text analysis error:", err);
    return res.status(500).json({
      message: err.message || "Failed to analyze meal text.",
    });
  }
});

// ---------------- Start Server ----------------
const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`✅ NutriTrack 2.0 Backend running at http://localhost:${PORT}`);
});