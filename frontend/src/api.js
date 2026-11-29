import axios from 'axios';

const API_BASE = 'http://localhost:5000'; // backend URL

export const signup = (data) => axios.post(`${API_BASE}/auth/signup`, data);
export const login = (data) => axios.post(`${API_BASE}/auth/login`, data);

export const uploadFoodImage = (formData, token) =>
  axios.post(`${API_BASE}/analyze/food-image`, formData, {
    headers: {
      Authorization: `Bearer ${token}`,  // token for authenticated user
      'Content-Type': 'multipart/form-data',
    },
  });

export const getMealsToday = (token) =>
  axios.get(`${API_BASE}/meals/today`, {
    headers: { Authorization: `Bearer ${token}` },
  });