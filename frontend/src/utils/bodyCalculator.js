const ACTIVITY_MULTIPLIERS = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
};

export function feetInchesToCm(feet, inches) {
  const ft = Math.max(0, Number(feet) || 0);
  const inch = Math.max(0, Number(inches) || 0);
  return Math.round((ft * 12 + inch) * 2.54);
}

export function cmToFeetInches(cm) {
  const totalInches = Math.round((Number(cm) || 170) / 2.54);
  return {
    feet: Math.floor(totalInches / 12),
    inches: totalInches % 12,
  };
}

export function calculateBodySuggestions({
  weightKg,
  heightCm,
  age = 22,
  gender = "male",
  activityLevel = "moderate",
  goalType = "cut",
}) {
  const weight = Math.max(30, Math.min(250, Number(weightKg) || 75));
  const height = Math.max(120, Math.min(230, Number(heightCm) || 170));
  const yrs = Math.max(14, Math.min(90, Number(age) || 22));

  // Mifflin-St Jeor BMR
  const sexOffset = gender === "female" ? -161 : 5;
  const bmr = 10 * weight + 6.25 * height - 5 * yrs + sexOffset;
  const tdee = Math.round(bmr * (ACTIVITY_MULTIPLIERS[activityLevel] || 1.55));

  const goalConfig = {
    cut: {
      delta: -450,
      proteinPerKg: 2.0,
      fatRatio: 0.25,
      tip: "Moderate deficit with high protein preserves muscle while dropping fat steadily.",
    },
    recomp: {
      delta: -200,
      proteinPerKg: 2.1,
      fatRatio: 0.25,
      tip: "Slight deficit + high protein lets you trim waist fat while building lean muscle.",
    },
    maintain: {
      delta: 0,
      proteinPerKg: 1.8,
      fatRatio: 0.28,
      tip: "Balanced maintenance fuel to sustain energy, strength, and body weight.",
    },
    bulk: {
      delta: 350,
      proteinPerKg: 1.9,
      fatRatio: 0.25,
      tip: "Controlled surplus fuels progressive overload without excess fat gain.",
    },
  };

  const cfg = goalConfig[goalType] || goalConfig.cut;
  const calories = Math.max(1200, Math.round((tdee + cfg.delta) / 50) * 50);
  const protein_g = Math.min(240, Math.round(weight * cfg.proteinPerKg));
  const fat_g = Math.max(35, Math.round((calories * cfg.fatRatio) / 9));
  const carbs_g = Math.max(
    40,
    Math.round((calories - protein_g * 4 - fat_g * 9) / 4)
  );

  const heightM = height / 100;
  const bmi = Number((weight / (heightM * heightM)).toFixed(1));
  const waterLiters = Number((weight * 0.035).toFixed(1));

  const bmiLabel =
    bmi < 18.5
      ? "Underweight"
      : bmi < 25
      ? "Healthy BMI"
      : bmi < 30
      ? "Overweight"
      : "High BMI";

  return {
    bmi,
    bmiLabel,
    maintenanceCalories: tdee,
    waterLiters,
    tip: cfg.tip,
    suggestedGoals: { calories, protein_g, carbs_g, fat_g },
  };
}