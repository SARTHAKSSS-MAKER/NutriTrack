const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, default: null }, // null for Google-only users
    googleId: { type: String, sparse: true, index: true },
    avatar: { type: String, default: "" },
    authProvider: {
      type: String,
      enum: ["local", "google", "both"],
      default: "local",
    },
    role: {
      type: String,
      enum: ["user", "admin"],
      default: "user",
    },
    isBanned: { type: Boolean, default: false },
    dailyScans: { type: Number, default: 0 },
    lastScanDate: { type: String, default: "" }, // YYYY-MM-DD (IST)
    totalScans: { type: Number, default: 0 },
    lastActiveAt: { type: Date, default: Date.now },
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