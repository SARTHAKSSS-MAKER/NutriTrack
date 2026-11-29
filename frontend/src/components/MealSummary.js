import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

const GOAL_PRESETS = {
  cut: { label: "Fat Loss / Cut", calories: 2100, protein_g: 165, carbs_g: 190, fat_g: 60 },
  maintain: { label: "Maintain", calories: 2500, protein_g: 155, carbs_g: 270, fat_g: 75 },
  bulk: { label: "Lean Bulk", calories: 2900, protein_g: 175, carbs_g: 340, fat_g: 85 },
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
  const [chartMetric, setChartMetric] = useState("calories"); // "calories" | "protein_g"
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Edit goals modal state
  const [showGoalModal, setShowGoalModal] = useState(false);
  const [goalForm, setGoalForm] = useState({
    goalType: user?.goalType || "cut",
    ...goals,
  });
  const [savingGoals, setSavingGoals] = useState(false);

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
        setGoalForm((prev) => ({ ...prev, ...todayData.dailyGoals }));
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
      const data = await api.updateGoals(goalForm);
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
      color: "#10b981",
    },
    {
      label: "Carbs",
      val: summary.carbs_g,
      goal: goals.carbs_g || 220,
      color: "#38bdf8",
    },
    {
      label: "Fat",
      val: summary.fat_g,
      goal: goals.fat_g || 70,
      color: "#f59e0b",
    },
  ];

  // 7-day chart scaling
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
          <h1 className="page-title">Daily Nutrition Hub</h1>
          <p className="page-subtitle">
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              month: "short",
              day: "numeric",
            })}
          </p>
        </div>

        <div style={{ display: "flex", gap: "10px", flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => setShowGoalModal(true)}
          >
            🎯 Edit Goals
          </button>
          <Link to="/upload" className="btn btn-primary">
            📸 Scan Meal
          </Link>
        </div>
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
                <span className="chip chip-emerald">
                  Target: {calGoal} kcal
                </span>
              </div>

              <div className="ring-layout">
                <div className="ring-wrap">
                  <svg width="156" height="156" viewBox="0 0 156 156">
                    <defs>
                      <linearGradient id="calGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={isOver ? "#f43f5e" : "#10b981"} />
                        <stop offset="100%" stopColor={isOver ? "#fb7185" : "#06b6d4"} />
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
                      stroke="url(#calGrad)"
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
                      {isOver
                        ? `${Math.abs(remaining)} over`
                        : `${remaining} left`}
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

            {/* 7-Day Analytics Chart */}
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
                    7-Day Trend
                  </h2>
                  <p style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
                    Avg: {avgMetric}
                    {chartMetric === "calories" ? " kcal/day" : "g protein/day"}
                  </p>
                </div>

                <div style={{ display: "flex", gap: "6px" }}>
                  <button
                    type="button"
                    className={`chip ${chartMetric === "calories" ? "chip-amber" : ""}`}
                    style={{ cursor: "pointer" }}
                    onClick={() => setChartMetric("calories")}
                  >
                    Calories
                  </button>
                  <button
                    type="button"
                    className={`chip ${chartMetric === "protein_g" ? "chip-emerald" : ""}`}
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
                        ? "linear-gradient(180deg, #fb923c, #f59e0b)"
                        : "rgba(251, 146, 60, 0.45)"
                      : isToday
                      ? "linear-gradient(180deg, #10b981, #06b6d4)"
                      : "rgba(16, 185, 129, 0.45)";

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
                        style={{ color: isToday ? "#f8fafc" : undefined }}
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
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                marginBottom: "16px",
              }}
            >
              <h2 style={{ fontSize: "1.1rem", fontWeight: 700 }}>
                Today&apos;s Meals ({meals.length})
              </h2>
            </div>

            {meals.length === 0 ? (
              <div style={{ textAlign: "center", padding: "36px 12px" }}>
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
                          <span className="chip chip-cyan">{meal.mealType}</span>
                          <span className="chip chip-emerald">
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
                          color: "#c4b5fd",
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

      {/* Edit Goals Modal */}
      {showGoalModal && (
        <div
          className="modal-backdrop"
          onClick={() => setShowGoalModal(false)}
        >
          <div
            className="glass-card modal-card"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 style={{ fontSize: "1.2rem", fontWeight: 800, marginBottom: "6px" }}>
              Daily Macro Goals
            </h2>
            <p
              style={{
                fontSize: "0.82rem",
                color: "var(--text-muted)",
                marginBottom: "14px",
              }}
            >
              Pick a preset or customize your exact daily targets.
            </p>

            <div className="chip-row" style={{ marginBottom: "16px" }}>
              {Object.entries(GOAL_PRESETS).map(([key, preset]) => (
                <button
                  key={key}
                  type="button"
                  className={`chip ${goalForm.goalType === key ? "chip-emerald" : ""}`}
                  style={{ cursor: "pointer" }}
                  onClick={() =>
                    setGoalForm({
                      goalType: key,
                      calories: preset.calories,
                      protein_g: preset.protein_g,
                      carbs_g: preset.carbs_g,
                      fat_g: preset.fat_g,
                    })
                  }
                >
                  {preset.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleSaveGoals}>
              <div className="form-group">
                <label className="form-label">Daily Calories (kcal)</label>
                <input
                  className="input"
                  type="number"
                  min={1000}
                  max={6000}
                  value={goalForm.calories}
                  onChange={(e) =>
                    setGoalForm({ ...goalForm, calories: Number(e.target.value) })
                  }
                />
              </div>
              <div
                style={{
                  display: "grid",
                  gridTemplateColumns: "repeat(3, 1fr)",
                  gap: "10px",
                }}
              >
                <div className="form-group">
                  <label className="form-label">Protein (g)</label>
                  <input
                    className="input"
                    type="number"
                    min={30}
                    max={400}
                    value={goalForm.protein_g}
                    onChange={(e) =>
                      setGoalForm({ ...goalForm, protein_g: Number(e.target.value) })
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
                    value={goalForm.carbs_g}
                    onChange={(e) =>
                      setGoalForm({ ...goalForm, carbs_g: Number(e.target.value) })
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
                    value={goalForm.fat_g}
                    onChange={(e) =>
                      setGoalForm({ ...goalForm, fat_g: Number(e.target.value) })
                    }
                  />
                </div>
              </div>

              <div style={{ display: "flex", gap: "10px", marginTop: "8px" }}>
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
                  {savingGoals ? "Saving..." : "Save Goals"}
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