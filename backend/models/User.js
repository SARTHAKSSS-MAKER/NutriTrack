const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    age: { type: Number },
    gender: { type: String, enum: ["male", "female", "other"], default: "male" },
    height: { type: Number }, // cm
    weight: { type: Number }, // kg
    activityLevel: {
      type: String,
      enum: ["sedentary", "light", "moderate", "active"],
      default: "moderate",
    },
    goalType: {
      type: String,
      enum: ["cut", "recomp", "maintain", "bulk"],
      default: "cut",
    },
    dailyGoals: {
      calories: { type: Number, default: 2200 },
      protein_g: { type: Number, default: 150 },
      carbs_g: { type: Number, default: 220 },
      fat_g: { type: Number, default: 70 },
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);