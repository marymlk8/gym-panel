export const NUTRITION_DURATIONS = [
  {
    value: "WEEKLY",
    label: "هفتگی",
    days: 7,
  },
  {
    value: "THIRTY_DAYS",
    label: "۳۰ روزه",
    days: 30,
  },
];

export const NUTRITION_MEALS = [
  "BREAKFAST",
  "SNACK_1",
  "LUNCH",
  "SNACK_2",
  "DINNER",
  "SUPPLEMENTS",
];

export function mealLabel(type) {
  switch (type) {
    case "BREAKFAST":
      return "صبحانه";

    case "SNACK_1":
      return "میان‌وعده اول";

    case "LUNCH":
      return "ناهار";

    case "SNACK_2":
      return "میان‌وعده دوم";

    case "DINNER":
      return "شام";

    case "SUPPLEMENTS":
      return "مکمل‌ها";

    default:
      return type || "وعده";
  }
}

export function durationLabel(duration) {
  switch (duration) {
    case "WEEKLY":
      return "هفتگی";

    case "THIRTY_DAYS":
      return "۳۰ روزه";

    default:
      return duration || "نامشخص";
  }
}
