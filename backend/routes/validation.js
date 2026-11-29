router.post('/add', auth, admin, async (req, res) => {
  try {
    const { name, calories, protein, carbs, fat } = req.body;

    if (!name || calories == null) return res.status(400).json({ message: 'Name and calories required' });

    if (isNaN(calories) || calories < 0) return res.status(400).json({ message: 'Calories must be a positive number' });
    if (protein != null && (isNaN(protein) || protein < 0)) return res.status(400).json({ message: 'Protein must be a positive number' });
    if (carbs != null && (isNaN(carbs) || carbs < 0)) return res.status(400).json({ message: 'Carbs must be a positive number' });
    if (fat != null && (isNaN(fat) || fat < 0)) return res.status(400).json({ message: 'Fat must be a positive number' });

    // existing code to check duplicate and save
  } catch (err) {
    res.status(500).json({ message: 'Server error' });
  }
});