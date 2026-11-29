const mongoose = require("mongoose");

const MealItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    grams: { type: Number, required: true },
    portionNote: { type: String, default: "" },
    calories: { type: Number, default: 0 },
    protein_g: { type: Number, default: 0 },
    carbs_g: { type: Number, default: 0 },
    fat_g: { type: Number, default: 0 },
    fiber_g: { type: Number, default: 0 },
    confidence: { type: Number, default: 0.9 },
  },
  { _id: false }
);

const MealSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    mealType: {
      type: String,
      enum: ["Breakfast", "Lunch", "Dinner", "Snack"],
      default: "Lunch",
    },
    dishSummary: { type: String, required: true },
    items: { type: [MealItemSchema], default: [] },
    totals: {
      calories: { type: Number, default: 0 },
      protein_g: { type: Number, default: 0 },
      carbs_g: { type: Number, default: 0 },
      fat_g: { type: Number, default: 0 },
      fiber_g: { type: Number, default: 0 },
    },
    healthScore: { type: Number, min: 1, max: 10, default: 7 },
    aiTip: { type: String, default: "" },
    engine: {
      type: String,
      enum: ["gemini-vision", "gemini-text", "local-cnn", "manual"],
      default: "gemini-vision",
    },
    date: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Meal", MealSchema);