import CameraModal from "./CameraModal";
import React, { useState, useRef, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../api";

const round1 = (n) => Math.round((Number(n) || 0) * 10) / 10;

const QUICK_PROMPTS = [
  "250g boiled chicken, 3 whole eggs, 1 bowl steamed rice",
  "2 whole wheat chapatis, 150g paneer bhurji, cucumber salad",
  "1 masala dosa with sambar and coconut chutney",
];

const scaleMacros = (item) => {
  const factor = (Number(item.grams) || 0) / 100;
  const p = item.per100g || {};
  return {
    calories: round1((p.calories || 0) * factor),
    protein_g: round1((p.protein_g || 0) * factor),
    carbs_g: round1((p.carbs_g || 0) * factor),
    fat_g: round1((p.fat_g || 0) * factor),
    fiber_g: round1((p.fiber_g || 0) * factor),
  };
};

const compressImage = (file, maxWidth = 768, quality = 0.72) =>
  new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const scale = Math.min(1, maxWidth / img.width);
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(img.width * scale);
      canvas.height = Math.round(img.height * scale);
      canvas.getContext("2d").drawImage(img, 0, 0, canvas.width, canvas.height);
      canvas.toBlob(
        (blob) =>
          resolve(
            blob
              ? new File([blob], "meal.jpg", { type: "image/jpeg" })
              : file
          ),
        "image/jpeg",
        quality
      );
    };
    img.onerror = () => resolve(file);
    img.src = url;
  });

const UploadFood = ({ user, onUserUpdate }) => {
  const [showCamera, setShowCamera] = useState(false);
  const navigate = useNavigate();
  const galleryRef = useRef(null);
  const cameraRef = useRef(null);

  const [mode, setMode] = useState("ai"); // "ai" | "text" | "cnn"
  const [image, setImage] = useState(null);
  const [preview, setPreview] = useState(null);
  const [textQuery, setTextQuery] = useState("");

  const [analyzing, setAnalyzing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const [result, setResult] = useState(null);
  const [editableItems, setEditableItems] = useState([]);
  const [mealType, setMealType] = useState("Lunch");

  const isAdmin = user?.role === "admin";
  const scanQuota = user?.scanQuota || {
    used: 0,
    limit: isAdmin ? null : 15,
    remaining: isAdmin ? null : 15,
    unlimited: isAdmin,
  };
  const isQuotaEmpty = !scanQuota.unlimited && scanQuota.remaining <= 0;

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImage(file);
    setPreview(URL.createObjectURL(file));
    setResult(null);
    setEditableItems([]);
    setError("");
    setSuccess("");
  };

  const applyAnalysisResponse = (data) => {
    setResult(data);
    if (data?.scanQuota && onUserUpdate && user) {
      onUserUpdate({ ...user, scanQuota: data.scanQuota });
    }
    setMealType(
      ["Breakfast", "Lunch", "Dinner", "Snack"].includes(data.suggestedMealType)
        ? data.suggestedMealType
        : "Lunch"
    );
    const items = (data.items || []).map((it, idx) => ({
      id: `${Date.now()}-${idx}`,
      name: it.name,
      portionNote: it.portionNote || "",
      grams: Math.max(10, Math.round(Number(it.estimatedGrams) || 150)),
      per100g: it.per100g || {},
      confidence: it.confidence || 0.9,
    }));
    setEditableItems(items);
  };

  const handleAnalyze = async () => {
    setError("");
    setSuccess("");

    if (mode === "text") {
      if (!textQuery.trim()) {
        setError("Describe your meal first (e.g., 200g boiled chicken & 2 chapatis).");
        return;
      }
      setAnalyzing(true);
      try {
        const data = await api.analyzeText(textQuery);
        applyAnalysisResponse(data);
      } catch (err) {
        setError(err.message);
      } finally {
        setAnalyzing(false);
      }
      return;
    }

    if (!image) {
      setError("Please snap a photo or choose a food image first.");
      return;
    }

    setAnalyzing(true);
    try {
      const compressedImage = await compressImage(image);
      const data = await api.analyzeImage(compressedImage, mode);
      applyAnalysisResponse(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setAnalyzing(false);
    }
  };

  const updateItemGrams = (id, grams) => {
    const safe = Math.max(0, Math.min(2000, Number(grams) || 0));
    setEditableItems((prev) =>
      prev.map((it) => (it.id === id ? { ...it, grams: safe } : it))
    );
  };

  const removeItem = (id) => {
    setEditableItems((prev) => prev.filter((it) => it.id !== id));
  };

  const totals = useMemo(() => {
    return editableItems.reduce(
      (acc, item) => {
        const m = scaleMacros(item);
        return {
          calories: round1(acc.calories + m.calories),
          protein_g: round1(acc.protein_g + m.protein_g),
          carbs_g: round1(acc.carbs_g + m.carbs_g),
          fat_g: round1(acc.fat_g + m.fat_g),
          fiber_g: round1(acc.fiber_g + m.fiber_g),
        };
      },
      { calories: 0, protein_g: 0, carbs_g: 0, fat_g: 0, fiber_g: 0 }
    );
  }, [editableItems]);

  const handleLogMeal = async () => {
    if (!editableItems.length) {
      setError("Add at least one food item to log.");
      return;
    }

    setSaving(true);
    setError("");
    try {
      const payload = {
        mealType,
        dishSummary:
          result?.dishSummary || editableItems.map((i) => i.name).join(", "),
        items: editableItems.map((item) => {
          const m = scaleMacros(item);
          return {
            name: item.name,
            grams: Math.max(1, Number(item.grams) || 100),
            portionNote: item.portionNote,
            calories: m.calories,
            protein_g: m.protein_g,
            carbs_g: m.carbs_g,
            fat_g: m.fat_g,
            fiber_g: m.fiber_g,
            confidence: item.confidence,
          };
        }),
        healthScore: result?.healthScore || 7,
        aiTip: result?.aiTip || "",
        engine: result?.engine || (mode === "cnn" ? "local-cnn" : "gemini-vision"),
      };

      await api.saveMeal(payload);
      setSuccess("Meal logged to your daily dashboard!");
      setTimeout(() => navigate("/"), 850);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <div
        className="page-header"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "flex-start",
          flexWrap: "wrap",
          gap: "12px",
        }}
      >
        <div>
          <h1 className="page-title">AI Meal Scanner</h1>
          <p className="page-subtitle">
            Auto-detect every dish, estimate portion weights, and fine-tune grams live.
          </p>
        </div>

        <span
          className={`quota-pill ${
            scanQuota.unlimited
              ? "quota-admin"
              : isQuotaEmpty
              ? "quota-empty"
              : ""
          }`}
        >
          {scanQuota.unlimited
            ? "∞ Unlimited AI Scans (Admin)"
            : isQuotaEmpty
            ? `0 / ${scanQuota.limit || 15} AI scans left · Resets midnight IST`
            : `⚡ ${scanQuota.remaining} / ${scanQuota.limit || 15} AI scans left today`}
        </span>
      </div>

      {/* Mode Switcher */}
      <div className="mode-tabs">
        <button
          type="button"
          className={`mode-tab ${mode === "ai" ? "active" : ""}`}
          onClick={() => {
            setMode("ai");
            setError("");
          }}
        >
          ✨ Vision AI
        </button>
        <button
          type="button"
          className={`mode-tab ${mode === "text" ? "active" : ""}`}
          onClick={() => {
            setMode("text");
            setError("");
          }}
        >
          ⌨️ Quick Text
        </button>
        <button
          type="button"
          className={`mode-tab ${mode === "cnn" ? "active" : ""}`}
          onClick={() => {
            setMode("cnn");
            setError("");
          }}
        >
          🧠 Custom CNN
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}
      {success && <div className="alert alert-success">{success}</div>}

      <div className="scanner-grid">
        {/* Left Panel: Capture / Input */}
        <div className="glass-card">
          {mode === "text" ? (
            <div>
              <label className="form-label">Describe what you ate</label>
              <textarea
                className="textarea"
                rows={4}
                placeholder="e.g., 250g boiled chicken breast, 4 whole eggs, 150g steamed rice..."
                value={textQuery}
                onChange={(e) => setTextQuery(e.target.value)}
              />

              <div className="chip-row" style={{ marginBottom: "16px" }}>
                {QUICK_PROMPTS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    className="chip"
                    style={{ cursor: "pointer" }}
                    onClick={() => setTextQuery(sample)}
                  >
                    + {sample.slice(0, 34)}...
                  </button>
                ))}
              </div>

              <button
                type="button"
                className="btn btn-primary btn-full"
                onClick={handleAnalyze}
                disabled={analyzing || isQuotaEmpty}
              >
                {analyzing
                  ? "Analyzing Macros..."
                  : isQuotaEmpty
                  ? "Daily Limit Reached (Resets Midnight IST)"
                  : "⚡ Calculate Nutrition"}
              </button>
            </div>
          ) : (
            <div>
              {preview ? (
                <div className="preview-frame">
                  <img src={preview} alt="Meal preview" />
                  {analyzing && (
                    <div className="scan-overlay">
                      <div className="scan-line" />
                      <span>
                        {mode === "cnn"
                          ? "Running TensorFlow CNN..."
                          : "Detecting dishes & portions..."}
                      </span>
                    </div>
                  )}
                </div>
              ) : (
                <div className="upload-zone">
                  <div style={{ fontSize: "2.2rem", marginBottom: "8px" }}>📸</div>
                  <p style={{ fontWeight: 700, marginBottom: "4px" }}>
                    Snap or upload your plate
                  </p>
                  <p style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                    {mode === "cnn"
                      ? "Runs your local 11-class TensorFlow model (food_model.h5)"
                      : "Detects multi-item plates, Indian & global foods, and automatic gram weights"}
                  </p>
                </div>
              )}

              {/* Hidden file inputs: camera + gallery */}
              <input
                ref={cameraRef}
                type="file"
                accept="image/*"
                capture="environment"
                style={{ display: "none" }}
                onChange={handleFileSelect}
              />
              <input
                ref={galleryRef}
                type="file"
                accept="image/*"
                style={{ display: "none" }}
                onChange={handleFileSelect}
              />

              <div className="upload-actions">
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => cameraRef.current?.click()}
                  disabled={analyzing}
                >
                  📷 Camera
                </button>
                <button
                  type="button"
                  className="btn btn-ghost"
                  onClick={() => galleryRef.current?.click()}
                  disabled={analyzing}
                >
                  🖼️ Upload Photo
                </button>
              </div>

              <button
                type="button"
                className="btn btn-primary btn-full"
                style={{ marginTop: "12px" }}
                onClick={handleAnalyze}
                disabled={analyzing || !image || (mode === "ai" && isQuotaEmpty)}
              >
                {analyzing
                  ? "Scanning Plate..."
                  : mode === "cnn"
                  ? "🧠 Analyze with Local CNN"
                  : isQuotaEmpty
                  ? "Daily Limit Reached (Use Local CNN)"
                  : "✨ Analyze with Vision AI"}
              </button>
            </div>
          )}
        </div>

        {/* Right Panel: Interactive Nutrition Results */}
        <div className="glass-card">
          {!result ? (
            <div style={{ textAlign: "center", padding: "42px 14px" }}>
              <div style={{ fontSize: "2.4rem", marginBottom: "10px" }}>🍽️</div>
              <h3 style={{ fontSize: "1.1rem", marginBottom: "6px" }}>
                Ready to scan your meal
              </h3>
              <p
                style={{
                  fontSize: "0.86rem",
                  color: "var(--text-muted)",
                  maxWidth: "340px",
                  margin: "0 auto",
                  lineHeight: 1.5,
                }}
              >
                Upload a meal photo or type what you ate. You&apos;ll get an item-by-item
                breakdown with live gram sliders before logging.
              </p>
            </div>
          ) : (
            <div>
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "flex-start",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <h2 style={{ fontSize: "1.2rem", fontWeight: 800 }}>
                    {result.dishSummary}
                  </h2>
                  <div className="chip-row">
                    <span className="chip chip-emerald">
                      Health Score: {result.healthScore}/10
                    </span>
                    <span className="chip chip-cyan">
                      {result.engine === "local-cnn"
                        ? "Custom CNN"
                        : result.engine === "gemini-text"
                        ? "Gemini Text AI"
                        : "Gemini Vision AI"}
                    </span>
                    {result.latencyMs && (
                      <span className="chip">
                        {(result.latencyMs / 1000).toFixed(2)}s
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Total Macro Tiles */}
              <div className="macro-grid-4">
                <div className="macro-tile">
                  <div className="macro-tile-lbl">Calories</div>
                  <div className="macro-tile-val c-cal">{totals.calories}</div>
                </div>
                <div className="macro-tile">
                  <div className="macro-tile-lbl">Protein</div>
                  <div className="macro-tile-val c-pro">{totals.protein_g}g</div>
                </div>
                <div className="macro-tile">
                  <div className="macro-tile-lbl">Carbs</div>
                  <div className="macro-tile-val c-carb">{totals.carbs_g}g</div>
                </div>
                <div className="macro-tile">
                  <div className="macro-tile-lbl">Fat</div>
                  <div className="macro-tile-val c-fat">{totals.fat_g}g</div>
                </div>
              </div>

              {/* Editable Multi-Item Sliders */}
              <div className="item-list">
                {editableItems.map((item) => {
                  const m = scaleMacros(item);
                  const sliderMax = Math.max(500, Math.round(item.grams * 2));
                  return (
                    <div key={item.id} className="item-card">
                      <div className="item-card-top">
                        <div>
                          <div className="item-name">{item.name}</div>
                          <div className="item-note">
                            {item.portionNote || "Estimated portion"} ·{" "}
                            {Math.round((item.confidence || 0.9) * 100)}% match
                          </div>
                        </div>
                        {editableItems.length > 1 && (
                          <button
                            type="button"
                            className="btn-danger-sm"
                            onClick={() => removeItem(item.id)}
                          >
                            Remove
                          </button>
                        )}
                      </div>

                      <div className="slider-row">
                        <input
                          type="range"
                          className="gram-slider"
                          min={10}
                          max={sliderMax}
                          step={5}
                          value={item.grams}
                          onChange={(e) => updateItemGrams(item.id, e.target.value)}
                        />
                        <input
                          type="number"
                          className="gram-input"
                          min={1}
                          max={2000}
                          value={item.grams}
                          onChange={(e) => updateItemGrams(item.id, e.target.value)}
                        />
                        <span
                          style={{
                            fontSize: "0.8rem",
                            color: "var(--text-muted)",
                            fontWeight: 600,
                          }}
                        >
                          g
                        </span>
                      </div>

                      <div className="item-mini-macros">
                        <span className="c-cal">{m.calories} kcal</span>
                        <span className="c-pro">P: {m.protein_g}g</span>
                        <span className="c-carb">C: {m.carbs_g}g</span>
                        <span className="c-fat">F: {m.fat_g}g</span>
                        {m.fiber_g > 0 && <span>Fiber: {m.fiber_g}g</span>}
                      </div>
                    </div>
                  );
                })}
              </div>

              {result.aiTip && (
                <div className="ai-tip-box">
                  <strong>AI Coach Tip:</strong> {result.aiTip}
                </div>
              )}

              {/* Meal Type + Save */}
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "140px 1fr",
                  gap: "10px",
                  marginTop: "14px",
                }}
              >
                <select
                  className="select"
                  value={mealType}
                  onChange={(e) => setMealType(e.target.value)}
                >
                  <option value="Breakfast">Breakfast</option>
                  <option value="Lunch">Lunch</option>
                  <option value="Dinner">Dinner</option>
                  <option value="Snack">Snack</option>
                </select>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleLogMeal}
                  disabled={saving || editableItems.length === 0}
                >
                  {saving ? "Saving Meal..." : "✅ Log Meal to Dashboard"}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {showCamera && (
        <CameraModal
          onCapture={(file) => {
            setShowCamera(false);
            setImage(file);
            setPreview(URL.createObjectURL(file));
            setResult(null);
            setError("");
          }}
          onClose={() => setShowCamera(false)}
          onFallback={() => {
            setShowCamera(false);
            const fallbackInput =
              document.querySelector("input[capture]") ||
              document.querySelector('input[type="file"]');
            if (fallbackInput) fallbackInput.click();
          }}
        />
      )}
    </div>
  );
};

export default UploadFood;