import React, { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api";

const Login = ({ onAuthSuccess }) => {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api.login({ email, password });
      onAuthSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleDemo = async () => {
    setError("");
    setDemoLoading(true);
    try {
      const data = await api.demoLogin();
      onAuthSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="auth-wrapper">
      <div className="glass-card auth-card">
        <span className="auth-hero-tag">AI Multimodal Nutrition Engine</span>
        <h1 className="page-title">Welcome to NutriTrack</h1>
        <p className="page-subtitle">
          Snap any meal to detect every dish, portion weight, and macro instantly.
        </p>

        <div className="demo-box">
          <p>
            <strong>Recruiter or quick preview?</strong> Launch an instant demo
            account preloaded with today&apos;s meals &amp; 7-day analytics.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-full"
            onClick={handleDemo}
            disabled={demoLoading || loading}
          >
            {demoLoading ? "Loading Demo Dashboard..." : "⚡ 1-Click Demo Login"}
          </button>
        </div>

        <div className="divider">or sign in with email</div>

        {error && <div className="alert alert-error">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Email</label>
            <input
              className="input"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label">Password</label>
            <input
              className="input"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-ghost btn-full"
            disabled={loading || demoLoading}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <p className="auth-footer">
          New here? <Link to="/signup">Create a free account</Link>
        </p>
      </div>
    </div>
  );
};

export default Login;