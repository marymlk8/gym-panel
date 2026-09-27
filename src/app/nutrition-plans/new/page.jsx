"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  ChevronDown,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react";

import { NUTRITION_DURATIONS, mealLabel } from "@/lib/nutrition/nutritionPlan";

const inputClass =
  "h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm font-medium outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100";

const buttonClass =
  "inline-flex h-11 items-center justify-center gap-2 rounded-xl px-4 text-sm font-black transition disabled:cursor-not-allowed disabled:opacity-50";

/* هماهنگ با /api/nutrition-foods و /api/nutrition-plans/meals/[mealId]/items */
const CATEGORIES = [
  "MEAT", "EGGS", "SEAFOOD", "DAIRY", "GRAINS", "LEGUMES", "NUTS_SEEDS",
  "VEGETABLE", "FRUIT", "DRIED_FRUIT", "FAT_OIL", "BEVERAGE", "CONDIMENT",
  "SWEET", "DISH", "SUPPLEMENT", "OTHER",
];

const CATEGORY_LABELS = {
  MEAT: "گوشت و مرغ", EGGS: "تخم‌مرغ", SEAFOOD: "ماهی و غذاهای دریایی",
  DAIRY: "لبنیات", GRAINS: "غلات و نان", LEGUMES: "حبوبات",
  NUTS_SEEDS: "مغزها و دانه‌ها", VEGETABLE: "سبزیجات", FRUIT: "میوه‌ها",
  DRIED_FRUIT: "میوه خشک", FAT_OIL: "روغن و چربی", BEVERAGE: "نوشیدنی",
  CONDIMENT: "چاشنی‌ها", SWEET: "شیرینی و مواد شیرین", DISH: "غذاهای آماده",
  SUPPLEMENT: "مکمل", OTHER: "سایر",
};

const BASE_UNITS = ["GRAM", "ML"];
const BASE_UNIT_LABELS = { GRAM: "گرم", ML: "میلی‌لیتر" };

const SERVING_UNITS = ["GRAM", "ML", "PIECE", "TABLESPOON", "TEASPOON", "GLASS", "CUP"];
const SERVING_UNIT_LABELS = {
  GRAM: "گرم", ML: "میلی‌لیتر", PIECE: "عدد / قطعه", TABLESPOON: "قاشق غذاخوری",
  TEASPOON: "قاشق چای‌خوری", GLASS: "لیوان", CUP: "پیمانه / فنجان",
};

function getFoodDefaultUnit(food) {
  return food?.servingUnit || food?.baseUnit || "GRAM";
}

/* واحدهای مجاز برای یک ماده‌ی غذایی خاص: فقط واحد پایه و واحد سرو همان غذا */
function validUnitsForFood(food) {
  if (!food) return [];
  const units = [food.baseUnit];
  if (food.servingUnit && food.servingUnit !== food.baseUnit) units.push(food.servingUnit);
  return units;
}

/* تبدیل ارقام فارسی/عربی به لاتین برای مقدارِ عددی */
function normalizeDigits(value) {
  return String(value ?? "")
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/٫/g, ".")
    .trim();
}

function emptyForm() {
  return {
    mealId: "",
    foodId: "",
    quantity: "",
    unit: "",
    note: "",
  };
}

function emptyCustomFood() {
  return {
    name: "",
    category: "OTHER",
    baseUnit: "GRAM",
    servingUnit: "GRAM",
    servingBaseAmount: "1",
    calories: "",
    protein: "",
    carbs: "",
    fat: "",
    fiber: "",
  };
}

export default function NewNutritionPlanPage() {
  const router = useRouter();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [coachId, setCoachId] = useState("");
  const [duration, setDuration] = useState("WEEKLY");
  const [targets, setTargets] = useState({ calories: "", protein: "", carbs: "", fat: "", fiber: "" });

  const [coaches, setCoaches] = useState([]);
  const [foods, setFoods] = useState([]);

  const [plan, setPlan] = useState(null);
  const [days, setDays] = useState([]);
  const [selectedDayId, setSelectedDayId] = useState(null);

  const [foodForm, setFoodForm] = useState(emptyForm());

  const [loading, setLoading] = useState(true);
  const [loadingFoods, setLoadingFoods] = useState(false);
  const [loadingCoaches, setLoadingCoaches] = useState(false);

  const [saving, setSaving] = useState(false);
  const [itemSaving, setItemSaving] = useState(false);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [foodError, setFoodError] = useState("");

  const [openDays, setOpenDays] = useState({});
  const [openMeals, setOpenMeals] = useState({});
  const [showAddCustomFood, setShowAddCustomFood] = useState(false);
  const [customFood, setCustomFood] = useState(emptyCustomFood());
  const [creatingFood, setCreatingFood] = useState(false);

  function setCustomFoodField(field, value) {
    setCustomFood((prev) => ({ ...prev, [field]: value }));
  }



  /*
   * توابع توگل ایمن بدون نیاز به event target
   */
  const toggleDay = (dayId) => {
    setOpenDays((prev) => ({
      ...prev,
      [dayId]: !prev[dayId],
    }));
  };

  const toggleMeal = (mealId) => {
    setOpenMeals((prev) => ({
      ...prev,
      [mealId]: !prev[mealId],
    }));
  };

  /*
   * دریافت لیست مربی‌ها
   */
  useEffect(() => {
    let cancelled = false;

    async function loadCoaches() {
      try {
        setLoadingCoaches(true);
        const res = await fetch("/api/coaches", { cache: "no-store" });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data?.error || "دریافت فهرست مربی‌ها انجام نشد.");
        }

        if (!cancelled) {
          const list = Array.isArray(data)
            ? data
            : Array.isArray(data?.coaches)
            ? data.coaches
            : [];
          setCoaches(list);
          if (list.length > 0 && !coachId) {
            setCoachId(String(list[0].id));
          }
        }
      } catch (err) {
        if (!cancelled) {
          setError(err?.message || "خطا در دریافت فهرست مربی‌ها.");
        }
      } finally {
        if (!cancelled) {
          setLoadingCoaches(false);
          setLoading(false);
        }
      }
    }

    loadCoaches();
    return () => {
      cancelled = true;
    };
  }, []);

  /*
   * دریافت مواد غذایی از دیتابیس
   */
  useEffect(() => {
    let cancelled = false;

    async function loadFoods() {
      try {
        setLoadingFoods(true);
        setFoodError("");

        const res = await fetch("/api/nutrition-foods", { cache: "no-store" });
        const data = await res.json();

        if (!res.ok) {
          throw new Error(data?.error || "دریافت فهرست مواد غذایی انجام نشد.");
        }

        if (!cancelled) {
          setFoods(Array.isArray(data) ? data : []);
        }
      } catch (err) {
        if (!cancelled) {
          setFoodError(err?.message || "خطا در دریافت مواد غذایی.");
        }
      } finally {
        if (!cancelled) {
          setLoadingFoods(false);
        }
      }
    }

    loadFoods();
    return () => {
      cancelled = true;
    };
  }, []);

  const selectedDay = useMemo(
    () => days.find((day) => Number(day.id) === Number(selectedDayId)) || null,
    [days, selectedDayId]
  );

  const selectedMeal = useMemo(
    () =>
      selectedDay?.meals?.find(
        (meal) => Number(meal.id) === Number(foodForm.mealId)
      ) || null,
    [selectedDay, foodForm.mealId]
  );

  function setField(field, value) {
    setFoodForm((prev) => ({
      ...prev,
      [field]: value,
    }));
  }
  async function handleCreateCustomFood(e) {
  e?.preventDefault();
  const trimmed = customFood.name.trim();
  if (!trimmed) {
    alert("لطفاً نام ماده غذایی را وارد کنید.");
    return;
  }

  try {
    setCreatingFood(true);
    const res = await fetch("/api/nutrition-foods", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: trimmed,
        category: customFood.category,
        baseUnit: customFood.baseUnit,
        servingUnit: customFood.servingUnit,
        servingBaseAmount: Number(normalizeDigits(customFood.servingBaseAmount)) || 1,
        calories: customFood.calories === "" ? null : Number(normalizeDigits(customFood.calories)),
        protein: customFood.protein === "" ? null : Number(normalizeDigits(customFood.protein)),
        carbs: customFood.carbs === "" ? null : Number(normalizeDigits(customFood.carbs)),
        fat: customFood.fat === "" ? null : Number(normalizeDigits(customFood.fat)),
        fiber: customFood.fiber === "" ? null : Number(normalizeDigits(customFood.fiber)),
      }),
    });

    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || "خطا در افزودن ماده غذایی");
    }

    // اضافه کردن ماده غذایی جدید به لیست محلی (بلافاصله در همین برنامه قابل استفاده است)
    // و انتخاب خودکار آن. اگر تأیید نشده باشد (مربی بوده)، فقط در همین
    // برنامه دیده می‌شود تا وقتی ادمین از تنظیمات تأییدش کند.
    setFoods((prev) => {
      const exists = prev.some((f) => f.id === data.id);
      return exists ? prev : [...prev, data].sort((a, b) => a.name.localeCompare(b.name, 'fa'));
    });
    setField("foodId", String(data.id));
    setField("unit", getFoodDefaultUnit(data));

    if (data.message) {
      setMessage(data.message);
    }
    setCustomFood(emptyCustomFood());
    setShowAddCustomFood(false);
  } catch (err) {
    alert(err.message || "خطا در ثبت ماده غذایی");
  } finally {
    setCreatingFood(false);
  }
}
  function prepareDays(nextDays) {
    const sorted = [...(nextDays || [])].sort(
      (a, b) => a.dayNumber - b.dayNumber
    );

    setDays(sorted);

    if (sorted[0]) {
      setSelectedDayId(sorted[0].id);
      setOpenDays({ [sorted[0].id]: true });

      if (sorted[0].meals?.[0]) {
        setFoodForm((prev) => ({
          ...prev,
          mealId: String(sorted[0].meals[0].id),
        }));
        setOpenMeals({ [sorted[0].meals[0].id]: true });
      }
    }
  }

  /*
   * ساخت برنامه
   */
  async function createPlan(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!title.trim()) {
      setError("عنوان برنامه را وارد کنید.");
      return;
    }

    if (!coachId) {
      setError("مربی برنامه را انتخاب کنید.");
      return;
    }

    setSaving(true);

    try {
      const res = await fetch("/api/nutrition-plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          coachId: Number(coachId),
          duration,
          targetCalories: targets.calories === "" ? null : Number(normalizeDigits(targets.calories)),
          targetProtein: targets.protein === "" ? null : Number(normalizeDigits(targets.protein)),
          targetCarbs: targets.carbs === "" ? null : Number(normalizeDigits(targets.carbs)),
          targetFat: targets.fat === "" ? null : Number(normalizeDigits(targets.fat)),
          targetFiber: targets.fiber === "" ? null : Number(normalizeDigits(targets.fiber)),
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "ساخت برنامه انجام نشد.");
      }

      if (!data?.id) {
        throw new Error("برنامه ساخته شد اما شناسه دریافت نشد.");
      }

      setPlan(data);
      if (Array.isArray(data.days)) {
        prepareDays(data.days);
      }
      setMessage("برنامه با موفقیت ایجاد شد. اکنون اقلام غذایی را مشخص کنید.");
    } catch (err) {
      setError(err?.message || "خطا در ساخت برنامه.");
    } finally {
      setSaving(false);
    }
  }

  function chooseDay(day) {
    if (!day) return;
    setSelectedDayId(day.id);
    setOpenDays((prev) => ({ ...prev, [day.id]: true }));

    const firstMeal = day.meals?.[0];
    setFoodForm((prev) => ({
      ...prev,
      mealId: firstMeal ? String(firstMeal.id) : "",
      foodId: "",
      quantity: "",
      unit: "",
      note: "",
    }));
  }

  /*
   * افزودن ماده غذایی به وعده
   */
  async function addItem(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (!selectedMeal?.id) {
      setError("ابتدا وعده غذایی را انتخاب کنید.");
      return;
    }

    const foodId = Number(foodForm.foodId);
    const note = foodForm.note.trim();
    const normalizedQuantity = normalizeDigits(foodForm.quantity);
    const quantity = Number(normalizedQuantity);
    const selectedFood = foods.find((f) => Number(f.id) === foodId);
    const unit = foodForm.unit || getFoodDefaultUnit(selectedFood);

    if (!Number.isInteger(foodId) || foodId <= 0) {
      setError("ماده غذایی را انتخاب کنید.");
      return;
    }

    if (!normalizedQuantity || !Number.isFinite(quantity) || quantity <= 0) {
      setError("مقدار ماده غذایی باید عددی بزرگ‌تر از صفر باشد.");
      return;
    }

    if (!unit || !validUnitsForFood(selectedFood).includes(unit)) {
      setError("واحد ماده غذایی را انتخاب کنید.");
      return;
    }

    setItemSaving(true);

    try {
      const res = await fetch(
        `/api/nutrition-plans/meals/${selectedMeal.id}/items`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            foodId,
            quantity,
            unit,
            note: note || null,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "افزودن ماده غذایی انجام نشد.");
      }

      setDays((previous) =>
        previous.map((day) => ({
          ...day,
          meals: (day.meals || []).map((meal) =>
            Number(meal.id) === Number(selectedMeal.id)
              ? {
                  ...meal,
                  items: [...(meal.items || []), data],
                }
              : meal
          ),
        }))
      );

      setFoodForm((prev) => ({
        ...emptyForm(),
        mealId: prev.mealId,
      }));

      setMessage("ماده غذایی با موفقیت ثبت شد.");
    } catch (err) {
      setError(err?.message || "خطا در افزودن ماده غذایی.");
    } finally {
      setItemSaving(false);
    }
  }

  /*
   * ویرایش توضیحات وعده
   */
  async function updateMealNote(mealId, note) {
    try {
      const res = await fetch(`/api/nutrition-plans/meals/${mealId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: note.trim() || null }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data?.error || "ذخیره توضیحات انجام نشد.");
      }

      setDays((prev) =>
        prev.map((day) => ({
          ...day,
          meals: (day.meals || []).map((meal) =>
            Number(meal.id) === Number(mealId) ? { ...meal, ...data } : meal
          ),
        }))
      );
    } catch (err) {
      setError(err?.message || "خطا در ثبت توضیحات وعده.");
    }
  }

  /*
   * ویرایش آیتم
   */
  async function editItem(mealId, item) {
    const quantity = window.prompt("مقدار جدید را وارد کنید:", item.quantity || "");
    if (quantity === null) return;

    const note = window.prompt("توضیحات (اختیاری):", item.note || "");
    if (note === null) return;

    if (!quantity.trim()) {
      setError("مقدار الزامی است.");
      return;
    }

    try {
      const res = await fetch(
        `/api/nutrition-plans/meals/${mealId}/items/${item.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            quantity: quantity.trim(),
            note: note.trim() || null,
          }),
        }
      );

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error || "ویرایش انجام نشد.");
        return;
      }

      setDays((prev) =>
        prev.map((day) => ({
          ...day,
          meals: (day.meals || []).map((meal) =>
            Number(meal.id) === Number(mealId)
              ? {
                  ...meal,
                  items: (meal.items || []).map((current) =>
                    Number(current.id) === Number(item.id) ? data : current
                  ),
                }
              : meal
          ),
        }))
      );

      setMessage("ماده غذایی به‌روز شد.");
    } catch (err) {
      setError(err?.message || "خطا در ویرایش.");
    }
  }

  /*
   * حذف آیتم
   */
  async function deleteItem(mealId, itemId) {
    if (!window.confirm("آیا از حذف این ماده مطمئن هستید؟")) {
      return;
    }

    try {
      const res = await fetch(
        `/api/nutrition-plans/meals/${mealId}/items/${itemId}`,
        { method: "DELETE" }
      );

      const data = await res.json();

      if (!res.ok) {
        setError(data?.error || "حذف انجام نشد.");
        return;
      }

      setDays((prev) =>
        prev.map((day) => ({
          ...day,
          meals: (day.meals || []).map((meal) =>
            Number(meal.id) === Number(mealId)
              ? {
                  ...meal,
                  items: (meal.items || []).filter(
                    (item) => Number(item.id) !== Number(itemId)
                  ),
                }
              : meal
          ),
        }))
      );

      setMessage("ماده با موفقیت حذف شد.");
    } catch (err) {
      setError(err?.message || "خطا در حذف ماده غذایی.");
    }
  }

  if (loading) {
    return (
      <div dir="rtl" className="flex min-h-[50vh] items-center justify-center text-sm font-bold text-neutral-500">
        در حال بارگذاری اطلاعات اولیه...
      </div>
    );
  }

  return (
    <main dir="rtl" className="min-h-screen bg-neutral-50 p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <Link
              href="/nutrition-plans"
              className="inline-flex items-center gap-2 text-xs font-bold text-neutral-500 hover:text-neutral-900"
            >
              <ArrowRight size={16} />
              بازگشت به فهرست برنامه‌ها
            </Link>

            <h1 className="mt-3 text-2xl font-black text-neutral-900">
              {plan ? "تکمیل برنامه غذایی" : "طراحی برنامه غذایی جدید"}
            </h1>

            <p className="mt-1 text-xs font-medium text-neutral-500">
              {plan
                ? "روز و وعده مورد نظر را انتخاب و اقلام غذایی را تعریف کنید."
                : "مشخصات کلی را ثبت کنید؛ سپس روزها و وعده‌ها به صورت خودکار ساخته می‌شوند."}
            </p>
          </div>
        </div>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
            {error}
          </div>
        )}

        {message && (
          <div className="flex items-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-bold text-emerald-700">
            <Check size={16} />
            {message}
          </div>
        )}

        {!plan ? (
          <form
            onSubmit={createPlan}
            className="rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm md:p-8"
          >
            <div className="grid gap-5 md:grid-cols-2">
              <label className="space-y-2">
                <span className="text-xs font-black text-neutral-700">عنوان برنامه</span>
                <input
                  className={inputClass}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="مثلاً: برنامه کات تابستانه - سطح پیشرفته"
                />
              </label>

              <label className="space-y-2">
                <span className="text-xs font-black text-neutral-700">مربی مسئول</span>
                <select
                  className={inputClass}
                  value={coachId}
                  onChange={(e) => setCoachId(e.target.value)}
                  disabled={loadingCoaches}
                >
                  <option value="">
                    {loadingCoaches ? "در حال دریافت مربی‌ها..." : "انتخاب مربی"}
                  </option>
                  {coaches.map((coach) => (
                    <option key={coach.id} value={coach.id}>
                      {coach.firstname} {coach.lastname}
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-2 md:col-span-2">
                <span className="text-xs font-black text-neutral-700">توضیحات و توصیه‌ها</span>
                <textarea
                  className="min-h-24 w-full rounded-xl border border-neutral-200 p-3 text-sm outline-none focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="توضیحات یا نکات عمومی برای شاگرد..."
                />
              </label>

              <div className="space-y-2 md:col-span-2">
                <span className="text-xs font-black text-neutral-700">دوره زمانی</span>
                <div className="grid gap-3 sm:grid-cols-2">
                  {NUTRITION_DURATIONS.map((item) => (
                    <button
                      type="button"
                      key={item.value}
                      onClick={() => setDuration(item.value)}
                      className={`rounded-2xl border p-4 text-right transition ${
                        duration === item.value
                          ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                          : "border-neutral-200 bg-white hover:border-neutral-300"
                      }`}
                    >
                      <div className="font-black">{item.label}</div>
                      <div className="mt-1 text-xs opacity-75">{item.days} روزه</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2 md:col-span-2">
                <span className="text-xs font-black text-neutral-700">هدف روزانه (اختیاری)</span>
                <p className="text-[11px] text-neutral-400">
                  اگر پر شود، در صفحه‌ی برنامه و برگه‌ی چاپ با میانگین محاسبه‌شده از روی مواد غذایی مقایسه می‌شود.
                </p>
                <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
                  <input className={inputClass} placeholder="کالری (kcal)" value={targets.calories} onChange={(e) => setTargets((t) => ({ ...t, calories: e.target.value }))} />
                  <input className={inputClass} placeholder="پروتئین (g)" value={targets.protein} onChange={(e) => setTargets((t) => ({ ...t, protein: e.target.value }))} />
                  <input className={inputClass} placeholder="کربوهیدرات (g)" value={targets.carbs} onChange={(e) => setTargets((t) => ({ ...t, carbs: e.target.value }))} />
                  <input className={inputClass} placeholder="چربی (g)" value={targets.fat} onChange={(e) => setTargets((t) => ({ ...t, fat: e.target.value }))} />
                  <input className={inputClass} placeholder="فیبر (g)" value={targets.fiber} onChange={(e) => setTargets((t) => ({ ...t, fiber: e.target.value }))} />
                </div>
              </div>
            </div>

            <button
              type="submit"
              className={`${buttonClass} mt-6 bg-emerald-600 text-white hover:bg-emerald-700`}
              disabled={saving || loadingCoaches}
            >
              <Plus size={17} />
              {saving ? "در حال ایجاد ساختار برنامه..." : "ایجاد و شروع چیدمان برنامه"}
            </button>
          </form>
        ) : (
          <>
            {/* کارت سربرگ برنامه */}
            <section className="rounded-3xl bg-neutral-900 p-6 text-white shadow-sm md:p-8">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="text-xs font-bold text-white/50">برنامه فعال جهت تنظیم</div>
                  <h2 className="mt-1 text-2xl font-black">{plan.title}</h2>
                  <p className="mt-2 text-sm text-neutral-300">
                    {plan.description || "بدون توضیحات تکمیلی"}
                  </p>
                </div>

                <div className="rounded-xl bg-white/10 px-4 py-2 text-xs font-black">
                  {duration === "WEEKLY" ? "۷ روزه" : "۳۰ روزه"}
                </div>
              </div>
            </section>

            {/* فرم افزودن غذا به وعده */}
            <section className="rounded-3xl border border-neutral-200 bg-white p-5 shadow-sm md:p-6">
              <div className="mb-4">
                <h2 className="text-base font-black text-neutral-900">افزودن اقلام غذایی به وعده</h2>
                <p className="mt-1 text-xs text-neutral-500">
                  روز و وعده مورد نظر را انتخاب و ماده غذایی را اضافه کنید.
                </p>
              </div>

              <form
                onSubmit={addItem}
                className="grid gap-3 lg:grid-cols-[1fr_1fr_1.4fr_1fr_auto] lg:items-end"
              >
                <label className="space-y-1.5">
                  <span className="text-xs font-black text-neutral-700">روز</span>
                  <select
                    className={inputClass}
                    value={selectedDayId || ""}
                    onChange={(e) =>
                      chooseDay(days.find((day) => Number(day.id) === Number(e.target.value)))
                    }
                  >
                    {days.map((day) => (
                      <option key={day.id} value={day.id}>
                        روز {day.dayNumber}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="space-y-1.5">
                  <span className="text-xs font-black text-neutral-700">وعده</span>
                  <select
                    className={inputClass}
                    value={foodForm.mealId}
                    onChange={(e) => setField("mealId", e.target.value)}
                  >
                    {selectedDay?.meals?.map((meal) => (
                      <option key={meal.id} value={meal.id}>
                        {mealLabel(meal.type)}
                      </option>
                    ))}
                  </select>
                </label>

                <div className="flex flex-col gap-1.5">
  <div className="flex items-center justify-between gap-2">
    <label className="text-sm font-medium text-slate-700">ماده غذایی</label>
    <div className="flex items-center gap-3">
      <a
        href="/nutrition-foods"
        target="_blank"
        rel="noreferrer"
        className="text-xs text-slate-500 hover:text-primary-700 font-medium transition"
      >
        مدیریت بانک غذا ↗
      </a>
      <button
        type="button"
        onClick={() => setShowAddCustomFood(!showAddCustomFood)}
        className="text-xs text-primary-600 hover:text-primary-700 font-medium transition"
      >
        {showAddCustomFood ? "✕ انصراف" : "+ افزودن غذای جدید به لیست"}
      </button>
    </div>
  </div>

  {!showAddCustomFood ? (
    <select
      value={foodForm.foodId}
      onChange={(e) => {
        const id = e.target.value;
        const food = foods.find((f) => Number(f.id) === Number(id));
        setField("foodId", id);
        setField("unit", getFoodDefaultUnit(food));
      }}
      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500"
    >
      <option value="">انتخاب ماده غذایی...</option>
      {foods.map((food) => (
        <option key={food.id} value={food.id}>
          {food.name}{food.isApproved === false ? " (در انتظار تأیید)" : ""}
        </option>
      ))}
    </select>
  ) : (
    <div className="space-y-2 rounded-xl border border-primary-300 bg-primary-50/20 p-3">
      <input
        type="text"
        placeholder="نام ماده غذایی جدید (مثلاً: پودر جو دوسر)"
        value={customFood.name}
        onChange={(e) => setCustomFoodField("name", e.target.value)}
        className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800 outline-none focus:border-primary-500"
      />

      <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
        <select
          value={customFood.category}
          onChange={(e) => setCustomFoodField("category", e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 outline-none focus:border-primary-500"
        >
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
          ))}
        </select>

        <select
          value={customFood.baseUnit}
          onChange={(e) => {
            const baseUnit = e.target.value;
            setCustomFood((c) => ({ ...c, baseUnit, servingUnit: baseUnit, servingBaseAmount: "1" }));
          }}
          className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 outline-none focus:border-primary-500"
        >
          {BASE_UNITS.map((u) => (
            <option key={u} value={u}>واحد پایه: {BASE_UNIT_LABELS[u]}</option>
          ))}
        </select>

        <select
          value={customFood.servingUnit}
          onChange={(e) => {
            const servingUnit = e.target.value;
            setCustomFood((c) => ({
              ...c,
              servingUnit,
              servingBaseAmount: servingUnit === c.baseUnit ? "1" : c.servingBaseAmount,
            }));
          }}
          className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 outline-none focus:border-primary-500"
        >
          {SERVING_UNITS.map((u) => (
            <option key={u} value={u}>واحد سرو: {SERVING_UNIT_LABELS[u]}</option>
          ))}
        </select>

        <input
          type="text"
          placeholder={`معادل هر واحد سرو (${BASE_UNIT_LABELS[customFood.baseUnit]})`}
          value={customFood.servingBaseAmount}
          disabled={customFood.servingUnit === customFood.baseUnit}
          onChange={(e) => setCustomFoodField("servingBaseAmount", e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 outline-none focus:border-primary-500 disabled:bg-slate-100"
        />
      </div>

      <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
        <input type="text" placeholder={`کالری/۱۰۰${BASE_UNIT_LABELS[customFood.baseUnit]}`} value={customFood.calories} onChange={(e) => setCustomFoodField("calories", e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 outline-none focus:border-primary-500" />
        <input type="text" placeholder="پروتئین (g)" value={customFood.protein} onChange={(e) => setCustomFoodField("protein", e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 outline-none focus:border-primary-500" />
        <input type="text" placeholder="کربوهیدرات (g)" value={customFood.carbs} onChange={(e) => setCustomFoodField("carbs", e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 outline-none focus:border-primary-500" />
        <input type="text" placeholder="چربی (g)" value={customFood.fat} onChange={(e) => setCustomFoodField("fat", e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 outline-none focus:border-primary-500" />
        <input type="text" placeholder="فیبر (g)" value={customFood.fiber} onChange={(e) => setCustomFoodField("fiber", e.target.value)} className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-800 outline-none focus:border-primary-500" />
      </div>

      <button
        type="button"
        disabled={creatingFood || !customFood.name.trim()}
        onClick={handleCreateCustomFood}
        className="w-full rounded-lg bg-primary-600 px-4 py-2 text-xs font-semibold text-white transition hover:bg-primary-700 disabled:opacity-50"
      >
        {creatingFood ? "در حال ثبت..." : "ذخیره و انتخاب"}
      </button>
    </div>
  )}
  {showAddCustomFood && (
    <p className="text-[11px] text-neutral-400">
      همین حالا در این برنامه قابل استفاده می‌شود؛ برای نمایش در لیست عمومی
      همه مربی‌ها، تأیید مدیر لازم است.
    </p>
  )}
</div>

                <label className="space-y-1.5">
                  <span className="text-xs font-black text-neutral-700">مقدار</span>
                  <div className="flex gap-1.5">
                    <input
                      className={inputClass}
                      value={foodForm.quantity}
                      onChange={(e) => setField("quantity", e.target.value)}
                      placeholder="مثلاً: ۱۵۰"
                    />
                    <select
                      className={`${inputClass} max-w-[6.5rem]`}
                      value={foodForm.unit}
                      onChange={(e) => setField("unit", e.target.value)}
                    >
                      {validUnitsForFood(foods.find((f) => Number(f.id) === Number(foodForm.foodId))).map((u) => (
                        <option key={u} value={u}>{SERVING_UNIT_LABELS[u] || u}</option>
                      ))}
                    </select>
                  </div>
                </label>

                <button
                  type="submit"
                  className={`${buttonClass} bg-emerald-600 text-white hover:bg-emerald-700`}
                  disabled={itemSaving || !selectedMeal || !foodForm.foodId}
                >
                  <Plus size={17} />
                  {itemSaving ? "در حال ثبت..." : "افزودن"}
                </button>

                <label className="space-y-1.5 lg:col-span-5">
                  <span className="text-xs font-black text-neutral-700">توضیحات یا نحوه مصرف (اختیاری)</span>
                  <input
                    className={inputClass}
                    value={foodForm.note}
                    onChange={(e) => setField("note", e.target.value)}
                    placeholder="مثلاً: آب‌پز و بدون روغن"
                  />
                </label>
              </form>
            </section>

            {/* لیست ساختار روزها و وعده‌ها بدون خطای null event */}
            <section className="space-y-3">
              {days.map((day) => {
                const isOpen = Boolean(openDays[day.id]);
                return (
                  <div
                    key={day.id}
                    className="overflow-hidden rounded-3xl border border-neutral-200 bg-white shadow-sm"
                  >
                    <button
                      type="button"
                      onClick={() => toggleDay(day.id)}
                      className="flex w-full items-center justify-between px-5 py-4 font-black transition hover:bg-neutral-50"
                    >
                      <span>روز {day.dayNumber}</span>
                      <ChevronDown
                        size={18}
                        className={`transition-transform duration-200 ${
                          isOpen ? "rotate-180" : ""
                        }`}
                      />
                    </button>

                    {isOpen && (
                      <div className="space-y-3 border-t border-neutral-100 p-4">
                        {day.meals?.map((meal) => {
                          const isMealOpen = Boolean(openMeals[meal.id]);
                          return (
                            <div
                              key={meal.id}
                              className="overflow-hidden rounded-2xl border border-neutral-200 bg-neutral-50/50"
                            >
                              <button
                                type="button"
                                onClick={() => toggleMeal(meal.id)}
                                className="flex w-full items-center justify-between px-4 py-3 font-bold transition hover:bg-neutral-100/50"
                              >
                                <div className="flex items-center gap-2">
                                  <span className="font-black text-neutral-900">
                                    {mealLabel(meal.type)}
                                  </span>
                                  <span className="rounded-md bg-neutral-200/60 px-2 py-0.5 text-xs font-bold text-neutral-600">
                                    {meal.items?.length || 0} قلم
                                  </span>
                                </div>
                                <ChevronDown
                                  size={16}
                                  className={`transition-transform duration-200 ${
                                    isMealOpen ? "rotate-180" : ""
                                  }`}
                                />
                              </button>

                              {isMealOpen && (
                                <div className="border-t border-neutral-200 bg-white p-4">
                                  <div className="mb-3">
                                    <input
                                      className="h-10 w-full rounded-xl border border-neutral-200 px-3 text-xs outline-none focus:border-emerald-500"
                                      defaultValue={meal.note || ""}
                                      placeholder="توضیحات این وعده..."
                                      onBlur={(e) => updateMealNote(meal.id, e.target.value)}
                                    />
                                  </div>

                                  {meal.items?.length ? (
                                    <div className="space-y-2">
                                      {meal.items.map((item) => (
                                        <div
                                          key={item.id}
                                          className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-neutral-50 p-3"
                                        >
                                          <div>
                                            <div className="text-sm font-black text-neutral-900">
                                              {item.food?.name || item.name || "ماده غذایی"}
                                            </div>
                                            <div className="mt-1 text-xs font-bold text-emerald-700">
                                              {item.quantity}
                                            </div>
                                            {item.note && (
                                              <div className="mt-1 text-xs text-neutral-500">
                                                {item.note}
                                              </div>
                                            )}
                                          </div>

                                          <div className="flex gap-2">
                                            <button
                                              type="button"
                                              onClick={() => editItem(meal.id, item)}
                                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-bold text-neutral-700 hover:bg-neutral-100"
                                            >
                                              <Pencil size={13} />
                                              ویرایش
                                            </button>

                                            <button
                                              type="button"
                                              onClick={() => deleteItem(meal.id, item.id)}
                                              className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-white px-2.5 text-xs font-bold text-red-600 hover:bg-red-50"
                                            >
                                              <Trash2 size={13} />
                                              حذف
                                            </button>
                                          </div>
                                        </div>
                                      ))}
                                    </div>
                                  ) : (
                                    <div className="rounded-xl border border-dashed border-neutral-200 p-4 text-center text-xs text-neutral-400">
                                      هنوز ماده‌ای برای این وعده ثبت نشده است.
                                    </div>
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </section>

            <div className="flex flex-wrap gap-3 pt-2">
              <Link
                href={`/nutrition-plans/${plan.id}`}
                className={`${buttonClass} bg-neutral-900 text-white hover:bg-neutral-800`}
              >
                مشاهده نهایی برنامه
              </Link>

              <Link
                href="/nutrition-plans"
                className={`${buttonClass} border border-neutral-200 bg-white text-neutral-800 hover:bg-neutral-50`}
              >
                بازگشت به لیست
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
