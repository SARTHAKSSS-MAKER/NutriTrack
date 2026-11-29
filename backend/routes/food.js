const express = require('express');
const router = express.Router();
const Food = require('../models/Food');


router.post('/add', async (req, res) => {
  try {
    const { name, calories, protein, carbs, fat } = req.body;
    if (!name || calories == null) return res.status(400).json({ message: 'name and calories required' });

    const existing = await Food.findOne({ name: new RegExp('^' + name + '$', 'i') });
    if (existing) return res.status(409).json({ message: 'Food already exists' });

    const f = await Food.create({ name, calories, protein, carbs, fat });
    res.status(201).json(f);
  } catch (err) {
    console.error('Add food error', err);
    res.status(500).json({ message: 'Server error' });
  }
});


router.get('/lookup/:name', async (req, res) => {
  try {
    const name = req.params.name;
    const f = await Food.findOne({
      $or: [
        { name: new RegExp('^' + name + '$', 'i') }
      ]
    });
    if (!f) return res.status(404).json({ message: 'Not found' });
    res.json(f);
  } catch (err) {
    console.error('Lookup error', err);
    res.status(500).json({ message: 'Server error' });
  }
});


router.get('/list', async (req, res) => {
  try {
    const page = Math.max(0, parseInt(req.query.page) || 0);
    const limit = Math.min(100, parseInt(req.query.limit) || 50);
    const foods = await Food.find().skip(page * limit).limit(limit).sort({ name: 1 });
    res.json(foods);
  } catch (err) {
    console.error('List error', err);
    res.status(500).json({ message: 'Server error' });
  }
});

module.exports = router;