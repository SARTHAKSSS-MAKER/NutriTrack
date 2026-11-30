import React, { useEffect, useState } from "react";

function getTimePhase(hour) {
  if (hour >= 5 && hour < 12) {
    return {
      phase: "Morning",
      badge: "AM Fuel",
      accent: "#5bc0be",
      secondary: "#38bdf8",
      tiltX: 18,
      tiltY: -20,
      speed: "7s",
    };
  }
  if (hour >= 12 && hour < 17) {
    return {
      phase: "Afternoon",
      badge: "Peak Day",
      accent: "#6fffe9",
      secondary: "#3b82f6",
      tiltX: 24,
      tiltY: 16,
      speed: "6s",
    };
  }
  if (hour >= 17 && hour < 21) {
    return {
      phase: "Evening",
      badge: "Wind Down",
      accent: "#38bdf8",
      secondary: "#818cf8",
      tiltX: 14,
      tiltY: 24,
      speed: "8.5s",
    };
  }
  return {
    phase: "Night",
    badge: "Late Log",
    accent: "#5bc0be",
    secondary: "#a78bfa",
    tiltX: 10,
    tiltY: -14,
    speed: "11s",
  };
}

const Time3DAccent = ({ compact = false }) => {
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const info = getTimePhase(now.getHours());
  const timeLabel = now.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });

  return (
    <div
      className={`time-3d-pill ${compact ? "compact" : ""}`}
      style={{
        "--t3d-accent": info.accent,
        "--t3d-secondary": info.secondary,
        "--t3d-tilt-x": `${info.tiltX}deg`,
        "--t3d-tilt-y": `${info.tiltY}deg`,
        "--t3d-speed": info.speed,
      }}
      title={`${info.phase} · ${timeLabel}`}
    >
      <div className="time-3d-stage" aria-hidden="true">
        <div className="time-3d-ring" />
        <div className="time-3d-ring ring-2" />
        <div className="time-3d-core" />
      </div>
      <div className="time-3d-meta">
        <span className="time-3d-phase">{info.phase}</span>
        {!compact && (
          <span className="time-3d-clock">
            {timeLabel} · {info.badge}
          </span>
        )}
      </div>
    </div>
  );
};

export default Time3DAccent;