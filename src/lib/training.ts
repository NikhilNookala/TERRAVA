import type { TrainingPlan, TrainingWeek, TrainingDay } from "@/types";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function generateWeek(
  week: number,
  level: "beginner" | "intermediate" | "advanced"
): TrainingWeek {
  const multiplier = level === "beginner" ? 1 : level === "intermediate" ? 1.5 : 2;
  const baseDistance = 3 + week * 0.5;

  const days: TrainingDay[] = DAYS.map((day) => {
    switch (day) {
      case "Monday":
        return {
          day,
          type: "easy",
          description: `Easy recovery run at conversational pace`,
          distance_km: Math.round(baseDistance * multiplier * 0.7 * 10) / 10,
        };
      case "Tuesday":
        return {
          day,
          type: "rest",
          description: "Rest day - stretch and foam roll",
          distance_km: 0,
        };
      case "Wednesday":
        return {
          day,
          type: "tempo",
          description: `Tempo run: warm up 10min, ${Math.ceil(15 + week * 2)}min at tempo, cool down`,
          distance_km: Math.round(baseDistance * multiplier * 10) / 10,
        };
      case "Thursday":
        return {
          day,
          type: "easy",
          description: "Easy run with strides",
          distance_km: Math.round(baseDistance * multiplier * 0.6 * 10) / 10,
        };
      case "Friday":
        return {
          day,
          type: "rest",
          description: "Active recovery - walk or yoga",
          distance_km: 0,
        };
      case "Saturday":
        return {
          day,
          type: "interval",
          description: `Intervals: ${4 + week}x400m at 5K pace with 90s recovery`,
          distance_km: Math.round(baseDistance * multiplier * 0.8 * 10) / 10,
        };
      case "Sunday":
        return {
          day,
          type: "long",
          description: "Long run at easy pace",
          distance_km: Math.round(baseDistance * multiplier * 1.4 * 10) / 10,
        };
      default:
        return { day, type: "rest", description: "Rest", distance_km: 0 };
    }
  });

  return { week, days };
}

export function generateTrainingPlan(
  level: "beginner" | "intermediate" | "advanced"
): TrainingPlan {
  const weeks: TrainingWeek[] = [];
  for (let w = 1; w <= 4; w++) {
    weeks.push(generateWeek(w, level));
  }
  return { level, weeks };
}
