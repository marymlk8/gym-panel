/**
 * محاسبات تغذیه‌ای: تبدیل واحد، کالری/ماکرو هر آیتم، جمع کل، و لیست خرید هفتگی.
 *
 * هر ماده‌ی غذایی (NutritionFood) دو واحد معتبر دارد:
 *   ۱. baseUnit      — گرم یا میلی‌لیتر (مقادیر تغذیه‌ای per 100 واحد پایه ذخیره شده)
 *   ۲. servingUnit   — واحد سرو پیش‌فرض همان غذا (مثلاً «عدد» برای موز)
 *      با servingBaseAmount که می‌گوید هر servingUnit چند واحد پایه است.
 *
 * برای اینکه محاسبه همیشه دقیق باشد، هر آیتم فقط می‌تواند با یکی از همین
 * دو واحد ثبت شود (نه هر ۷ واحد عمومی).
 */

import { resolveServing } from "./commonServings";

export const UNIT_LABELS = {
  GRAM: "گرم",
  ML: "میلی‌لیتر",
  PIECE: "عدد",
  TABLESPOON: "قاشق غذاخوری",
  TEASPOON: "قاشق چای‌خوری",
  GLASS: "لیوان",
  CUP: "فنجان",
  SLICE: "برش",
  PALM: "کف دست",
};

/**
 * واحدهای معتبر برای یک ماده‌ی غذایی خاص (حداکثر دو مورد: واحد پایه و واحد سرو).
 */
export function validUnitsForFood(food) {
  if (!food) return [];
  const units = [food.baseUnit];
  const { servingUnit } = resolveServing(food);
  if (servingUnit && servingUnit !== food.baseUnit) {
    units.push(servingUnit);
  }
  return units;
}

/**
 * تبدیل مقدار وارد شده (quantity + unit) به واحد پایه‌ی همان غذا (گرم/میلی‌لیتر).
 * اگر واحد با غذا سازگار نباشد null برمی‌گرداند.
 */
export function toBaseAmount(food, quantity, unit) {
  if (!food || quantity == null || !Number.isFinite(Number(quantity))) return null;
  const qty = Number(quantity);

  if (unit === food.baseUnit) return qty;

  const serving = resolveServing(food);
  if (unit === serving.servingUnit) return qty * (serving.servingBaseAmount || 0);

  return null;
}

/**
 * کالری و ماکروهای یک آیتم (بر اساس مقدار و واحد وارد شده).
 */
export function calculateItemNutrition(food, quantity, unit) {
  const baseAmount = toBaseAmount(food, quantity, unit);
  if (baseAmount == null) return null;

  const factor = baseAmount / 100;

  return {
    baseAmount,
    calories: food.calories != null ? round1(food.calories * factor) : null,
    protein: food.protein != null ? round1(food.protein * factor) : null,
    carbs: food.carbs != null ? round1(food.carbs * factor) : null,
    fat: food.fat != null ? round1(food.fat * factor) : null,
    fiber: food.fiber != null ? round1(food.fiber * factor) : null,
  };
}

function round1(n) {
  return Math.round(n * 10) / 10;
}

function emptyTotals() {
  return { calories: 0, protein: 0, carbs: 0, fat: 0, fiber: 0 };
}

function addTotals(a, b) {
  return {
    calories: a.calories + (b?.calories || 0),
    protein: a.protein + (b?.protein || 0),
    carbs: a.carbs + (b?.carbs || 0),
    fat: a.fat + (b?.fat || 0),
    fiber: a.fiber + (b?.fiber || 0),
  };
}

/**
 * جمع کالری/ماکرو یک وعده (meal.items هرکدام باید food همراهشان include شده باشد).
 */
export function calculateMealTotals(meal) {
  return (meal?.items || []).reduce((totals, item) => {
    const nutrition = calculateItemNutrition(item.food, item.quantity, item.unit);
    return addTotals(totals, nutrition);
  }, emptyTotals());
}

/**
 * جمع کالری/ماکرو یک روز (همه‌ی وعده‌های آن روز).
 */
export function calculateDayTotals(day) {
  return (day?.meals || []).reduce(
    (totals, meal) => addTotals(totals, calculateMealTotals(meal)),
    emptyTotals()
  );
}

/**
 * جمع کالری/ماکرو کل برنامه + میانگین روزانه.
 */
export function calculatePlanTotals(plan) {
  const days = plan?.days || [];
  const total = days.reduce((totals, day) => addTotals(totals, calculateDayTotals(day)), emptyTotals());
  const dayCount = days.length || 1;

  return {
    total,
    dailyAverage: {
      calories: round1(total.calories / dayCount),
      protein: round1(total.protein / dayCount),
      carbs: round1(total.carbs / dayCount),
      fat: round1(total.fat / dayCount),
      fiber: round1(total.fiber / dayCount),
    },
  };
}

/**
 * لیست خرید هفتگی: مجموع مقدار هر ماده‌ی غذایی (بر حسب واحد پایه‌ی خودش)
 * در یک چرخه‌ی ۷ روزه.
 *
 * برای برنامه‌ی WEEKLY: تمام روزها (۱ تا ۷) یک چرخه است.
 * برای برنامه‌ی THIRTY_DAYS: روزها به چرخه‌های ۷روزه تقسیم می‌شوند
 * (روز ۱ تا ۷ → هفته ۱، روز ۸ تا ۱۴ → هفته ۲ و...).
 *
 * خروجی: آرایه‌ای از هفته‌ها، هرکدام شامل لیست موادغذایی و مقدار جمع‌شده.
 */
export function calculateShoppingList(plan) {
  const days = [...(plan?.days || [])].sort((a, b) => a.dayNumber - b.dayNumber);
  if (!days.length) return [];

  const weeks = new Map(); // weekIndex -> Map(foodId -> {food, baseAmount})

  for (const day of days) {
    const weekIndex = Math.floor((day.dayNumber - 1) / 7);
    if (!weeks.has(weekIndex)) weeks.set(weekIndex, new Map());
    const weekMap = weeks.get(weekIndex);

    for (const meal of day.meals || []) {
      for (const item of meal.items || []) {
        const baseAmount = toBaseAmount(item.food, item.quantity, item.unit);
        if (baseAmount == null || !item.food) continue;

        const key = item.food.id;
        const existing = weekMap.get(key);

        if (existing) {
          existing.baseAmount += baseAmount;
        } else {
          weekMap.set(key, { food: item.food, baseAmount });
        }
      }
    }
  }

  return Array.from(weeks.entries())
    .sort(([a], [b]) => a - b)
    .map(([weekIndex, weekMap]) => ({
      weekNumber: weekIndex + 1,
      items: Array.from(weekMap.values())
        .map(({ food, baseAmount }) => ({
          foodId: food.id,
          name: food.name,
          baseUnit: food.baseUnit,
          amount: round1(baseAmount),
        }))
        .sort((a, b) => a.name.localeCompare(b.name, "fa")),
    }));
}
