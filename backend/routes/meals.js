const express = require("express");
const router = express.Router();
const mongoose = require("mongoose");
const Meal = require("../models/Meal");
const User = require("../models/User");
const auth = require("../middleware/auth");

const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

// POST /meals — Save a scanned or manually logged multi-item meal
router.post("/", auth, async (req, res) => {
  try {
    const { mealType, dishSummary, items, healthScore, aiTip, engine } = req.body;

    if (!Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ message: "At least one food item is required" });
    }

    const sanitizedItems = items.map((item) => ({
      name: String(item.name || "Food Item").trim(),
      grams: Math.max(1, Number(item.grams) || 100),
      portionNote: String(item.portionNote || ""),
      calories: round1(item.calories),
      protein_g: round1(item.protein_g),
      carbs_g: round1(item.carbs_g),
      fat_g: round1(item.fat_g),
      fiber_g: round1(item.fiber_g),
      confidence: Number(item.confidence) || 0.9,
    }));

    const totals = sanitizedItems.reduce(
      (acc, item) => ({
        calories: round1(acc.calories + item.calories),
        protein_g: round1(acc.protein_g + item.protein_g),
        carbs_g: round1(acc.carbs_g + item.carbs_g),
        fat_g: round1(acc.fat_g + item.fat_g),
        fiber_g: round1(acc.fiber_g + item.fiber_g),
      }),
      { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 }
    );

    const meal = await Meal.create({
      userId: new mongoose.Types.ObjectId(req.user.id),
      mealType: ["Breakfast", "Lunch", "Dinner", "Snack"].includes(mealType)
        ? mealType
        : "Lunch",
      dishSummary:
        dishSummary?.trim() || sanitizedItems.map((i) => i.name).join(", "),
      items: sanitizedItems,
      totals,
      healthScore: Math.min(10, Math.max(1, Number(healthScore) || 7)),
      aiTip: String(aiTip || ""),
      engine: engine || "gemini-vision",
    });

    res.status(201).json({ message: "Meal logged successfully", meal });
  } catch (err) {
    console.error("Save meal error:", err);
    res.status(500).json({ message: "Failed to save meal" });
  }
});

// GET /meals/today — Today's logged meals + macro summary + user goals
router.get("/today", auth, async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.user.id);
    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const end = new Date();
    end.setHours(23, 59, 59, 999);

    const [meals, user] = await Promise.all([
      Meal.find({ userId, date: { $gte: start,$lte: end } }).sort({ date: -1 }),
      User.findById(userId).select("dailyGoals goalType name"),
    ]);

    const summary = meals.reduce(
      (acc, m) => ({
        calories: round1(acc.calories + (m.totals?.calories || 0)),
        protein_g: round1(acc.protein_g + (m.totals?.protein_g || 0)),
        carbs_g: round1(acc.carbs_g + (m.totals?.carbs_g || 0)),
        fat_g: round1(acc.fat_g + (m.totals?.fat_g || 0)),
        fiber_g: round1(acc.fiber_g + (m.totals?.fiber_g || 0)),
      }),
      { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 }
    );

    res.json({
      meals,
      summary,
      dailyGoals: user?.dailyGoals || {
        calories: 2200,
        protein_g: 150,
        carbs_g: 220,
        fat_g: 70,
      },
    });
  } catch (err) {
    console.error("Get today meals error:", err);
    res.status(500).json({ message: "Failed to load today's meals" });
  }
});

// GET /meals/history — Last 7 days daily totals for analytics chart
router.get("/history", auth, async (req, res) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.user.id);
    const start = new Date();
    start.setDate(start.getDate() - 6);
    start.setHours(0, 0, 0, 0);

    const meals = await Meal.find({ userId, date: { $gte: start } }).sort({
      date: 1,
    });

    // Build all 7 calendar slots so chart has zero gaps
    const dayMap = new Map();
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      dayMap.set(key, {
        date: key,
        label: d.toLocaleDateString("en-US", { weekday: "short" }),
        calories: 0,
        protein_g: 0,
        carbs_g: 0,
        fat_g: 0,
        mealCount: 0,
      });
    }

    meals.forEach((m) => {
      const key = new Date(m.date).toISOString().slice(0, 10);
      if (dayMap.has(key)) {
        const entry = dayMap.get(key);
        entry.calories = round1(entry.calories + (m.totals?.calories || 0));
        entry.protein_g = round1(entry.protein_g + (m.totals?.protein_g || 0));
        entry.carbs_g = round1(entry.carbs_g + (m.totals?.carbs_g || 0));
        entry.fat_g = round1(entry.fat_g + (m.totals?.fat_g || 0));
        entry.mealCount += 1;
      }
    });

    res.json({ days: Array.from(dayMap.values()) });
  } catch (err) {
    console.error("History error:", err);
    res.status(500).json({ message: "Failed to load 7-day history" });
  }
});

// DELETE /meals/:id — Delete a meal owned by the logged-in user
router.delete("/:id", auth, async (req, res) => {
  try {
    const deleted = await Meal.findOneAndDelete({
      _id: req.params.id,
      userId: new mongoose.Types.ObjectId(req.user.id),
    });

    if (!deleted) {
      return res.status(404).json({ message: "Meal not found" });
    }
    res.json({ message: "Meal deleted", id: req.params.id });
  } catch (err) {
    console.error("Delete meal error:", err);
    res.status(500).json({ message: "Failed to delete meal" });
  }
});

module.exports = router;