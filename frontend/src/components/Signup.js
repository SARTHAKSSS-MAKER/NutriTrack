import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import "../App.css";

const Signup = () => {
  const [formData, setFormData] = useState({ name: "", email: "", password: "" });
  const [message, setMessage] = useState("");
  const navigate = useNavigate();

  const handleChange = (e) => setFormData({ ...formData, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      const res = await fetch("http://localhost:5000/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(formData)
      });
      const data = await res.json();
      if (res.ok) {
        // ✅ Store userId & token immediately after signup
        localStorage.setItem("userId", data.user.id);
        localStorage.setItem("token", data.token);

        setMessage("Signup successful ✅ Redirecting...");
        setTimeout(() => navigate("/upload"), 1500);
      } else setMessage(data.message || "Signup failed ❌");
    } catch (error) {
      setMessage("Error connecting to server ❌");
    }
  };

  return (
    <div className="home-page">
      <h2 className="main-title">Signup</h2>
      <form onSubmit={handleSubmit} className="form-container">
        <input type="text" name="name" placeholder="Name" value={formData.name} onChange={handleChange} required />
        <input type="email" name="email" placeholder="Email" value={formData.email} onChange={handleChange} required />
        <input type="password" name="password" placeholder="Password" value={formData.password} onChange={handleChange} required />
        <button type="submit" className="btn">Signup</button>
      </form>
      {message && <p className="message">{message}</p>}
    </div>
  );
};

export default Signup;