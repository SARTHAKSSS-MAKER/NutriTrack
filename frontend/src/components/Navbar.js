import React from "react";
import { Link, NavLink } from "react-router-dom";
import Time3DAccent from "./Time3DAccent";

const Navbar = ({ user, onLogout }) => {
  const isAdmin = user?.role === "admin";

  return (
    <>
      <header className="topbar">
        <Link to="/" className="brand">
          <span className="brand-mark">N</span>
          <span>NutriTrack</span>
          <span className="brand-badge">2.0</span>
        </Link>

        {user && (
          <nav className="nav-links">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              Dashboard
            </NavLink>
            <NavLink
              to="/upload"
              className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
            >
              AI Scanner
            </NavLink>
            {isAdmin && (
              <NavLink
                to="/admin"
                className={({ isActive }) => `nav-link ${isActive ? "active" : ""}`}
              >
                🛡️ Admin
              </NavLink>
            )}
          </nav>
        )}

        <div className="nav-right">
          <div className="desktop-only">
            <Time3DAccent />
          </div>

          {user ? (
            <>
              <span
                className="user-pill"
                style={{ display: "inline-flex", alignItems: "center", gap: "7px" }}
              >
                {user.avatar && (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    referrerPolicy="no-referrer"
                    style={{
                      width: "20px",
                      height: "20px",
                      borderRadius: "50%",
                      objectFit: "cover",
                    }}
                  />
                )}
                Hi, {user.name?.split(" ")[0]}
              </span>
              <button
                type="button"
                className="btn btn-ghost desktop-only"
                style={{ minHeight: "36px", padding: "7px 13px", fontSize: "0.82rem" }}
                onClick={onLogout}
              >
                Logout
              </button>
            </>
          ) : (
            <Link
              to="/login"
              className="btn btn-primary"
              style={{ minHeight: "36px", padding: "7px 14px", fontSize: "0.82rem" }}
            >
              Sign In
            </Link>
          )}
        </div>
      </header>

      {user && (
        <nav className="mobile-nav">
          <NavLink
            to="/"
            end
            className={({ isActive }) =>
              `mobile-nav-item ${isActive ? "active" : ""}`
            }
          >
            <span style={{ fontSize: "1.15rem" }}>📊</span>
            <span>Dashboard</span>
          </NavLink>
          <NavLink
            to="/upload"
            className={({ isActive }) =>
              `mobile-nav-item ${isActive ? "active" : ""}`
            }
          >
            <span style={{ fontSize: "1.15rem" }}>📸</span>
            <span>Scan</span>
          </NavLink>
          {isAdmin && (
            <NavLink
              to="/admin"
              className={({ isActive }) =>
                `mobile-nav-item ${isActive ? "active" : ""}`
              }
            >
              <span style={{ fontSize: "1.15rem" }}>🛡️</span>
              <span>Admin</span>
            </NavLink>
          )}
          <button type="button" className="mobile-nav-item" onClick={onLogout}>
            <span style={{ fontSize: "1.15rem" }}>🚪</span>
            <span>Logout</span>
          </button>
        </nav>
      )}
    </>
  );
};

export default Navbar;