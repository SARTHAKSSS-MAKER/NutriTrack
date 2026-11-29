import React, { useState, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import "./App.css";
import { api, getToken, getStoredUser, saveSession, clearSession } from "./api";
import Navbar from "./components/Navbar";
import Login from "./components/Login";
import Signup from "./components/Signup";
import MealSummary from "./components/MealSummary";
import UploadFood from "./components/UploadFood";

function App() {
  const [user, setUser] = useState(() => (getToken() ? getStoredUser() : null));

  useEffect(() => {
    if (!getToken()) return;
    api
      .getMe()
      .then((data) => {
        if (data.user) {
          setUser(data.user);
          saveSession({ user: data.user });
        }
      })
      .catch(() => {
        clearSession();
        setUser(null);
      });
  }, []);

  const handleAuthSuccess = (data) => {
    saveSession(data);
    setUser(data.user);
  };

  const handleUserUpdate = (updatedUser) => {
    saveSession({ user: updatedUser });
    setUser(updatedUser);
  };

  const handleLogout = () => {
    clearSession();
    setUser(null);
  };

  return (
    <BrowserRouter>
      <div className="app-shell">
        <Navbar user={user} onLogout={handleLogout} />
        <main className="main-container">
          <Routes>
            <Route
              path="/login"
              element={
                user ? (
                  <Navigate to="/" replace />
                ) : (
                  <Login onAuthSuccess={handleAuthSuccess} />
                )
              }
            />
            <Route
              path="/signup"
              element={
                user ? (
                  <Navigate to="/" replace />
                ) : (
                  <Signup onAuthSuccess={handleAuthSuccess} />
                )
              }
            />
            <Route
              path="/"
              element={
                user ? (
                  <MealSummary user={user} onUserUpdate={handleUserUpdate} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/summary"
              element={
                user ? (
                  <MealSummary user={user} onUserUpdate={handleUserUpdate} />
                ) : (
                  <Navigate to="/login" replace />
                )
              }
            />
            <Route
              path="/upload"
              element={
                user ? <UploadFood /> : <Navigate to="/login" replace />
              }
            />
            <Route path="*" element={<Navigate to={user ? "/" : "/login"} replace />} />
          </Routes>
        </main>
      </div>
    </BrowserRouter>
  );
}

export default App;