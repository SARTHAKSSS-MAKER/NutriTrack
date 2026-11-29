import sys
import json
import os
import numpy as np
from tensorflow.keras.models import load_model
from PIL import Image

BASE_DIR = os.path.dirname(__file__)
MODEL_PATH = os.path.join(BASE_DIR, "model", "food_model.h5")
IMG_SIZE = (128, 128)

# Exact sorted class order matching ml-model/dataset/training
CLASS_LABELS = [
    "bread",
    "dairy_product",
    "dessert",
    "egg",
    "fried_food",
    "meat",
    "noodles_pasta",
    "rice",
    "seafood",
    "soup",
    "vegetable_fruit",
]

NUTRITION = {
    "bread":           {"calories": 265, "protein_g": 9.0,  "carbs_g": 49.0, "fat_g": 3.2,  "fiber_g": 2.7},
    "dairy_product":   {"calories": 120, "protein_g": 8.0,  "carbs_g": 12.0, "fat_g": 5.0,  "fiber_g": 0.0},
    "dessert":         {"calories": 250, "protein_g": 3.0,  "carbs_g": 35.0, "fat_g": 12.0, "fiber_g": 1.2},
    "egg":             {"calories": 155, "protein_g": 13.0, "carbs_g": 1.1,  "fat_g": 11.0, "fiber_g": 0.0},
    "fried_food":      {"calories": 312, "protein_g": 6.0,  "carbs_g": 15.0, "fat_g": 25.0, "fiber_g": 1.5},
    "meat":            {"calories": 250, "protein_g": 26.0, "carbs_g": 0.0,  "fat_g": 15.0, "fiber_g": 0.0},
    "noodles_pasta":   {"calories": 138, "protein_g": 5.0,  "carbs_g": 25.0, "fat_g": 2.0,  "fiber_g": 1.8},
    "rice":            {"calories": 130, "protein_g": 2.7,  "carbs_g": 28.0, "fat_g": 0.3,  "fiber_g": 0.4},
    "seafood":         {"calories": 99,  "protein_g": 20.0, "carbs_g": 0.0,  "fat_g": 1.5,  "fiber_g": 0.0},
    "soup":            {"calories": 75,  "protein_g": 3.0,  "carbs_g": 10.0, "fat_g": 2.0,  "fiber_g": 1.5},
    "vegetable_fruit": {"calories": 50,  "protein_g": 2.0,  "carbs_g": 10.0, "fat_g": 0.5,  "fiber_g": 3.0},
}

if not os.path.exists(MODEL_PATH):
    print(json.dumps({"error": f"Model file not found at {MODEL_PATH}"}))
    sys.exit(1)

if len(sys.argv) < 2 or not os.path.exists(sys.argv[1]):
    print(json.dumps({"error": "Valid image path is required"}))
    sys.exit(1)

model = load_model(MODEL_PATH)

img = Image.open(sys.argv[1]).convert("RGB").resize(IMG_SIZE)
arr = np.expand_dims(np.array(img, dtype=np.float32) / 255.0, axis=0)

preds = model.predict(arr, verbose=0)[0]
idx = int(np.argmax(preds))
label = CLASS_LABELS[idx]
confidence = float(preds[idx])

print(json.dumps({
    "label": label,
    "confidence": round(confidence, 4),
    "nutrition": NUTRITION.get(label, {}),
}))