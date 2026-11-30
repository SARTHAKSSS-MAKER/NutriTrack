import React, { useState } from "react";
import { Link } from "react-router-dom";
import { GoogleLogin } from "@react-oauth/google";
import { api } from "../api";

const Signup = ({ onAuthSuccess }) => {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const data = await api.signup({ name, email, password });
      onAuthSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSuccess = async (credentialResponse) => {
    if (!credentialResponse?.credential) {
      setError("Google did not return a sign-in token. Please try again.");
      return;
    }
    setError("");
    setGoogleLoading(true);
    try {
      const data = await api.googleLogin(credentialResponse.credential);
      onAuthSuccess(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setGoogleLoading(false);
    }
  };

  const busy = loading || googleLoading;

  return (
    <div className="auth-wrapper">
      <div className="glass-card auth-card">
        <span className="auth-hero-tag">NutriTrack 2.0</span>
        <h1 className="page-title">Create Account</h1>
        <p className="page-subtitle">
          Track calories, protein, and daily goals with Vision AI.
        </p>

        {error && (
          <div className="alert alert-error" style={{ marginTop: "14px" }}>
            {error}
          </div>
        )}

        <div className="google-auth-wrap">
          {process.env.REACT_APP_GOOGLE_CLIENT_ID ? (
            <GoogleLogin
              onSuccess={handleGoogleSuccess}
              onError={() => setError("Google Sign-Up failed. Please try again.")}
              theme="filled_black"
              shape="pill"
              size="large"
              text="signup_with"
              width="320"
            />
          ) : (
            <p className="google-missing-note">
              Set <code>REACT_APP_GOOGLE_CLIENT_ID</code> in <code>frontend/.env</code> and restart React.
            </p>
          )}
          {googleLoading && (
            <span className="google-status-text">Creating your Google account...</span>
          )}
        </div>

        <div className="divider">or sign up with email</div>

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label className="form-label">Full Name</label>
            <input
              className="input"
              type="text"
              placeholder="Sarthak Poojary"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
            />
          </div>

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
              placeholder="At least 6 characters"
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
            />
          </div>

          <button
            type="submit"
            className="btn btn-primary btn-full"
            disabled={busy}
          >
            {loading ? "Creating account..." : "Get Started"}
          </button>
        </form>

        <p className="auth-footer">
          Already have an account? <Link to="/login">Sign in</Link>
        </p>
      </div>
    </div>
  );
};

export default Signup;