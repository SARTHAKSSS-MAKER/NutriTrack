# NutriTrack — AI Meal & Nutrition Tracker

A full-stack **MERN** web application that analyzes meal photos and tracks daily nutrition using a **hybrid Google Gemini Vision AI** engine for multi-item food recognition, calorie/macro estimation, and secure user authentication.

---

## Key Features
- **Hybrid Gemini Vision AI Engine:** Uses `@google/genai` to analyze uploaded meal images, identify multiple food items on a plate, and estimate nutritional breakdowns.
- **Image Upload Pipeline:** Handles meal photo uploads cleanly on the backend using **Multer**.
- **Authentication & User Profiles:** Supports both **Google OAuth 2.0** (`@react-oauth/google` + `google-auth-library`) and JWT/bcrypt email authentication.
- **Persistent Nutrition Logs:** Stores user profiles, meal history, and macro logs in **MongoDB** via **Mongoose**.
- **Interactive React Dashboard:** Built with **React 19**, **React Router**, and **Axios** for logging meals and tracking daily intake.

---

## Tech Stack
- **Frontend:** React 19, React Router, Axios, `@react-oauth/google`
- **Backend:** Node.js, Express 5, Multer, JWT, bcrypt, `google-auth-library`
- **AI Engine:** Google GenAI (`@google/genai` — Gemini Vision)
- **Database:** MongoDB, Mongoose

---

## Project Structure
```text
NutriTrack/
├── backend/       # Express REST API, auth controllers, Multer uploads & Gemini Vision service
├── frontend/      # React 19 client application
└── ml-model/      # Supporting nutrition/ML experimentation & assets
```

---

## Local Setup

### 1. Clone the repository
```bash
git clone [https://github.com/SARTHAKSSS-MAKER/NutriTrack.git](https://github.com/SARTHAKSSS-MAKER/NutriTrack.git)
cd NutriTrack
```

### 2. Start the Backend (Express + MongoDB)
```bash
cd backend
npm install
npm run dev
```
Create a `.env` file inside `backend/` with your `MONGO_URI`, `JWT_SECRET`, `GOOGLE_CLIENT_ID`, and `GEMINI_API_KEY`.

### 3. Start the Frontend (React)
```bash
cd frontend
npm install
npm start
```
