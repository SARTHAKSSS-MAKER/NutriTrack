import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "../App.css";
import { login } from "../api";

const Login = () => {
  const [form, setForm] = useState({ email: "", password: "" });
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await login(form);
      // ✅ Store token & userId for Add to Meal
      localStorage.setItem("token", res.data.token);
      localStorage.setItem("userId", res.data.user.id);

      setMessage("Login successful ✅ Redirecting...");
      setTimeout(() => navigate("/upload"), 1500);
    } catch (err) {
      console.error(err);
      setMessage("Login failed ❌");
    }
  };

  return (
    <div className="home-page">
      <h2 className="main-title">Login</h2>
      <form onSubmit={handleSubmit} className="form-container">
        <input
          type="email"
          name="email"
          placeholder="Email"
          value={form.email}
          onChange={handleChange}
          required
        />
        <input
          type="password"
          name="password"
          placeholder="Password"
          value={form.password}
          onChange={handleChange}
          required
        />
        <button type="submit" className="btn">Login</button>
      </form>
      {message && <p className="message">{message}</p>}
    </div>
  );
};

export default Login;