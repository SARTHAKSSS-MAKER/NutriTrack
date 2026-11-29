import os
import sys
import json
import numpy as np
from tensorflow.keras.models import load_model
from tensorflow.keras.preprocessing import image

# ---------- Config ----------
MODEL_PATH = os.path.join(os.path.dirname(__file__),"model","food_model.h5")
TEST_IMAGE_PATH = os.path.join(os.path.dirname(__file__), "..", "test_images", "apple.jpg")  # change image if needed
TARGET_SIZE = (128, 128)  # match your model input
CLASSES = ["bread","dairy","dessert","egg","fried","grill","noodles_pasta","rice","salad","sandwich","soup"] # change to your classes

# ---------- Load Model ----------
try:
    model = load_model(MODEL_PATH)
    print("Model loaded successfully ✅")
except Exception as e:
    print(json.dumps({"error": f"Failed to load model: {str(e)}"}))
    sys.exit(1)

# ---------- Preprocess Image ----------
try:
    img = image.load_img(TEST_IMAGE_PATH, target_size=TARGET_SIZE)
    img_array = image.img_to_array(img)
    img_array = np.expand_dims(img_array, axis=0)
    img_array = img_array / 255.0
except Exception as e:
    print(json.dumps({"error": f"Failed to load/process image: {str(e)}"}))
    sys.exit(1)

# ---------- Predict ----------
try:
    preds = model.predict(img_array)
    predicted_class = CLASSES[np.argmax(preds[0])]
    confidence = float(np.max(preds[0]))

    output = {"food": predicted_class, "confidence": confidence}
    print(json.dumps(output))  # JSON output
except Exception as e:
    print(json.dumps({"error": f"Prediction failed: {str(e)}"}))
    sys.exit(1)