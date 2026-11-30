import React, { useState, useEffect, useCallback } from "react";
import { api } from "../api";

const formatRelative = (dateStr) => {
  if (!dateStr) return "Never";
  const diffSec = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diffSec < 60) return "Just now";
  if (diffSec < 3600) return `${Math.floor(diffSec / 60)}m ago`;
  if (diffSec < 86400) return `${Math.floor(diffSec / 3600)}h ago`;
  const days = Math.floor(diffSec / 86400);
  if (days < 7) return `${days}d ago`;
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
  });
};

const formatDateShort = (dateStr) => {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "2-digit",
  });
};

const ENGINE_LABELS = {
  "gemini-vision": "Gemini Vision",
  "gemini-text": "Gemini Text",
  "local-cnn": "Local CNN",
  manual: "Manual",
};

const AdminDashboard = ({ currentUser }) => {
  const [overview, setOverview] = useState(null);
  const [users, setUsers] = useState([]);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all");
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState(null);
  const [toast, setToast] = useState({ type: "", text: "" });

  // Meal inspector modal
  const [selectedUserMeals, setSelectedUserMeals] = useState(null);
  const [mealsLoading, setMealsLoading] = useState(false);

  const showToast = (type, text) => {
    setToast({ type, text });
    setTimeout(() => setToast({ type: "", text: "" }), 3500);
  };

  const fetchAll = useCallback(async (query = "") => {
    try {
      setLoading(true);
      const [ov, usr] = await Promise.all([
        api.adminOverview(),
        api.adminUsers(query),
      ]);
      setOverview(ov);
      setUsers(usr.users || []);
    } catch (err) {
      showToast("error", err.message || "Failed to load admin data");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchAll(search);
    }, 250);
    return () => clearTimeout(timer);
  }, [search, fetchAll]);

  const handleResetQuota = async (u) => {
    setActionId(u.id);
    try {
      const res = await api.adminResetQuota(u.id);
      showToast("success", res.message);
      fetchAll(search);
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setActionId(null);
    }
  };

  const handleToggleBan = async (u) => {
    setActionId(u.id);
    try {
      const res = await api.adminToggleBan(u.id);
      showToast("success", res.message);
      fetchAll(search);
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setActionId(null);
    }
  };

  const handleDeleteUser = async (u) => {
    const confirmed = window.confirm(
      `Permanently delete ${u.name} (${u.email}) and all ${u.mealCount} of their logged meals?`
    );
    if (!confirmed) return;

    setActionId(u.id);
    try {
      const res = await api.adminDeleteUser(u.id);
      showToast("success", res.message);
      fetchAll(search);
    } catch (err) {
      showToast("error", err.message);
    } finally {
      setActionId(null);
    }
  };

  const handleInspectMeals = async (u) => {
    setMealsLoading(true);
    setSelectedUserMeals({ user: u, meals: [] });
    try {
      const res = await api.adminUserMeals(u.id);
      setSelectedUserMeals(res);
    } catch (err) {
      showToast("error", err.message);
      setSelectedUserMeals(null);
    } finally {
      setMealsLoading(false);
    }
  };

  const filteredUsers = users.filter((u) => {
    if (filter === "google") return u.authProvider === "google" || u.authProvider === "both";
    if (filter === "admin") return u.role === "admin";
    if (filter === "banned") return u.isBanned;
    if (filter === "high-usage") return u.scanLimit && u.scansToday >= 10;
    return true;
  });

  const kpis = overview?.kpis || {};
  const weekly = overview?.weeklyActivity || [];
  const maxWeeklyMeals = Math.max(1, ...weekly.map((d) => d.meals));
  const engines = overview?.engineBreakdown || [];
  const totalEngineCount = Math.max(
    1,
    engines.reduce((sum, e) => sum + e.count, 0)
  );

  return (
    <div className="admin-page">
      <div className="admin-header">
        <div>
          <span className="admin-badge">Admin Command Center</span>
          <h1 className="page-title">NutriTrack Control Panel</h1>
          <p className="page-subtitle">
            Signed in as <strong>{currentUser?.email}</strong> · Unlimited AI Scans Active
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => fetchAll(search)}
          disabled={loading}
        >
          {loading ? "Refreshing..." : "↻ Refresh Live Data"}
        </button>
      </div>

      {toast.text && (
        <div
          className={`alert ${
            toast.type === "error" ? "alert-error" : "admin-toast-success"
          }`}
        >
          {toast.text}
        </div>
      )}

      {/* KPI Strip */}
      <div className="admin-kpi-grid">
        <div className="glass-card admin-kpi-card">
          <span className="admin-kpi-label">Total Users</span>
          <strong className="admin-kpi-val">{kpis.totalUsers ?? "—"}</strong>
          <span className="admin-kpi-sub">
            {kpis.googleUsers ?? 0} via Google OAuth
          </span>
        </div>

        <div className="glass-card admin-kpi-card">
          <span className="admin-kpi-label">Active (24h)</span>
          <strong className="admin-kpi-val admin-accent-teal">
            {kpis.active24h ?? "—"}
          </strong>
          <span className="admin-kpi-sub">Live recent sessions</span>
        </div>

        <div className="glass-card admin-kpi-card">
          <span className="admin-kpi-label">Meals Logged</span>
          <strong className="admin-kpi-val">{kpis.totalMeals ?? "—"}</strong>
          <span className="admin-kpi-sub">
            +{kpis.mealsToday ?? 0} logged today
          </span>
        </div>

        <div className="glass-card admin-kpi-card">
          <span className="admin-kpi-label">AI Scans Today</span>
          <strong className="admin-kpi-val admin-accent-sky">
            {kpis.scansToday ?? "—"}
          </strong>
          <span className="admin-kpi-sub">
            {kpis.dailyScanLimit || 15}/day cap per user
          </span>
        </div>

        <div className="glass-card admin-kpi-card">
          <span className="admin-kpi-label">Lifetime AI Scans</span>
          <strong className="admin-kpi-val">{kpis.totalScans ?? "—"}</strong>
          <span className="admin-kpi-sub">Protected Gemini quota</span>
        </div>

        <div className="glass-card admin-kpi-card">
          <span className="admin-kpi-label">Suspended</span>
          <strong className="admin-kpi-val admin-accent-rose">
            {kpis.bannedUsers ?? 0}
          </strong>
          <span className="admin-kpi-sub">Blocked accounts</span>
        </div>
      </div>

      {/* Analytics Row */}
      <div className="admin-charts-grid">
        <div className="glass-card admin-panel">
          <div className="admin-panel-head">
            <h3>7-Day Platform Meal Activity</h3>
            <span className="admin-muted">Meals logged per day (IST)</span>
          </div>
          {weekly.length === 0 ? (
            <p className="admin-empty">No meals logged in the past 7 days yet.</p>
          ) : (
            <div className="admin-bars">
              {weekly.map((day) => {
                const heightPct = Math.max(12, Math.round((day.meals / maxWeeklyMeals) * 100));
                return (
                  <div className="admin-bar-col" key={day.date}>
                    <span className="admin-bar-num">{day.meals}</span>
                    <div className="admin-bar-track">
                      <div
                        className="admin-bar-fill"
                        style={{ height: `${heightPct}%` }}
                        title={`${day.date}: ${day.meals} meals (avg ${day.avgCalories} kcal)`}
                      />
                    </div>
                    <span className="admin-bar-date">{day.date.slice(5)}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="glass-card admin-panel">
          <div className="admin-panel-head">
            <h3>AI Engine Mix</h3>
            <span className="admin-muted">Breakdown across saved meals</span>
          </div>
          {engines.length === 0 ? (
            <p className="admin-empty">No engine analytics recorded yet.</p>
          ) : (
            <div className="admin-engine-list">
              {engines.map((e) => {
                const pct = Math.round((e.count / totalEngineCount) * 100);
                return (
                  <div className="admin-engine-row" key={e.engine}>
                    <div className="admin-engine-meta">
                      <span>{ENGINE_LABELS[e.engine] || e.engine}</span>
                      <strong>
                        {e.count} ({pct}%)
                      </strong>
                    </div>
                    <div className="admin-progress-track">
                      <div
                        className="admin-progress-fill"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>

      {/* User Directory */}
      <div className="glass-card admin-panel">
        <div className="admin-toolbar">
          <div>
            <h3>Registered Users ({filteredUsers.length})</h3>
            <p className="admin-muted">
              Inspect meals, reset daily 15-scan quotas, or manage accounts
            </p>
          </div>
          <div className="admin-controls">
            <input
              type="text"
              className="input admin-search"
              placeholder="Search name or Gmail..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
            <div className="admin-filter-pills">
              {[
                { key: "all", label: "All" },
                { key: "google", label: "Google" },
                { key: "high-usage", label: "10+ Scans" },
                { key: "banned", label: "Banned" },
              ].map((f) => (
                <button
                  key={f.key}
                  type="button"
                  className={`admin-pill ${filter === f.key ? "active" : ""}`}
                  onClick={() => setFilter(f.key)}
                >
                  {f.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="admin-table-wrap">
          <table className="admin-table">
            <thead>
              <tr>
                <th>User</th>
                <th>Auth</th>
                <th>Today&apos;s Scans</th>
                <th>Meals &amp; Goal</th>
                <th>Last Active</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredUsers.length === 0 ? (
                <tr>
                  <td colSpan="6" className="admin-empty-cell">
                    {loading ? "Loading users..." : "No matching users found."}
                  </td>
                </tr>
              ) : (
                filteredUsers.map((u) => {
                  const isSelf = u.id === currentUser?.id;
                  const isAdmin = u.role === "admin";
                  const quotaPct = u.scanLimit
                    ? Math.min(100, Math.round((u.scansToday / u.scanLimit) * 100))
                    : 0;

                  return (
                    <tr key={u.id} className={u.isBanned ? "admin-row-banned" : ""}>
                      <td>
                        <div className="admin-user-cell">
                          {u.avatar ? (
                            <img
                              src={u.avatar}
                              alt={u.name}
                              className="admin-avatar"
                              referrerPolicy="no-referrer"
                            />
                          ) : (
                            <div className="admin-avatar-fallback">
                              {(u.name || "U").charAt(0).toUpperCase()}
                            </div>
                          )}
                          <div>
                            <div className="admin-user-name">
                              {u.name}
                              {isAdmin && <span className="tag-admin">ADMIN</span>}
                              {u.isBanned && <span className="tag-banned">BANNED</span>}
                            </div>
                            <div className="admin-user-email">{u.email}</div>
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className={`tag-provider tag-${u.authProvider}`}>
                          {u.authProvider === "both"
                            ? "Google + Email"
                            : u.authProvider === "google"
                            ? "Google"
                            : "Email"}
                        </span>
                      </td>

                      <td>
                        {isAdmin ? (
                          <div className="admin-quota-unlimited">∞ Unlimited</div>
                        ) : (
                          <div className="admin-quota-box">
                            <span
                              className={
                                u.scansToday >= (u.scanLimit || 15)
                                  ? "admin-accent-rose"
                                  : ""
                              }
                            >
                              {u.scansToday} / {u.scanLimit || 15}
                            </span>
                            <div className="admin-mini-bar">
                              <div
                                className="admin-mini-fill"
                                style={{ width: `${quotaPct}%` }}
                              />
                            </div>
                          </div>
                        )}
                        <div className="admin-sub-cell">{u.totalScans} lifetime</div>
                      </td>

                      <td>
                        <div>
                          <strong>{u.mealCount}</strong> meals
                        </div>
                        <div className="admin-sub-cell">
                          {u.goalType?.toUpperCase()} · {u.dailyGoals?.calories || 2200} kcal
                        </div>
                      </td>

                      <td>
                        <div>{formatRelative(u.lastActiveAt)}</div>
                        <div className="admin-sub-cell">
                          Joined {formatDateShort(u.createdAt)}
                        </div>
                      </td>

                      <td>
                        <div className="admin-actions">
                          <button
                            type="button"
                            className="admin-btn"
                            onClick={() => handleInspectMeals(u)}
                          >
                            Meals
                          </button>
                          {!isAdmin && u.scansToday > 0 && (
                            <button
                              type="button"
                              className="admin-btn admin-btn-teal"
                              disabled={actionId === u.id}
                              onClick={() => handleResetQuota(u)}
                            >
                              Reset Quota
                            </button>
                          )}
                          {!isAdmin && !isSelf && (
                            <>
                              <button
                                type="button"
                                className="admin-btn admin-btn-warn"
                                disabled={actionId === u.id}
                                onClick={() => handleToggleBan(u)}
                              >
                                {u.isBanned ? "Unban" : "Ban"}
                              </button>
                              <button
                                type="button"
                                className="admin-btn admin-btn-danger"
                                disabled={actionId === u.id}
                                onClick={() => handleDeleteUser(u)}
                              >
                                Delete
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* User Meal Inspector Modal */}
      {selectedUserMeals && (
        <div
          className="admin-modal-backdrop"
          onClick={() => setSelectedUserMeals(null)}
        >
          <div
            className="glass-card admin-modal"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-modal-head">
              <div>
                <h3>{selectedUserMeals.user?.name}&apos;s Recent Meals</h3>
                <p className="admin-muted">
                  {selectedUserMeals.user?.email} · Goal:{" "}
                  {selectedUserMeals.user?.dailyGoals?.calories || 2200} kcal /{" "}
                  {selectedUserMeals.user?.dailyGoals?.protein_g || 150}g protein
                </p>
              </div>
              <button
                type="button"
                className="admin-btn"
                onClick={() => setSelectedUserMeals(null)}
              >
                ✕ Close
              </button>
            </div>

            <div className="admin-modal-body">
              {mealsLoading ? (
                <p className="admin-empty">Loading meal logs...</p>
              ) : selectedUserMeals.meals.length === 0 ? (
                <p className="admin-empty">This user hasn&apos;t logged any meals yet.</p>
              ) : (
                selectedUserMeals.meals.map((m) => (
                  <div className="admin-meal-item" key={m._id}>
                    <div className="admin-meal-top">
                      <strong>{m.dishSummary}</strong>
                      <span className="tag-provider">
                        {m.mealType} · {ENGINE_LABELS[m.engine] || m.engine}
                      </span>
                    </div>
                    <div className="admin-meal-macros">
                      <span>{Math.round(m.totals?.calories || 0)} kcal</span>
                      <span>P: {Math.round(m.totals?.protein_g || 0)}g</span>
                      <span>C: {Math.round(m.totals?.carbs_g || 0)}g</span>
                      <span>F: {Math.round(m.totals?.fat_g || 0)}g</span>
                      <span className="admin-muted">
                        {formatRelative(m.date || m.createdAt)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboard;