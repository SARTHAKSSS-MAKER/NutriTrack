import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";
import Time3DAccent from "./Time3DAccent";
import {
  calculateBodySuggestions,
  cmToFeetInches,
  feetInchesToCm,
} from "../utils/bodyCalculator";

const GOAL_LABELS = {
  cut: "Fat Loss",
  recomp: "Body Recomp",
  maintain: "Maintain",
  bulk: "Lean Bulk",
};

const MealSummary = ({ user, onUserUpdate }) => {
  const [meals, setMeals] = useState([]);
  const [summary, setSummary] = useState({
    calories: 0,
    protein_g: 0,
    carbs_g: 0,
    fat_g: 0,
    fiber_g: 0,
  });
  const [goals, setGoals] = useState(
    user?.dailyGoals || { calories: 2200, protein_g: 150, carbs_g: 220, fat_g: 70 }
  );
  const [history, setHistory] = useState([]);
  const [chartMetric, setChartMetric] = useState("calories");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Body Profile + Goals Modal State
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [heightUnit, setHeightUnit] = useState("ft"); // "ft" | "cm"
  const initFt = cmToFeetInches(user?.height || 170);

  const [profileForm, setProfileForm] = useState({
    weight: user?.weight || 75,
    heightCm: user?.height || 170,
    feet: initFt.feet,
    inches: initFt.inches,
    age: user?.age || 22,
    gender: user?.gender || "male",
    activityLevel: user?.activityLevel || "moderate",
    goalType: user?.goalType || "cut",
    calories: goals.calories,
    protein_g: goals.protein_g,
    carbs_g: goals.carbs_g,
    fat_g: goals.fat_g,
  });
  const [savingGoals, setSavingGoals] = useState(false);

  const effectiveHeightCm =
    heightUnit === "ft"
      ? feetInchesToCm(profileForm.feet, profileForm.inches)
      : Number(profileForm.heightCm) || 170;

  const liveSuggestion = useMemo(
    () =>
      calculateBodySuggestions({
        weightKg: profileForm.weight,
        heightCm: effectiveHeightCm,
        age: profileForm.age,
        gender: profileForm.gender,
        activityLevel: profileForm.activityLevel,
        goalType: profileForm.goalType,
      }),
    [
      profileForm.weight,
      effectiveHeightCm,
      profileForm.age,
      profileForm.gender,
      profileForm.activityLevel,
      profileForm.goalType,
    ]
  );

  const savedBodyStats = useMemo(() => {
    if (!user?.weight || !user?.height) return null;
    return calculateBodySuggestions({
      weightKg: user.weight,
      heightCm: user.height,
      age: user.age || 22,
      gender: user.gender || "male",
      activityLevel: user.activityLevel || "moderate",
      goalType: user.goalType || "cut",
    });
  }, [user]);

  const loadDashboard = useCallback(async () => {
    setError("");
    try {
      const [todayData, historyData] = await Promise.all([
        api.getTodayMeals(),
        api.getHistory(),
      ]);
      setMeals(todayData.meals || []);
      setSummary(
        todayData.summary || {
          calories: 0,
          protein_g: 0,
          carbs_g: 0,
          fat_g: 0,
          fiber_g: 0,
        }
      );
      if (todayData.dailyGoals) {
        setGoals(todayData.dailyGoals);
        setProfileForm((prev) => ({ ...prev, ...todayData.dailyGoals }));
      }
      setHistory(historyData.days || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const openProfileModal = () => {
    const hCm = user?.height || 170;
    const ftObj = cmToFeetInches(hCm);
    setProfileForm({
      weight: user?.weight || 75,
      heightCm: hCm,
      feet: ftObj.feet,
      inches: ftObj.inches,
      age: user?.age || 22,
      gender: user?.gender || "male",
      activityLevel: user?.activityLevel || "moderate",
      goalType: user?.goalType || "cut",
      calories: goals.calories,
      protein_g: goals.protein_g,
      carbs_g: goals.carbs_g,
      fat_g: goals.fat_g,
    });
    setShowGoalModal(true);
  };

  const applySuggestedMacros = () => {
    setProfileForm((prev) => ({
      ...prev,
      ...liveSuggestion.suggestedGoals,
    }));
  };

  const handleDeleteMeal = async (id) => {
    try {
      await api.deleteMeal(id);
      await loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const handleSaveGoals = async (e) => {
    e.preventDefault();
    setSavingGoals(true);
    try {
      const data = await api.updateGoals({
        age: Number(profileForm.age),
        gender: profileForm.gender,
        height: effectiveHeightCm,
        weight: Number(profileForm.weight),
        activityLevel: profileForm.activityLevel,
        goalType: profileForm.goalType,
        calories: Number(profileForm.calories),
        protein_g: Number(profileForm.protein_g),
        carbs_g: Number(profileForm.carbs_g),
        fat_g: Number(profileForm.fat_g),
      });
      if (data.user) {
        setGoals(data.user.dailyGoals);
        onUserUpdate?.(data.user);
      }
      setShowGoalModal(false);
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingGoals(false);
    }
  };

  // Greeting based on local hour
  const hour = new Date().getHours();
  const greeting =
    hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";

  // Calorie ring math
  const radius = 64;
  const circumference = 2 * Math.PI * radius;
  const calGoal = Math.max(1, goals.calories || 2200);
  const calPct = Math.min(1, summary.calories / calGoal);
  const strokeDashoffset = circumference * (1 - calPct);
  const remaining = Math.round(calGoal - summary.calories);
  const isOver = remaining < 0;

  const macroRows = [
    {
      label: "Protein",
      val: summary.protein_g,
      goal: goals.protein_g || 150,
      color: "#ff6b4a",
    },
    {
      label: "Carbs",
      val: summary.carbs_g,
      goal: goals.carbs_g || 220,
      color: "#2dd4bf",
    },
    {
      label: "Fat",
      val: summary.fat_g,
      goal: goals.fat_g || 70,
      color: "#fbbf24",
    },
  ];

  const chartMax = Math.max(
    chartMetric === "calories" ? calGoal : goals.protein_g || 150,
    ...history.map((d) => d[chartMetric] || 0),
    10
  );

  const avgMetric = history.length
    ? Math.round(
        history.reduce((sum, d) => sum + (d[chartMetric] || 0), 0) / history.length
      )
    : 0;

  return (
    <div>
      <div className="page-header">
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <h1 className="page-title">
              {greeting}, {user?.name?.split(" ")[0] || "Athlete"}
            </h1>
            <Time3DAccent compact />
          </div>
          <p className="page-subtitle">
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              month: "short",
              day: "numeric",
            })}
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
         
          <Link to="/upload" className="btn btn-primary">
            📸 Scan Meal
          </Link>
        </div>
      </div>

      {/* Body Stats & Auto-Suggestion Banner */}
      <div className="body-banner">
        <div>
          <div style={{ fontWeight: 700, fontSize: "0.95rem" }}>
            {savedBodyStats
              ? `Your Body Plan · ${GOAL_LABELS[user?.goalType] || "Custom"}`
              : "Personalize Your Calories with Height & Weight"}
          </div>
          {savedBodyStats ? (
            <div className="body-stats-row">
              <span className="chip">{user.weight} kg</span>
              <span className="chip">{user.height} cm</span>
              <span className="chip chip-emerald">
                BMI {savedBodyStats.bmi} ({savedBodyStats.bmiLabel})
              </span>
              <span className="chip chip-cyan">
                💧 {savedBodyStats.waterLiters}L water/day
              </span>
            </div>
          ) : (
            <p style={{ fontSize: "0.82rem", color: "var(--text-muted)", marginTop: "4px" }}>
              Enter your height, weight, and goal to get science-backed daily calories &amp; protein targets.
            </p>
          )}
        </div>

        <button
          type="button"
          className="btn btn-ghost"
          style={{ minHeight: "38px", padding: "8px 14px", fontSize: "0.84rem" }}
          onClick={openProfileModal}
        >
          {savedBodyStats ? "Update Stats" : "Calculate My Plan →"}
        </button>
      </div>

      {error && <div className="alert alert-error">{error}</div>}

      {loading ? (
        <div className="glass-card" style={{ textAlign: "center", padding: "48px" }}>
          Loading your nutrition dashboard...
        </div>
      ) : (
        <>
          <div className="dashboard-top">
            {/* Calorie Ring + Macro Bars */}
            <div className="glass-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: "16px",
                }}
              >
                <h2 style={{ fontSize: "1.05rem", fontWeight: 700 }}>
                  Today&apos;s Macros
                </h2>
                <span className="chip chip-emerald">Goal: {calGoal} kcal</span>
              </div>

              <div className="ring-layout">
                <div className="ring-wrap">
                  <svg width="156" height="156" viewBox="0 0 156 156">
                    <defs>
                      <linearGradient id="coralGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={isOver ? "#fb7185" : "#ff6b4a"} />
                        <stop offset="100%" stopColor={isOver ? "#e11d48" : "#fb923c"} />
                      </linearGradient>
                    </defs>
                    <circle
                      cx="78"
                      cy="78"
                      r={radius}
                      fill="none"
                      stroke="rgba(255,255,255,0.08)"
                      strokeWidth="12"
                    />
                    <circle
                      cx="78"
                      cy="78"
                      r={radius}
                      fill="none"
                      stroke="url(#coralGrad)"
                      strokeWidth="12"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      strokeDashoffset={strokeDashoffset}
                      transform="rotate(-90 78 78)"
                      style={{ transition: "stroke-dashoffset 0.6s ease" }}
                    />
                  </svg>
                  <div className="ring-center">
                    <div className="ring-big">{Math.round(summary.calories)}</div>
                    <div className="ring-sub">
                      {isOver ? `${Math.abs(remaining)} over` : `${remaining} left`}
                    </div>
                  </div>
                </div>

                <div className="macro-bars">
                  {macroRows.map((m) => {
                    const pct = Math.min(100, Math.round((m.val / m.goal) * 100));
                    return (
                      <div key={m.label}>
                        <div className="bar-head">
                          <span>{m.label}</span>
                          <span style={{ color: "var(--text-muted)" }}>
                            <strong style={{ color: "var(--text)" }}>
                              {Math.round(m.val)}g
                            </strong>{" "}
                            / {m.goal}g
                          </span>
                        </div>
                        <div className="bar-track">
                          <div
                            className="bar-fill"
                            style={{ width: `${pct}%`, backgroundColor: m.color }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* 7-Day Trend Chart */}
            <div className="glass-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: "10px",
                  flexWrap: "wrap",
                }}
              >
                <div>
                  <h2 style={{ fontSize: "1.05rem", fontWeight: 700 }}>
                    Weekly Trend
                  </h2>
                  <p style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    Avg: {avgMetric}
                    {chartMetric === "calories" ? " kcal/day" : "g protein/day"}
                  </p>
                </div>

                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    className={`chip ${chartMetric === "calories" ? "chip-emerald" : ""}`}
                    style={{ cursor: "pointer" }}
                    onClick={() => setChartMetric("calories")}
                  >
                    Calories
                  </button>
                  <button
                    type="button"
                    className={`chip ${chartMetric === "protein_g" ? "chip-cyan" : ""}`}
                    style={{ cursor: "pointer" }}
                    onClick={() => setChartMetric("protein_g")}
                  >
                    Protein
                  </button>
                </div>
              </div>

              <div className="chart-bars">
                {history.map((day, idx) => {
                  const val = Math.round(day[chartMetric] || 0);
                  const pct = Math.max(val > 0 ? 8 : 0, Math.round((val / chartMax) * 100));
                  const isToday = idx === history.length - 1;
                  const barBg =
                    chartMetric === "calories"
                      ? isToday
                        ? "linear-gradient(180deg, #ff6b4a, #fb923c)"
                        : "rgba(255, 107, 74, 0.5)"
                      : isToday
                      ? "linear-gradient(180deg, #2dd4bf, #14b8a6)"
                      : "rgba(45, 212, 191, 0.45)";

                  return (
                    <div key={day.date} className="chart-col">
                      <span className="chart-val">{val || "-"}</span>
                      <div className="chart-bar-wrap">
                        <div
                          className="chart-bar-fill"
                          style={{ height: `${pct}%`, background: barBg }}
                        />
                      </div>
                      <span
                        className="chart-day"
                        style={{ color: isToday ? "#faf6f3" : undefined }}
                      >
                        {isToday ? "Today" : day.label}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Today's Logged Meals */}
          <div className="glass-card">
            <h2 style={{ fontSize: "1.08rem", fontWeight: 700, marginBottom: "14px" }}>
              Today&apos;s Meals ({meals.length})
            </h2>

            {meals.length === 0 ? (
              <div style={{ textAlign: "center", padding: "32px 12px" }}>
                <p style={{ color: "var(--text-muted)", marginBottom: "14px" }}>
                  No meals logged yet today. Snap your first plate!
                </p>
                <Link to="/upload" className="btn btn-primary">
                  📸 Scan Your First Meal
                </Link>
              </div>
            ) : (
              <div className="meal-feed">
                {meals.map((meal) => (
                  <div key={meal._id} className="meal-card">
                    <div className="meal-card-head">
                      <div>
                        <div className="chip-row" style={{ marginTop: 0 }}>
                          <span className="chip chip-emerald">{meal.mealType}</span>
                          <span className="chip chip-cyan">
                            Score {meal.healthScore || 7}/10
                          </span>
                          <span className="chip">
                            {new Date(meal.date).toLocaleTimeString([], {
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                        </div>
                        <div className="meal-title">{meal.dishSummary}</div>
                      </div>

                      <button
                        type="button"
                        className="btn-danger-sm"
                        onClick={() => handleDeleteMeal(meal._id)}
                      >
                        Delete
                      </button>
                    </div>

                    <div
                      className="item-mini-macros"
                      style={{ marginTop: "10px", fontWeight: 700 }}
                    >
                      <span className="c-cal">
                        {Math.round(meal.totals?.calories || 0)} kcal
                      </span>
                      <span className="c-pro">
                        P: {Math.round(meal.totals?.protein_g || 0)}g
                      </span>
                      <span className="c-carb">
                        C: {Math.round(meal.totals?.carbs_g || 0)}g
                      </span>
                      <span className="c-fat">
                        F: {Math.round(meal.totals?.fat_g || 0)}g
                      </span>
                    </div>

                    {meal.items?.length > 0 && (
                      <div className="meal-items-chips">
                        {meal.items.map((it, idx) => (
                          <span key={idx} className="chip">
                            {it.name} · {it.grams}g
                          </span>
                        ))}
                      </div>
                    )}

                    {meal.aiTip && (
                      <p
                        style={{
                          marginTop: "10px",
                          fontSize: "0.8rem",
                          color: "#fed7aa",
                        }}
                      >
                        💡 {meal.aiTip}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}

      {/* Body Profile & Auto-Suggestion Modal */}
      {showGoalModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowGoalModal(false)}
        >
          <div
            className="glass-card modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: "1.2rem", fontWeight: 800, marginBottom: "4px" }}>
              Body Profile &amp; Macro Planner
            </h2>
            <p
              style={{
                fontSize: "0.82rem",
                color: "var(--text-muted)",
                marginBottom: "14px",
              }}
            >
              Enter your stats for personalized calorie &amp; macro recommendations.
            </p>

            <form onSubmit={handleSaveGoals}>
              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Weight (kg)</label>
                  <input
                    className="input"
                    type="number"
                    min={30}
                    max={250}
                    step="0.5"
                    value={profileForm.weight}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, weight: e.target.value })
                    }
                  />
                </div>

                <div className="form-group">
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "6px",
                    }}
                  >
                    <label className="form-label" style={{ marginBottom: 0 }}>
                      Height
                    </label>
                    <div className="unit-toggle">
                      <button
                        type="button"
                        className={`unit-btn ${heightUnit === "ft" ? "active" : ""}`}
                        onClick={() => {
                          const f = cmToFeetInches(profileForm.heightCm);
                          setProfileForm((p) => ({ ...p, feet: f.feet, inches: f.inches }));
                          setHeightUnit("ft");
                        }}
                      >
                        ft/in
                      </button>
                      <button
                        type="button"
                        className={`unit-btn ${heightUnit === "cm" ? "active" : ""}`}
                        onClick={() => {
                          setProfileForm((p) => ({
                            ...p,
                            heightCm: feetInchesToCm(p.feet, p.inches),
                          }));
                          setHeightUnit("cm");
                        }}
                      >
                        cm
                      </button>
                    </div>
                  </div>

                  {heightUnit === "ft" ? (
                    <div className="grid-2">
                      <input
                        className="input"
                        type="number"
                        min={4}
                        max={7}
                        placeholder="ft"
                        value={profileForm.feet}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, feet: e.target.value })
                        }
                      />
                      <input
                        className="input"
                        type="number"
                        min={0}
                        max={11}
                        placeholder="in"
                        value={profileForm.inches}
                        onChange={(e) =>
                          setProfileForm({ ...profileForm, inches: e.target.value })
                        }
                      />
                    </div>
                  ) : (
                    <input
                      className="input"
                      type="number"
                      min={120}
                      max={230}
                      value={profileForm.heightCm}
                      onChange={(e) =>
                        setProfileForm({ ...profileForm, heightCm: e.target.value })
                      }
                    />
                  )}
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Age</label>
                  <input
                    className="input"
                    type="number"
                    min={14}
                    max={90}
                    value={profileForm.age}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, age: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Gender</label>
                  <select
                    className="select"
                    value={profileForm.gender}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, gender: e.target.value })
                    }
                  >
                    <option value="male">Male</option>
                    <option value="female">Female</option>
                    <option value="other">Other</option>
                  </select>
                </div>
              </div>

              <div className="grid-2">
                <div className="form-group">
                  <label className="form-label">Activity</label>
                  <select
                    className="select"
                    value={profileForm.activityLevel}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, activityLevel: e.target.value })
                    }
                  >
                    <option value="sedentary">Sedentary (Desk)</option>
                    <option value="light">Light (1–3 days/wk)</option>
                    <option value="moderate">Moderate (3–5 days/wk)</option>
                    <option value="active">Heavy Training (6–7d)</option>
                  </select>
                </div>
                <div className="form-group">
                  <label className="form-label">Goal</label>
                  <select
                    className="select"
                    value={profileForm.goalType}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, goalType: e.target.value })
                    }
                  >
                    <option value="cut">Fat Loss (Cut)</option>
                    <option value="recomp">Body Recomp</option>
                    <option value="maintain">Maintain</option>
                    <option value="bulk">Lean Bulk</option>
                  </select>
                </div>
              </div>

              {/* Live Calculated Suggestion Card */}
              <div className="suggestion-preview">
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "8px",
                    flexWrap: "wrap",
                  }}
                >
                  <strong style={{ fontSize: "0.88rem" }}>
                    Suggested Plan · BMI {liveSuggestion.bmi} ({liveSuggestion.bmiLabel})
                  </strong>
                  <button
                    type="button"
                    className="chip chip-emerald"
                    style={{ cursor: "pointer" }}
                    onClick={applySuggestedMacros}
                  >
                    ⚡ Fill Recommended
                  </button>
                </div>
                <div className="item-mini-macros" style={{ fontWeight: 700, marginTop: "8px" }}>
                  <span className="c-cal">
                    {liveSuggestion.suggestedGoals.calories} kcal
                  </span>
                  <span className="c-pro">
                    P: {liveSuggestion.suggestedGoals.protein_g}g
                  </span>
                  <span className="c-carb">
                    C: {liveSuggestion.suggestedGoals.carbs_g}g
                  </span>
                  <span className="c-fat">
                    F: {liveSuggestion.suggestedGoals.fat_g}g
                  </span>
                </div>
                <p style={{ fontSize: "0.76rem", color: "var(--text-muted)", marginTop: "6px" }}>
                  Maintenance: {liveSuggestion.maintenanceCalories} kcal · Water:{" "}
                  {liveSuggestion.waterLiters}L/day. {liveSuggestion.tip}
                </p>
              </div>

             {/* Final Editable Targets */}
              <div className="form-group">
                <label className="form-label">Your Daily Calories (kcal)</label>
                <input
                  className="input"
                  type="number"
                  min={1000}
                  max={6000}
                  value={profileForm.calories}
                  onChange={(e) =>
                    setProfileForm({ ...profileForm, calories: e.target.value })
                  }
                />
              </div>

              <div className="grid-3">
                <div className="form-group">
                  <label className="form-label">Protein (g)</label>
                  <input
                    className="input"
                    type="number"
                    min={30}
                    max={400}
                    value={profileForm.protein_g}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, protein_g: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Carbs (g)</label>
                  <input
                    className="input"
                    type="number"
                    min={20}
                    max={700}
                    value={profileForm.carbs_g}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, carbs_g: e.target.value })
                    }
                  />
                </div>
                <div className="form-group">
                  <label className="form-label">Fat (g)</label>
                  <input
                    className="input"
                    type="number"
                    min={15}
                    max={250}
                    value={profileForm.fat_g}
                    onChange={(e) =>
                      setProfileForm({ ...profileForm, fat_g: e.target.value })
                    }
                  />
                </div>
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "6px" }}>
                <button
                  type="button"
                  className="btn btn-ghost btn-full"
                  onClick={() => setShowGoalModal(false)}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="btn btn-primary btn-full"
                  disabled={savingGoals}
                >
                  {savingGoals ? "Saving..." : "Save Profile & Plan"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default MealSummary;