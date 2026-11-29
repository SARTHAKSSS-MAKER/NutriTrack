require('dotenv').config();
const mongoose = require('mongoose');
const Food = require('./models/Food'); // adjust path if needed

const foods = [
  { name: 'bread', nutrition: { calories: 265, protein_g: 9, carbs_g: 49, fat_g: 3.2 } },
  { name: 'dairy_products', nutrition: { calories: 120, protein_g: 8, carbs_g: 12, fat_g: 5 } },
  { name: 'dessert', nutrition: { calories: 250, protein_g: 3, carbs_g: 35, fat_g: 12 } },
  { name: 'egg', nutrition: { calories: 155, protein_g: 13, carbs_g: 1.1, fat_g: 11 } },
  { name: 'fried_food', nutrition: { calories: 312, protein_g: 6, carbs_g: 15, fat_g: 25 } },
  { name: 'meat', nutrition: { calories: 250, protein_g: 26, carbs_g: 0, fat_g: 15 } },
  { name: 'noodles_pasta', nutrition: { calories: 138, protein_g: 5, carbs_g: 25, fat_g: 2 } },
  { name: 'rice', nutrition: { calories: 130, protein_g: 2.7, carbs_g: 28, fat_g: 0.3 } },
  { name: 'seafood', nutrition: { calories: 99, protein_g: 20, carbs_g: 0, fat_g: 1.5 } },
  { name: 'soup', nutrition: { calories: 75, protein_g: 3, carbs_g: 10, fat_g: 2 } },
  { name: 'vegetable', nutrition: { calories: 50, protein_g: 2, carbs_g: 10, fat_g: 0.5 } },
];

mongoose
  .connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true })
  .then(async () => {
    console.log('MongoDB connected');
    await Food.deleteMany(); // optional: remove existing foods
    const inserted = await Food.insertMany(foods);
    console.log('Foods inserted:', inserted.length);
    mongoose.disconnect();
  })
  .catch((err) => {
    console.error('MongoDB connection error:', err);
  });