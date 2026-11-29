import { BrowserRouter as Router, Routes, Route } from "react-router-dom";
import Home from "./components/Home";
import Signup from "./components/Signup";
import Login from "./components/Login";
import UploadFood from "./components/UploadFood";
import MealSummary from "./components/MealSummary";
import "./App.css";

function App() {
  return (
    <Router>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/login" element={<Login />} />
        <Route path="/upload" element={<UploadFood />} />
        <Route path="/meals" element={<MealSummary />} />
      </Routes>
    </Router>
  );
}

export default App;