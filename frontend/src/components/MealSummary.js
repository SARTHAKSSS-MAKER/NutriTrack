import React, { useEffect, useState } from "react";

const MealSummary = () => {
  const [meals, setMeals] = useState([]);

  useEffect(() => {
    fetchMeals();
  }, []);

  const fetchMeals = async () => {
    try {
      const res = await fetch("http://localhost:5000/meals/test-user");
      const data = await res.json();
      setMeals(data.meals || []);
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="home-page">
      <h2 className="main-title">Meal Summary</h2>
      {meals.length === 0 && <p>No meal today 🍽️</p>}
      {meals.map((meal, idx) => (
        <div key={idx} style={{ margin: "10px 0", border: "1px solid #ccc", padding: "10px", borderRadius: "8px" }}>
          <p><strong>Food:</strong> {meal.food}</p>
          <p><strong>Quantity:</strong> {meal.quantity} g</p>
          <p><strong>Calories:</strong> {meal.nutrition.calories} kcal</p>
          <p><strong>Protein:</strong> {meal.nutrition.protein_g} g</p>
          <p><strong>Carbs:</strong> {meal.nutrition.carbs_g} g</p>
          <p><strong>Fat:</strong> {meal.nutrition.fat_g} g</p>
        </div>
      ))}
    </div>
  );
};

export default MealSummary;