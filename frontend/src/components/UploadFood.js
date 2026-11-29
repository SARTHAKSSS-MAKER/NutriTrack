import React, { useState, useEffect } from "react";
import "../App.css";

const UploadFood = () => {
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [message, setMessage] = useState("");
  const [quantity, setQuantity] = useState("");
  const [calculatedNutrition, setCalculatedNutrition] = useState(null);

  // ---------------- HANDLE IMAGE ----------------
  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setImage(file);
      setPreview(URL.createObjectURL(file));
      setResult(null);
      setMessage("");
      setQuantity("");
      setCalculatedNutrition(null);
    }
  };

  const handleAnalyze = async () => {
    if (!image) {
      setMessage("Please select an image first ❌");
      return;
    }

    const formData = new FormData();
    formData.append("image", image);

    setMessage("Analyzing image... ⏳");
    setResult(null);
    setCalculatedNutrition(null);

    try {
      const res = await fetch("http://localhost:5000/analyze/food-image", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (res.ok) {
        setResult(data);
        setMessage("Analysis complete ✅");
      } else {
        setMessage(data.message || "Analysis failed ❌");
      }
    } catch (err) {
      console.error("Error connecting to backend:", err);
      setMessage("Error connecting to server ❌");
    }
  };

  // ------------- LIVE NUTRITION CALCULATION -------------
  useEffect(() => {
    if (!result || !quantity || isNaN(quantity) || quantity <= 0) {
      setCalculatedNutrition(null);
      return;
    }

    const factor = quantity / 100;
    const calcNutrition = {};
    Object.entries(result.nutrition).forEach(([key, value]) => {
      calcNutrition[key] = Math.round(value * factor * 100) / 100;
    });
    setCalculatedNutrition(calcNutrition);
  }, [quantity, result]);
  // -----------------------------------------------------

  // ------------------ ADD TO MEAL ------------------
  const handleAddMeal = async () => {
    const userId = localStorage.getItem("userId");
    const token = localStorage.getItem("token");

    if (!userId || !token) {
      alert("Please login first ❌");
      return;
    }

    if (!result || !calculatedNutrition || !quantity) {
      alert("Please enter quantity and analyze food first ❌");
      return;
    }

   const payload = {
  items: [
    {
      foodId: result._id,   // the Food document _id from backend
      grams: Number(quantity)
    }
  ]
};

    try {
      const res = await fetch("http://localhost:5000/meals/add-manual", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });

      const data = await res.json();
      if (res.ok) {
        alert(data.message || "Meal saved ✅");
      } else {
        alert(data.message || "Failed to save meal ❌");
      }
    } catch (err) {
      console.error(err);
      alert("Failed to save meal ❌");
    }
  };
  // -----------------------------------------------------

  return (
    <div className="home-page">
      <h2 className="main-title">Upload Food Image</h2>

      <div className="form-container">
        <input type="file" accept="image/*" onChange={handleImageChange} />
        <button className="btn" onClick={handleAnalyze}>
          Analyze
        </button>
      </div>

      {message && <p className="message">{message}</p>}

      {preview && (
        <div style={{ marginTop: "20px" }}>
          <img
            src={preview}
            alt="Preview"
            style={{ maxWidth: "300px", borderRadius: "10px" }}
          />
        </div>
      )}

      {result && !result.error && (
        <div
          style={{
            marginTop: "20px",
            padding: "15px",
            border: "1px solid #ccc",
            borderRadius: "10px",
            maxWidth: "350px",
          }}
        >
          <h3>Prediction Result 🍽️</h3>
          <p>
            <strong>Food:</strong> {result.label}
          </p>
          <p>
            <strong>Confidence:</strong> {(result.confidence * 100).toFixed(2)}%
          </p>

          <div style={{ marginTop: "10px" }}>
            <label>
              <strong>Enter Quantity (grams): </strong>
            </label>
            <input
              type="number"
              value={quantity}
              onChange={(e) => setQuantity(e.target.value)}
              style={{
                width: "80px",
                padding: "5px",
                marginLeft: "10px",
                borderRadius: "5px",
                border: "1px solid #ccc",
              }}
            />
          </div>

          {calculatedNutrition && (
            <div
              style={{
                marginTop: "15px",
                padding: "15px",
                borderRadius: "10px",
                backgroundColor: "#f9f9f9",
                border: "1px solid #ddd",
              }}
            >
              <h4>Nutrition for {quantity}g 🍴</h4>
              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  gap: "10px",
                  marginTop: "10px",
                }}
              >
                {calculatedNutrition.calories !== undefined && (
                  <div
                    style={{
                      backgroundColor: "#ffcccb",
                      padding: "10px",
                      borderRadius: "8px",
                      flex: "1 0 40%",
                      textAlign: "center",
                    }}
                  >
                    <strong>Calories</strong>
                    <p>{calculatedNutrition.calories} kcal</p>
                  </div>
                )}
                {calculatedNutrition.protein_g !== undefined && (
                  <div
                    style={{
                      backgroundColor: "#c8e6c9",
                      padding: "10px",
                      borderRadius: "8px",
                      flex: "1 0 40%",
                      textAlign: "center",
                    }}
                  >
                    <strong>Protein</strong>
                    <p>{calculatedNutrition.protein_g} g</p>
                  </div>
                )}
                {calculatedNutrition.carbs_g !== undefined && (
                  <div
                    style={{
                      backgroundColor: "#ffe0b2",
                      padding: "10px",
                      borderRadius: "8px",
                      flex: "1 0 40%",
                      textAlign: "center",
                    }}
                  >
                    <strong>Carbs</strong>
                    <p>{calculatedNutrition.carbs_g} g</p>
                  </div>
                )}
                {calculatedNutrition.fat_g !== undefined && (
                  <div
                    style={{
                      backgroundColor: "#b3e5fc",
                      padding: "10px",
                      borderRadius: "8px",
                      flex: "1 0 40%",
                      textAlign: "center",
                    }}
                  >
                    <strong>Fat</strong>
                    <p>{calculatedNutrition.fat_g} g</p>
                  </div>
                )}
              </div>

              {/* Add to Meal Button */}
              
            </div>
          )}
        </div>
      )}

      {result && result.error && (
        <div style={{ marginTop: "20px", color: "red" }}>
          <p>Error: {result.error}</p>
        </div>
      )}
    </div>
  );
};

export default UploadFood;