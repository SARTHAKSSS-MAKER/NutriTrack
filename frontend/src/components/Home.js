import React from "react";
import { useNavigate } from "react-router-dom";
import "../App.css";

const Home = () => {
  const navigate = useNavigate();

  return (
    <div className="home-page">
      <h1 className="main-title">🍎 Welcome to NutriTrack 🍎</h1>
      <p className="subtitle">Track your meals, calories, and nutrition easily!</p>
      <div className="button-group">
        <button className="btn" onClick={() => navigate("/signup")}>Signup</button>
        <button className="btn" onClick={() => navigate("/login")}>Login</button>
        <button className="btn" onClick={() => navigate("/upload")}>Upload Food</button>
         </div>
    </div>
  );
};

export default Home;