const express = require("express");
const router = express.Router();
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { OAuth2Client } = require("google-auth-library");
const User = require("../models/User");
const Meal = require("../models/Meal");
const auth = require("../middleware/auth");

const JWT_SECRET = process.env.JWT_SECRET || "devsecret";
const DAILY_SCAN_LIMIT = Number(process.env.DAILY_SCAN_LIMIT) || 15;
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

const getTodayIST = () =>
  new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });

const isAdminEmail = (email) => {
  const adminEmail = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  return Boolean(adminEmail && email.trim().toLowerCase() === adminEmail);
};

const getScanQuota = (user) => {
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
};

const formatUser = (user) => ({
  id: user._id,
  name: user.name,
  email: user.email,
  avatar: user.avatar || "",
  role: user.role || "user",
  authProvider: user.authProvider || "local",
  scanQuota: getScanQuota(user),
  age: user.age || null,
  gender: user.gender || "male",
  height: user.height || null,
  weight: user.weight || null,
  activityLevel: user.activityLevel || "moderate",
  goalType: user.goalType || "cut",
  dailyGoals: user.dailyGoals || {
    calories: 2200,
    protein_g: 150,
    carbs_g: 220,
    fat_g: 70,
  },
});

// POST /auth/signup
router.post("/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "All fields required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existingUser = await User.findOne({ email: normalizedEmail });
    if (existingUser) {
      return res.status(400).json({ message: "User already exists. Please login instead." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = await User.create({
      name: name.trim(),
      email: normalizedEmail,
      password: hashedPassword,
      authProvider: "local",
      role: isAdminEmail(normalizedEmail) ? "admin" : "user",
      lastActiveAt: new Date(),
    });

    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: "7d" });
    res.status(201).json({ token, user: formatUser(user) });
  } catch (err) {
    console.error("Signup error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// POST /auth/login
router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "All fields required" });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await User.findOne({ email: normalizedEmail });
    if (!user) return res.status(400).json({ message: "Invalid credentials" });

    if (user.isBanned) {
      return res.status(403).json({ message: "This account has been suspended." });
    }

    if (!user.password) {
      return res.status(400).json({
        message: "This account uses Google Sign-In. Please click Continue with Google.",
      });
    }

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ message: "Invalid credentials" });

    if (isAdminEmail(user.email) && user.role !== "admin") {
      user.role = "admin";
    }
    user.lastActiveAt = new Date();
    await user.save();

    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: "7d" });
    res.json({ token, user: formatUser(user) });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ message: "Server error" });
  }
});

// POST /auth/google — Real Google OAuth 2.0 Sign-In / Sign-Up
router.post("/google", async (req, res) => {
  try {
    const { credential } = req.body;
    if (!credential) {
      return res.status(400).json({ message: "Missing Google credential token" });
    }
    if (!process.env.GOOGLE_CLIENT_ID) {
      return res.status(500).json({ message: "GOOGLE_CLIENT_ID is not configured on server" });
    }

    const ticket = await googleClient.verifyIdToken({
      idToken: credential,
      audience: process.env.GOOGLE_CLIENT_ID,
    });

    const payload = ticket.getPayload();
    if (!payload || !payload.email || !payload.email_verified) {
      return res.status(401).json({ message: "Google account email is not verified" });
    }

    const normalizedEmail = payload.email.trim().toLowerCase();
    const shouldBeAdmin = isAdminEmail(normalizedEmail);

    let user = await User.findOne({
      $or: [{ googleId: payload.sub }, { email: normalizedEmail }],
    });

    if (user) {
      if (user.isBanned) {
        return res.status(403).json({ message: "This account has been suspended." });
      }
      user.googleId = payload.sub;
      if (payload.picture) user.avatar = payload.picture;
      if (user.authProvider === "local") user.authProvider = "both";
      if (shouldBeAdmin) user.role = "admin";
      user.lastActiveAt = new Date();
      await user.save();
    } else {
      user = await User.create({
        name: payload.name || normalizedEmail.split("@")[0],
        email: normalizedEmail,
        googleId: payload.sub,
        avatar: payload.picture || "",
        authProvider: "google",
        role: shouldBeAdmin ? "admin" : "user",
        lastActiveAt: new Date(),
      });
    }

    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: "7d" });
    res.json({ token, user: formatUser(user) });
  } catch (err) {
    console.error("Google auth error:", err.message);
    res.status(401).json({ message: "Google sign-in verification failed. Please try again." });
  }
});

// POST /auth/demo — 1-Click Recruiter Demo Login with auto-seeded dashboard data
router.post("/demo", async (req, res) => {
  try {
    const demoEmail = "demo@nutritrack.ai";
    let user = await User.findOne({ email: demoEmail });

    if (!user) {
      const hashedPassword = await bcrypt.hash("demo1234", 10);
      user = await User.create({
        name: "Demo Athlete",
        email: demoEmail,
        password: hashedPassword,
        authProvider: "local",
        role: "user",
        goalType: "cut",
        dailyGoals: {
          calories: 2200,
          protein_g: 165,
          carbs_g: 200,
          fat_g: 65,
        },
      });
    }

    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const todayCount = await Meal.countDocuments({
      userId: user._id,
      date: { $gte: startOfToday },
    });

    if (todayCount === 0) {
      const now = new Date();
      const daysAgo = (d, hour = 13) => {
        const dt = new Date(now);
        dt.setDate(dt.getDate() - d);
        dt.setHours(hour, 15, 0, 0);
        return dt;
      };

      const seedMeals = [
        {
          userId: user._id,
          mealType: "Breakfast",
          dishSummary: "Boiled Whole Eggs & Multigrain Toast",
          items: [
            {
              name: "Boiled Whole Eggs (4 large)",
              grams: 200,
              portionNote: "4 whole eggs",
              calories: 310,
              protein_g: 26,
              carbs_g: 2.2,
              fat_g: 21.2,
              fiber_g: 0,
              confidence: 0.96,
            },
            {
              name: "Multigrain Toast",
              grams: 65,
              portionNote: "2 slices",
              calories: 172,
              protein_g: 7.5,
              carbs_g: 29,
              fat_g: 2.6,
              fiber_g: 4.5,
              confidence: 0.93,
            },
          ],
          totals: { calories: 482, protein_g: 33.5, carbs_g: 31.2, fat_g: 23.8, fiber_g: 4.5 },
          healthScore: 9,
          aiTip: "Strong protein start—pair with a handful of spinach or berries for extra micronutrients.",
          engine: "gemini-vision",
          date: daysAgo(0, 8),
        },
        {
          userId: user._id,
          mealType: "Lunch",
          dishSummary: "Herb Grilled Chicken Breast, Steamed Rice & Cucumber Salad",
          items: [
            {
              name: "Grilled Chicken Breast",
              grams: 220,
              portionNote: "1 large fillet",
              calories: 363,
              protein_g: 68.2,
              carbs_g: 0,
              fat_g: 7.9,
              fiber_g: 0,
              confidence: 0.95,
            },
            {
              name: "Steamed Basmati Rice",
              grams: 160,
              portionNote: "1 medium bowl",
              calories: 208,
              protein_g: 4.3,
              carbs_g: 44.8,
              fat_g: 0.5,
              fiber_g: 0.6,
              confidence: 0.94,
            },
            {
              name: "Cucumber & Tomato Salad",
              grams: 100,
              portionNote: "1 side bowl",
              calories: 20,
              protein_g: 0.8,
              carbs_g: 3.8,
              fat_g: 0.2,
              fiber_g: 1.2,
              confidence: 0.91,
            },
          ],
          totals: { calories: 591, protein_g: 73.3, carbs_g: 48.6, fat_g: 8.6, fiber_g: 1.8 },
          healthScore: 9,
          aiTip: "High-protein, low-fat recovery plate with balanced glycogen replenishment.",
          engine: "gemini-vision",
          date: daysAgo(0, 13),
        },
        {
          userId: user._id,
          mealType: "Dinner",
          dishSummary: "Tandoori Chicken & Whole Wheat Chapati",
          items: [{ name: "Tandoori Chicken & 2 Chapatis", grams: 340, calories: 1940, protein_g: 158, carbs_g: 185, fat_g: 58, fiber_g: 22, confidence: 0.94 }],
          totals: { calories: 1940, protein_g: 158, carbs_g: 185, fat_g: 58, fiber_g: 22 },
          healthScore: 8,
          engine: "gemini-vision",
          date: daysAgo(1, 20),
        },
        {
          userId: user._id,
          mealType: "Dinner",
          dishSummary: "Paneer Tikka Bowl & Dal Tadka",
          items: [{ name: "Paneer Tikka & Dal Bowl", grams: 400, calories: 2150, protein_g: 145, carbs_g: 210, fat_g: 72, fiber_g: 25, confidence: 0.92 }],
          totals: { calories: 2150, protein_g: 145, carbs_g: 210, fat_g: 72, fiber_g: 25 },
          healthScore: 8,
          engine: "gemini-vision",
          date: daysAgo(2, 19),
        },
        {
          userId: user._id,
          mealType: "Lunch",
          dishSummary: "Egg Bhurji, Chicken Bowl & Rice",
          items: [{ name: "Daily Logged Meals", grams: 500, calories: 2050, protein_g: 162, carbs_g: 190, fat_g: 62, fiber_g: 19, confidence: 0.95 }],
          totals: { calories: 2050, protein_g: 162, carbs_g: 190, fat_g: 62, fiber_g: 19 },
          healthScore: 9,
          engine: "gemini-vision",
          date: daysAgo(3, 14),
        },
        {
          userId: user._id,
          mealType: "Dinner",
          dishSummary: "High-Protein Chicken Stir Fry",
          items: [{ name: "Daily Logged Meals", grams: 480, calories: 2280, protein_g: 170, carbs_g: 220, fat_g: 68, fiber_g: 21, confidence: 0.93 }],
          totals: { calories: 2280, protein_g: 170, carbs_g: 220, fat_g: 68, fiber_g: 21 },
          healthScore: 8,
          engine: "gemini-vision",
          date: daysAgo(4, 20),
        },
        {
          userId: user._id,
          mealType: "Lunch",
          dishSummary: "Grilled Fish & Quinoa Salad",
          items: [{ name: "Daily Logged Meals", grams: 420, calories: 1890, protein_g: 152, carbs_g: 175, fat_g: 54, fiber_g: 24, confidence: 0.94 }],
          totals: { calories: 1890, protein_g: 152, carbs_g: 175, fat_g: 54, fiber_g: 24 },
          healthScore: 9,
          engine: "gemini-vision",
          date: daysAgo(5, 13),
        },
      ];

      await Meal.insertMany(seedMeals);
    }

    user.lastActiveAt = new Date();
    await user.save();

    const token = jwt.sign({ id: user._id }, JWT_SECRET, { expiresIn: "7d" });
    res.json({ token, user: formatUser(user) });
  } catch (err) {
    console.error("Demo login error:", err);
    res.status(500).json({ message: "Failed to initialize demo account" });
  }
});

// GET /auth/me
router.get("/me", auth, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json({ user: formatUser(user) });
  } catch (err) {
    res.status(500).json({ message: "Server error" });
  }
});

// PUT /auth/goals — Update body stats + custom daily macro targets
router.put("/goals", auth, async (req, res) => {
  try {
    const {
      calories,
      protein_g,
      carbs_g,
      fat_g,
      goalType,
      age,
      gender,
      height,
      weight,
      activityLevel,
    } = req.body;

    const update = {
      ...(goalType && { goalType }),
      ...(age !== undefined && age !== "" && { age: Number(age) }),
      ...(gender && { gender }),
      ...(height !== undefined && height !== "" && { height: Number(height) }),
      ...(weight !== undefined && weight !== "" && { weight: Number(weight) }),
      ...(activityLevel && { activityLevel }),
      dailyGoals: {
        calories: Math.max(1000, Number(calories) || 2200),
        protein_g: Math.max(30, Number(protein_g) || 150),
        carbs_g: Math.max(20, Number(carbs_g) || 220),
        fat_g: Math.max(15, Number(fat_g) || 70),
      },
    };

    const user = await User.findByIdAndUpdate(req.user.id, update, { new: true });
    if (!user) return res.status(404).json({ message: "User not found" });
    res.json({ message: "Profile & goals updated", user: formatUser(user) });
  } catch (err) {
    console.error("Update goals error:", err);
    res.status(500).json({ message: "Failed to update goals" });
  }
});

module.exports = router;