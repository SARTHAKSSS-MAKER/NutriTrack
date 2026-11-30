import React, { useEffect, useRef, useState } from "react";

const CameraModal = ({ onCapture, onClose, onFallback }) => {
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [ready, setReady] = useState(false);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
  };

  useEffect(() => {
    let cancelled = false;

    async function startCamera() {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        onFallback();
        return;
      }
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: "environment" },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: false,
        });

        if (cancelled) {
          stream.getTracks().forEach((t) => t.stop());
          return;
        }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
          setReady(true);
        }
      } catch {
        onFallback();
      }
    }

    startCamera();
    return () => {
      cancelled = true;
      stopCamera();
    };
  }, [onFallback]);

  const handleSnap = () => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return;

    const scale = Math.min(1, 768 / video.videoWidth);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d").drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob(
      (blob) => {
        stopCamera();
        if (blob) {
          const file = new File([blob], "meal-camera.jpg", { type: "image/jpeg" });
          onCapture(file);
        } else {
          onClose();
        }
      },
      "image/jpeg",
      0.75
    );
  };

  return (
    <div className="modal-backdrop" onClick={() => { stopCamera(); onClose(); }}>
      <div className="glass-card modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 700 }}>Snap Your Meal</h3>
          <button
            type="button"
            className="btn-danger-sm"
            onClick={() => { stopCamera(); onClose(); }}
          >
            Close
          </button>
        </div>

        <div className="preview-frame" style={{ marginBottom: "14px" }}>
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            style={{ width: "100%", maxHeight: "340px", objectFit: "cover", display: "block" }}
          />
        </div>

        <button
          type="button"
          className="btn btn-primary btn-full"
          disabled={!ready}
          onClick={handleSnap}
        >
          {ready ? "📸 Capture Photo" : "Opening Camera..."}
        </button>
      </div>
    </div>
  );
};

export default CameraModal;