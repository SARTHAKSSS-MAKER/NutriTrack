const express = require("express");
const router = express.Router();
const multer = require("multer");
const path = require("path");
const { spawn } = require("child_process");
const fs = require("fs");

// Create uploads folder if it doesn't exist
const UPLOADS_DIR = path.join(__dirname, "../uploads");
if (!fs.existsSync(UPLOADS_DIR)) {
  fs.mkdirSync(UPLOADS_DIR);
}

// Multer storage config
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOADS_DIR),
  filename: (req, file, cb) =>
    cb(null, Date.now() + path.extname(file.originalname)),
});
const upload = multer({ storage });

// POST /analyze/food-image
router.post("/food-image", upload.single("image"), (req, res) => {
  if (!req.file) {
    return res.status(400).json({ error: "No image uploaded" });
  }

  const imagePath = path.join(UPLOADS_DIR, req.file.filename);

  // Call Python predict.py
  const pythonProcess = spawn("python", [
    path.join(__dirname, "../ml-model/predict.py"),
    imagePath,
  ]);

  let output = "";
  pythonProcess.stdout.on("data", (data) => {
    output += data.toString();
  });

  pythonProcess.stderr.on("data", (data) => {
    console.error("Python error:", data.toString());
  });

  pythonProcess.on("close", (code) => {
    try {
      const json = JSON.parse(output);
      res.json(json);
    } catch (err) {
      console.error("Failed to parse Python output:", output);
      res.status(500).json({ error: "Failed to parse Python output", details: output });
    }
  });
});

module.exports = router;