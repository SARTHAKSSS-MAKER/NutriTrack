export const API_BASE =
  process.env.REACT_APP_API_URL || "http://localhost:5000";

export const getToken = () => localStorage.getItem("token");

export const getStoredUser = () => {
  try {
    const raw = localStorage.getItem("user");
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export const saveSession = ({ token, user }) => {
  if (token) localStorage.setItem("token", token);
  if (user) {
    localStorage.setItem("user", JSON.stringify(user));
    localStorage.setItem("userId", user.id || user._id || "");
  }
};

export const clearSession = () => {
  localStorage.removeItem("token");
  localStorage.removeItem("user");
  localStorage.removeItem("userId");
};

async function request(path, options = {}) {
  const token = getToken();
  const headers = { ...(options.headers || {}) };

  if (!(options.body instanceof FormData) && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, { ...options, headers });
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || data.error || `Request failed (${res.status})`);
  }
  return data;
}

export const api = {
  // Auth
  login: (payload) =>
    request("/auth/login", { method: "POST", body: JSON.stringify(payload) }),
  signup: (payload) =>
    request("/auth/signup", { method: "POST", body: JSON.stringify(payload) }),
  googleLogin: (credential) =>
    request("/auth/google", {
      method: "POST",
      body: JSON.stringify({ credential }),
    }),
  demoLogin: () => request("/auth/demo", { method: "POST" }),
  getMe: () => request("/auth/me"),
  updateGoals: (payload) =>
    request("/auth/goals", { method: "PUT", body: JSON.stringify(payload) }),

  // Hybrid AI Analysis
  analyzeImage: (file, mode = "ai") => {
    const formData = new FormData();
    formData.append("image", file);
    formData.append("mode", mode);
    return request("/analyze/food-image", { method: "POST", body: formData });
  },
  analyzeText: (query) =>
    request("/analyze/text", {
      method: "POST",
      body: JSON.stringify({ query }),
    }),

  // Meals & Analytics
  saveMeal: (payload) =>
    request("/meals", { method: "POST", body: JSON.stringify(payload) }),
  getTodayMeals: () => request("/meals/today"),
  getHistory: () => request("/meals/history"),
  deleteMeal: (id) => request(`/meals/${id}`, { method: "DELETE" }),

  // Admin Command Center (RBAC protected on backend)
  adminOverview: () => request("/admin/overview"),
  adminUsers: (search = "") =>
    request(
      `/admin/users${search ? `?search=${encodeURIComponent(search)}` : ""}`
    ),
  adminUserMeals: (id) => request(`/admin/users/${id}/meals`),
  adminResetQuota: (id) =>
    request(`/admin/users/${id}/reset-quota`, { method: "POST" }),
  adminToggleBan: (id) =>
    request(`/admin/users/${id}/ban`, { method: "PATCH" }),
  adminDeleteUser: (id) =>
    request(`/admin/users/${id}`, { method: "DELETE" }),
};