// backend/models/Food.js
const mongoose = require("mongoose");

const FoodSchema = new mongoose.Schema({
  name: { type: String, required: true, unique: true }, // store human label
  calories: { type: Number, default: 0 },
  protein: { type: Number, default: 0 },
  carbs: { type: Number, default: 0 },
  fat: { type: Number, default: 0 },
  // optional: store raw nutrition object
  nutritionRaw: { type: Object, default: {} },
});

module.exports = mongoose.model("Food", FoodSchema);