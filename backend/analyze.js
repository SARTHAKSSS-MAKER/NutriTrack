const express = require("express");
const router = express.Router();
const multer = require("multer");
const { spawn } = require("child_process");
const fs = require("fs");
const path = require("path");
const Food = require("../models/Food");

// multer setup
const upload = multer({ dest: "uploads/" });

// POST /analyze/food-image
router.post("/food-image", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No file uploaded" });

    // Call your Python ML model
    const python = spawn("python", ["ml/predict.py", req.file.path]);

    let dataString = "";
    python.stdout.on("data", (data) => {
      dataString += data.toString();
    });

    python.stderr.on("data", (data) => {
      console.error("Python error:", data.toString());
    });

    python.on("close", async (code) => {
      // delete temp image after processing
      fs.unlink(req.file.path, () => {});

      try {
        const parsed = JSON.parse(dataString); // { label, confidence, nutrition }

        // Normalize nutrition fields
        const nutrition = parsed.nutrition || {};
        const foodFields = {
          name: parsed.label,
          calories: nutrition.calories ?? nutrition.calories_kcal ?? 0,
          protein: nutrition.protein ?? nutrition.protein_g ?? 0,
          carbs: nutrition.carbs ?? nutrition.carbs_g ?? 0,
          fat: nutrition.fat ?? nutrition.fat_g ?? 0,
          nutritionRaw: nutrition
        };

        // ✅ Check if food already exists in DB (case-insensitive)
        let food = await Food.findOne({
          name: { $regex: new RegExp("^" + parsed.label + "$", "i") }
        });

        if (!food) {
          food = await Food.create(foodFields);
          console.log("Created new Food:", food.name);
        }

        res.json({
          label: parsed.label,
          confidence: parsed.confidence,
          nutrition: nutrition,
          foodId: food._id
        });
      } catch (err) {
        console.error("Parse/DB error:", err, "Raw stdout:", dataString);
        res.status(500).json({ error: "Failed to process food analysis" });
      }
    });
  } catch (err) {
    console.error("Analyze route error:", err);
    res.status(500).json({ error: "Server error" });
  }
});

module.exports = router;