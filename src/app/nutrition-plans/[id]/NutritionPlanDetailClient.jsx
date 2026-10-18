"use client";

import Link from "next/link";
import { VisibilityBadge } from "@/components/plans/PlanVisibility";
import { useEffect, useState } from "react";
import { ArrowRight, Pencil, Plus, Printer, Share2, Save, Trash2, X } from "lucide-react";
import { mealLabel } from "@/lib/nutrition/nutritionPlan";
import { calculateDayTotals, validUnitsForFood } from "@/lib/nutrition/calculator";
import MemberFitPanel from "@/components/nutrition/MemberFitPanel";

function formatNum(n) {
  if (n == null || Number.isNaN(n)) return "—";
  return new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 }).format(n);
}

const inputClass = "ui-field h-11 w-full px-3 text-sm";
const SERVING_UNITS = [
  { value: "GRAM", label: "گرم" },
  { value: "ML", label: "میلی‌لیتر" },
  { value: "PIECE", label: "عدد" },
  { value: "TABLESPOON", label: "قاشق غذاخوری" },
  { value: "TEASPOON", label: "قاشق چای‌خوری" },
  { value: "GLASS", label: "لیوان" },
  { value: "CUP", label: "فنجان" },
  { value: "SLICE", label: "برش" },
  { value: "PALM", label: "کف دست" },
];

function getUnitLabel(unit) {
  return SERVING_UNITS.find((item) => item.value === unit)?.label || unit || "";
}

function getFoodDefaultUnit(food) {
  return food?.servingUnit || "GRAM";
}

/* هماهنگ با /api/nutrition-foods */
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

function normalizeDigits(value) {
  return String(value ?? "")
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/٫/g, ".")
    .trim();
}

function emptyCustomFood() {
  return {
    name: "", category: "OTHER", baseUnit: "GRAM", servingUnit: "GRAM",
    servingBaseAmount: "1", calories: "", protein: "", carbs: "", fat: "", fiber: "",
  };
}
const emptyModal = {
  isOpen: false,
  mode: "create",
  mealId: null,
  itemId: null,
  foodId: "",
  quantity: "",
  unit: "",
  note: "",
  submitting: false,
  error: "",
};

export default function NutritionPlanDetailClient({ planId, initialMemberId = null }) {
  const [plan, setPlan] = useState(null);
  const [foods, setFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [savingNote, setSavingNote] = useState(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [modal, setModal] = useState(emptyModal);
  const [showAddCustomFood, setShowAddCustomFood] = useState(false);
  const [customFood, setCustomFood] = useState(emptyCustomFood());
  const [creatingFood, setCreatingFood] = useState(false);

  function setCustomFoodField(field, value) {
    setCustomFood((prev) => ({ ...prev, [field]: value }));
  }

  async function loadData() {
    setLoading(true);
    setError("");
    try {
      const [planRes, foodsRes] = await Promise.all([
        fetch(`/api/nutrition-plans/${planId}`, { cache: "no-store" }),
        fetch("/api/nutrition-foods", { cache: "no-store" }),
      ]);

      const planData = await planRes.json();
      const foodsData = await foodsRes.json();

      if (!planRes.ok) throw new Error(planData?.error || "دریافت برنامه انجام نشد.");
      if (!foodsRes.ok) throw new Error(foodsData?.error || "دریافت مواد غذایی انجام نشد.");

      setPlan(planData);
      setFoods(Array.isArray(foodsData) ? foodsData : []);
    } catch (err) {
      setError(err?.message || "خطا در دریافت اطلاعات برنامه.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (planId) loadData();
    // planId تنها ورودی واقعی این بارگذاری است.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId]);

  function openAdd(mealId) {
  setError("");
  setShowAddCustomFood(false);
  setCustomFood(emptyCustomFood());

  setModal({
    ...emptyModal,
    isOpen: true,
    mode: "create",
    mealId,
    unit: "GRAM",
  });
}

  function openEdit(mealId, item) {
  setError("");
  setShowAddCustomFood(false);
  setCustomFood(emptyCustomFood());

  const food = item.food || foods.find(
    (currentFood) =>
      Number(currentFood.id) === Number(item.foodId)
  );

  setModal({
    ...emptyModal,
    isOpen: true,
    mode: "edit",
    mealId,
    itemId: item.id,
    foodId: String(item.foodId || item.food?.id || ""),
    quantity: item.quantity || "",
    unit: item.unit || getFoodDefaultUnit(food),
    note: item.note || "",
  });
}

  function closeModal() {
    if (!modal.submitting) {
      setModal(emptyModal);
      setShowAddCustomFood(false);
      setCustomFood(emptyCustomFood());
    }
  }

  async function handleCreateCustomFood() {
    const trimmed = customFood.name.trim();
    if (!trimmed) {
      setModal((prev) => ({ ...prev, error: "لطفاً نام ماده غذایی را وارد کنید." }));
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
      if (!res.ok) throw new Error(data?.error || "خطا در افزودن ماده غذایی");

      setFoods((prev) => {
        const exists = prev.some((f) => f.id === data.id);
        return exists ? prev : [...prev, data].sort((a, b) => a.name.localeCompare(b.name, "fa"));
      });
      setModal((prev) => ({
  ...prev,
  foodId: String(data.id),
  unit: getFoodDefaultUnit(data),
  error: data.message || "",
}));
      setCustomFood(emptyCustomFood());
      setShowAddCustomFood(false);
    } catch (err) {
      setModal((prev) => ({ ...prev, error: err?.message || "خطا در ثبت ماده غذایی" }));
    } finally {
      setCreatingFood(false);
    }
  }

  async function submitItem(event) {
  event.preventDefault();

  const foodId = Number(modal.foodId);
  const quantity = modal.quantity.trim();
  const unit = modal.unit.trim();
  const note = modal.note.trim();

  if (!Number.isInteger(foodId) || foodId <= 0) {
    setModal((prev) => ({
      ...prev,
      error: "ماده غذایی را انتخاب کنید.",
    }));
    return;
  }

  if (!quantity) {
    setModal((prev) => ({
      ...prev,
      error: "مقدار ماده غذایی را وارد کنید.",
    }));
    return;
  }

  const normalizedQuantity = quantity
    .replace(/۰/g, "0")
    .replace(/۱/g, "1")
    .replace(/۲/g, "2")
    .replace(/۳/g, "3")
    .replace(/۴/g, "4")
    .replace(/۵/g, "5")
    .replace(/۶/g, "6")
    .replace(/۷/g, "7")
    .replace(/۸/g, "8")
    .replace(/۹/g, "9")
    .replace(/٫/g, ".")
    .trim();

  const numericQuantity = Number(normalizedQuantity);

  if (!Number.isFinite(numericQuantity) || numericQuantity <= 0) {
    setModal((prev) => ({
      ...prev,
      error: "مقدار باید یک عدد معتبر بیشتر از صفر باشد.",
    }));
    return;
  }

  if (numericQuantity > 100000) {
    setModal((prev) => ({
      ...prev,
      error: "مقدار واردشده بیش از حد بزرگ است.",
    }));
    return;
  }

  const submitFood = foods.find((f) => Number(f.id) === foodId);
  const allowedUnits = validUnitsForFood(submitFood);

  if (!unit || !allowedUnits.includes(unit)) {
    setModal((prev) => ({
      ...prev,
      error: allowedUnits.length
        ? `برای این ماده فقط این واحدها مجاز است: ${allowedUnits.map(getUnitLabel).join(" یا ")}.`
        : "واحد ماده غذایی را انتخاب کنید.",
    }));
    return;
  }

  setModal((prev) => ({
    ...prev,
    submitting: true,
    error: "",
  }));

  try {
    const isCreate = modal.mode === "create";

    const url = isCreate
      ? `/api/nutrition-plans/meals/${modal.mealId}/items`
      : `/api/nutrition-plans/meals/${modal.mealId}/items/${modal.itemId}`;

    const res = await fetch(url, {
      method: isCreate ? "POST" : "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        foodId,
        quantity: normalizedQuantity,
        unit,
        note: note || null,
      }),
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(
        data?.error || "ذخیره ماده غذایی انجام نشد."
      );
    }

    setPlan((prev) => ({
      ...prev,
      days: prev.days.map((day) => ({
        ...day,
        meals: day.meals.map((meal) => {
          if (Number(meal.id) !== Number(modal.mealId)) {
            return meal;
          }

          if (isCreate) {
            return {
              ...meal,
              items: [
                ...(meal.items || []),
                data,
              ],
            };
          }

          return {
            ...meal,
            items: (meal.items || []).map((item) =>
              Number(item.id) === Number(modal.itemId)
                ? data
                : item
            ),
          };
        }),
      })),
    }));

    setMessage(
      isCreate
        ? "ماده غذایی اضافه شد."
        : "ماده غذایی ویرایش شد."
    );

    setModal(emptyModal);
  } catch (err) {
    setModal((prev) => ({
      ...prev,
      submitting: false,
      error: err?.message || "خطا در ذخیره.",
    }));
  }
}

  async function deleteItem(mealId, itemId) {
    if (!window.confirm("آیا از حذف این ماده غذایی مطمئن هستید؟")) return;
    setError("");
    try {
      const res = await fetch(`/api/nutrition-plans/meals/${mealId}/items/${itemId}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "حذف انجام نشد.");

      setPlan((prev) => ({
        ...prev,
        days: prev.days.map((day) => ({
          ...day,
          meals: day.meals.map((meal) =>
            Number(meal.id) === Number(mealId)
              ? { ...meal, items: (meal.items || []).filter((item) => Number(item.id) !== Number(itemId)) }
              : meal
          ),
        })),
      }));
      setMessage("ماده غذایی حذف شد.");
    } catch (err) {
      setError(err?.message || "خطا در حذف ماده غذایی.");
    }
  }

  async function saveMealNote(mealId, note) {
    const normalized = note.trim();
    const meal = plan?.days.flatMap((day) => day.meals || []).find((item) => Number(item.id) === Number(mealId));
    if ((meal?.note || "") === normalized) return;

    setSavingNote(mealId);
    setError("");
    try {
      const res = await fetch(`/api/nutrition-plans/meals/${mealId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note: normalized || null }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "ذخیره توضیحات وعده انجام نشد.");

      setPlan((prev) => ({
        ...prev,
        days: prev.days.map((day) => ({
          ...day,
          meals: day.meals.map((item) =>
            Number(item.id) === Number(mealId) ? { ...item, ...data } : item
          ),
        })),
      }));
      setMessage("توضیحات وعده ذخیره شد.");
    } catch (err) {
      setError(err?.message || "خطا در ذخیره توضیحات وعده.");
    } finally {
      setSavingNote(null);
    }
  }

  if (loading) return <div dir="rtl" className="p-10 text-center text-sm font-bold">در حال دریافت برنامه غذایی...</div>;
  if (error && !plan) return <div dir="rtl" className="p-10 text-center text-sm font-bold text-danger-600">{error}</div>;
  if (!plan) return null;

  // فقط سازنده‌ی برنامه (یا ادمین) می‌تواند ویرایش کند؛ برنامه‌ی عمومیِ مربی دیگر فقط‌خواندنی است.
  const canEdit = plan.isOwner !== false;

  return (
    <main dir="rtl" className="min-h-screen bg-neutral-50 p-4 md:p-8">
      <div className="mx-auto max-w-6xl space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <Link href="/nutrition-plans" className="inline-flex items-center gap-2 text-xs font-bold text-neutral-500 hover:text-neutral-900">
              <ArrowRight size={16} /> بازگشت به فهرست برنامه‌ها
            </Link>
            <h1 className="mt-3 flex flex-wrap items-center gap-3 text-2xl font-extrabold text-neutral-900">{plan.title} <VisibilityBadge visibility={plan.visibility} /></h1>
            <p className="mt-1 text-sm text-neutral-500">{plan.description || "بدون توضیحات"}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link href={`/nutrition-plans/${plan.id}/print`} target="_blank" className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-[var(--surface)] px-4 text-xs font-extrabold">
              <Printer size={15} /> چاپ برنامه
            </Link>
            <button type="button" onClick={() => { const url = `${window.location.origin}/nutrition-plans/${plan.id}/print`; if (navigator.share) navigator.share({ title: plan.title, text: `برنامه غذایی: ${plan.title}`, url }).catch(() => {}); else navigator.clipboard?.writeText(url).then(() => setMessage("لینک صفحه چاپ کپی شد.")); }} className="ui-btn inline-flex h-10 items-center gap-2 px-4 text-xs">
              <Share2 size={15} /> اشتراک‌گذاری
            </button>
            {canEdit && (
            <Link href={`/nutrition-plans/${plan.id}/edit`} className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-[var(--surface)] px-4 text-xs font-extrabold">
              <Pencil size={15} /> ویرایش مشخصات
            </Link>
            )}
            <Link href={`/nutrition-plans/${plan.id}/assign${initialMemberId ? `?memberId=${initialMemberId}` : ""}`} className="inline-flex h-10 items-center rounded-xl bg-primary-800 hover:bg-primary-900 px-4 text-xs font-extrabold text-white">
              اختصاص به شاگرد
            </Link>
          </div>
        </div>

        {!canEdit && (
          <div className="rounded-2xl border border-info-200 bg-info-50 p-4 text-sm font-bold leading-7 text-info-800">
            این برنامه عمومی است و توسط {plan.coach ? `${plan.coach.firstname} ${plan.coach.lastname}` : "مربی دیگری"} ساخته شده.
            می‌توانید آن را برای شاگردان خودتان استفاده کنید، اما امکان ویرایش یا حذف آن را ندارید.
          </div>
        )}

        {error && <div className="rounded-2xl border border-danger-200 bg-danger-50 p-4 text-sm font-bold text-danger-700">{error}</div>}
        {message && <div className="rounded-2xl border border-success-200 bg-success-50 p-4 text-sm font-bold text-success-700">{message}</div>}

        {/* فقط وقتی از پرونده‌ی یک شاگرد آمده‌ایم؛ خود قالب مستقل از شاگرد است */}
        {initialMemberId ? (
          <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-info-50 px-4 py-2.5 text-[11px] font-bold text-info-800">
              <span>این بخش مقایسه‌ی قالب با نیاز یک شاگرد است (از پرونده‌ی او آمده‌اید) و جزو خود قالب نیست.</span>
              <Link href={`/nutrition-plans/${plan.id}`} className="underline underline-offset-2">
                بستن مقایسه
              </Link>
            </div>
            <MemberFitPanel memberId={initialMemberId} dailyAverage={plan.totals?.dailyAverage} collapsible />
          </div>
        ) : null}

        {plan.totals && (() => {
          const rows = [
            ["کالری", plan.totals.dailyAverage.calories, "kcal", plan.targetCalories],
            ["پروتئین", plan.totals.dailyAverage.protein, "g", plan.targetProtein],
            ["کربوهیدرات", plan.totals.dailyAverage.carbs, "g", plan.targetCarbs],
            ["چربی", plan.totals.dailyAverage.fat, "g", plan.targetFat],
            ["فیبر", plan.totals.dailyAverage.fiber, "g", null],
          ];
          const cal = plan.totals.dailyAverage.calories;
          const tc = plan.targetCalories;
          const drift = tc != null && cal > 0 && Math.abs(cal - tc) > tc * 0.1;
          return (
            <section className="ui-card p-4 md:p-5">
              <h2 className="text-sm font-extrabold text-neutral-900">کالری و ماکروی این قالب (میانگین روزانه)</h2>
              <p className="mb-3 mt-1 text-[11px] leading-5 text-neutral-500">
                این اعداد از روی مواد غذایی قالب حساب می‌شوند. هر قالب فقط همین یک مقدار را دارد؛
                هدف هر شاگرد جدا و موقع اختصاص تعیین می‌شود.
              </p>
              <div className="grid grid-cols-2 gap-3 md:grid-cols-5">
                {rows.map(([label, value, unit]) => (
                  <div key={label} className="rounded-2xl bg-neutral-50 p-3 text-center">
                    <div className="text-lg font-extrabold text-neutral-900">{value > 0 ? formatNum(value) : "—"}</div>
                    <div className="text-[11px] text-neutral-500">{label} ({unit})</div>
                  </div>
                ))}
              </div>
              {drift && (
                <p className="mt-3 rounded-xl bg-warning-50 px-3 py-2 text-[11px] font-bold leading-6 text-warning-800">
                  کالری قالب با عددی که قبلاً برای آن ثبت شده ({formatNum(tc)} kcal) بیش از ۱۰٪ فاصله دارد؛ موقع اختصاص، مقدار پیش‌فرض هدف همان عدد ثبت‌شده است.
                  {canEdit && (
                    <>
                      {" "}
                      <Link href={`/nutrition-plans/${plan.id}/edit`} className="underline underline-offset-2">
                        اصلاح در ویرایش مشخصات
                      </Link>
                    </>
                  )}
                </p>
              )}
            </section>
          );
        })()}

        <section className="space-y-4">
          {plan.days?.map((day) => {
            const dayTotals = calculateDayTotals(day);
            return (
            <div key={day.id} className="ui-card p-4 md:p-5">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-base font-extrabold">روز {day.dayNumber}</h2>
                <span className="rounded-full bg-success-50 px-3 py-1 text-[11px] font-extrabold text-success-700">
                  مجموع روز: {formatNum(dayTotals.calories)} kcal · پ {formatNum(dayTotals.protein)} · ک {formatNum(dayTotals.carbs)} · چ {formatNum(dayTotals.fat)}
                </span>
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                {(day.meals || []).map((meal) => (
                  <div key={meal.id} className="ui-card-muted p-4">
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <h3 className="font-extrabold">{mealLabel(meal.type)}</h3>
                        <span className="text-[11px] text-neutral-400">{meal.items?.length || 0} ماده غذایی</span>
                      </div>
                      {canEdit && (
                      <button type="button" onClick={() => openAdd(meal.id)} className="ui-btn ui-btn-primary inline-flex h-9 items-center gap-1 px-3 text-xs">
                        <Plus size={14} /> افزودن
                      </button>
                      )}
                    </div>

                    <div className="mt-3 space-y-2">
                      {(meal.items || []).map((item) => (
                        <div key={item.id} className="ui-card flex items-center justify-between gap-3 p-3">
                          <div className="min-w-0">
                            <div className="truncate text-sm font-extrabold">
  {item.food?.name || item.name || "ماده غذایی"}
</div>

<div className="mt-1 text-xs font-bold text-success-700">
  {item.quantity} {getUnitLabel(item.unit)}
</div>

{item.note && (
  <div className="mt-1 text-xs text-neutral-500">
    {item.note}
  </div>
)}
                            {item.note && <div className="mt-1 text-xs text-neutral-500">{item.note}</div>}
                          </div>
                          {canEdit && (
                          <div className="flex shrink-0 gap-1">
                            <button type="button" onClick={() => openEdit(meal.id, item)} className="ui-btn inline-flex h-8 items-center gap-1 px-2 text-xs">
                              <Pencil size={12} /> ویرایش
                            </button>
                            <button type="button" onClick={() => deleteItem(meal.id, item.id)} className="ui-btn ui-btn-danger inline-flex h-8 items-center gap-1 px-2 text-xs">
                              <Trash2 size={12} /> حذف
                            </button>
                          </div>
                          )}
                        </div>
                      ))}
                      {!meal.items?.length && <div className="rounded-xl border border-dashed border-neutral-200 p-4 text-center text-xs text-neutral-400">هنوز ماده‌ای ثبت نشده است.</div>}
                    </div>

                    <div className="mt-3">
                      <textarea
                        key={`${meal.id}-${meal.note || ""}`}
                        defaultValue={meal.note || ""}
                        onBlur={(event) => saveMealNote(meal.id, event.target.value)}
                        placeholder="توضیحات این وعده یا نحوه مصرف..."
                        className="ui-field min-h-20 w-full p-3 text-xs"
                      />
                      {savingNote === meal.id && <div className="mt-1 text-[11px] font-bold text-neutral-400">در حال ذخیره...</div>}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          );})}
        </section>

        {plan.shoppingList?.length > 0 && (
          <section className="ui-card p-4 md:p-5">
            <h2 className="mb-3 text-sm font-extrabold text-neutral-900">لیست خرید هفتگی</h2>
            <div className="space-y-4">
              {plan.shoppingList.map((week) => (
                <div key={week.weekNumber}>
                  <h3 className="mb-2 text-xs font-extrabold text-neutral-600">هفته {week.weekNumber}</h3>
                  <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                    {week.items.map((item) => (
                      <div key={item.foodId} className="ui-card-muted flex items-center justify-between px-3 py-2 text-xs">
                        <span className="font-bold">{item.name}</span>
                        <span className="text-neutral-500">
                          {formatNum(item.amount)} {item.baseUnit === "GRAM" ? "گرم" : "میلی‌لیتر"}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>

      {modal.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onMouseDown={closeModal}>
          <div className="w-full max-w-md rounded-2xl bg-[var(--surface)] p-5 shadow-xl" onMouseDown={(event) => event.stopPropagation()}>
            <div className="mb-5 flex items-center justify-between">
              <h2 className="text-lg font-extrabold">{modal.mode === "create" ? "افزودن ماده غذایی" : "ویرایش ماده غذایی"}</h2>
              <button type="button" onClick={closeModal} className="rounded-lg p-2 text-neutral-400 hover:bg-neutral-100"><X size={18} /></button>
            </div>

            {modal.error && <div className="mb-4 rounded-xl bg-danger-50 p-3 text-xs font-bold text-danger-700">{modal.error}</div>}

            <form onSubmit={submitItem} className="space-y-4">
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold">ماده غذایی</span>
                  <button
                    type="button"
                    onClick={() => setShowAddCustomFood((v) => !v)}
                    className="text-xs font-medium text-primary-600 hover:text-primary-700 transition"
                  >
                    {showAddCustomFood ? "✕ انصراف" : "+ افزودن غذای جدید به لیست"}
                  </button>
                </div>

                {!showAddCustomFood ? (
                  <select
  className={inputClass}
  value={modal.foodId}
  onChange={(e) => {
    const foodId = e.target.value;

    const selectedFood = foods.find(
      (food) => String(food.id) === foodId
    );

    setModal((prev) => ({
      ...prev,
      foodId,
      unit: getFoodDefaultUnit(selectedFood),
    }));
  }}
>
                    <option value="">انتخاب ماده غذایی</option>
                    {foods.map((food) => <option key={food.id} value={food.id}>{food.name}{food.isApproved === false ? " (در انتظار تأیید)" : ""}</option>)}
                  </select>
                ) : (
                  <div className="space-y-2 rounded-xl border border-primary-300 bg-primary-50/20 p-3">
                    <input
                      type="text"
                      value={customFood.name}
                      onChange={(e) => setCustomFoodField("name", e.target.value)}
                      placeholder="نام ماده غذایی جدید (مثلاً: پودر جو دوسر)"
                      className="ui-field w-full h-11 px-3 text-sm"
                    />

                    <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
                      <select
                        value={customFood.category}
                        onChange={(e) => setCustomFoodField("category", e.target.value)}
                        className="ui-field px-2 py-2 text-xs"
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
                        className="ui-field px-2 py-2 text-xs"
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
                        className="ui-field px-2 py-2 text-xs"
                      >
                        {SERVING_UNITS.map((u) => (
                          <option key={u.value} value={u.value}>واحد سرو: {u.label}</option>
                        ))}
                      </select>

                      <input
                        type="text"
                        placeholder={`معادل هر سرو (${BASE_UNIT_LABELS[customFood.baseUnit]})`}
                        value={customFood.servingBaseAmount}
                        disabled={customFood.servingUnit === customFood.baseUnit}
                        onChange={(e) => setCustomFoodField("servingBaseAmount", e.target.value)}
                        className="ui-field px-2 py-2 text-xs"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2 md:grid-cols-5">
                      <input type="text" placeholder={`کالری/۱۰۰${BASE_UNIT_LABELS[customFood.baseUnit]}`} value={customFood.calories} onChange={(e) => setCustomFoodField("calories", e.target.value)} className="ui-field px-2 py-2 text-xs" />
                      <input type="text" placeholder="پروتئین (g)" value={customFood.protein} onChange={(e) => setCustomFoodField("protein", e.target.value)} className="ui-field px-2 py-2 text-xs" />
                      <input type="text" placeholder="کربوهیدرات (g)" value={customFood.carbs} onChange={(e) => setCustomFoodField("carbs", e.target.value)} className="ui-field px-2 py-2 text-xs" />
                      <input type="text" placeholder="چربی (g)" value={customFood.fat} onChange={(e) => setCustomFoodField("fat", e.target.value)} className="ui-field px-2 py-2 text-xs" />
                      <input type="text" placeholder="فیبر (g)" value={customFood.fiber} onChange={(e) => setCustomFoodField("fiber", e.target.value)} className="ui-field px-2 py-2 text-xs" />
                    </div>

                    <button
                      type="button"
                      disabled={creatingFood || !customFood.name.trim()}
                      onClick={handleCreateCustomFood}
                      className="ui-btn ui-btn-primary w-full h-11 px-4 text-xs"
                    >
                      {creatingFood ? "در حال ثبت..." : "ذخیره و انتخاب"}
                    </button>
                  </div>
                )}

                {showAddCustomFood && (
                  <p className="text-[11px] text-neutral-400">
                    همین حالا در این برنامه قابل استفاده می‌شود؛ برای نمایش در لیست عمومی همه مربی‌ها، تأیید مدیر لازم است.
                  </p>
                )}
              </div>
              <div className="grid grid-cols-2 gap-3">
  <label className="block space-y-2">
    <span className="text-xs font-extrabold">مقدار</span>

    <input
      className={inputClass}
      value={modal.quantity}
      onChange={(e) =>
        setModal((prev) => ({
          ...prev,
          quantity: e.target.value,
        }))
      }
      inputMode="decimal"
      placeholder="مثلاً ۱۵۰"
    />
  </label>

  <label className="block space-y-2">
    <span className="text-xs font-extrabold">واحد</span>

    <select
      className={inputClass}
      value={modal.unit}
      disabled={!modal.foodId}
      onChange={(e) =>
        setModal((prev) => ({
          ...prev,
          unit: e.target.value,
        }))
      }
    >
      {!modal.foodId && <option value="">اول ماده غذایی را انتخاب کنید</option>}

      {validUnitsForFood(
        foods.find((f) => String(f.id) === String(modal.foodId))
      ).map((u) => (
        <option key={u} value={u}>
          {getUnitLabel(u)}
        </option>
      ))}
    </select>
  </label>


</div>
              <label className="block space-y-2">
                <span className="text-xs font-extrabold">توضیحات (اختیاری)</span>
                <textarea className="ui-field min-h-24 w-full p-3 text-sm" value={modal.note} onChange={(e) => setModal((p) => ({ ...p, note: e.target.value }))} placeholder="مثلاً بدون روغن" />
              </label>
              <div className="flex justify-end gap-2">
                <button type="button" onClick={closeModal} disabled={modal.submitting} className="ui-btn inline-flex h-10 items-center px-4 text-xs">انصراف</button>
                <button type="submit" disabled={modal.submitting} className="ui-btn ui-btn-primary inline-flex h-10 items-center gap-2 px-4 text-xs">
                  <Save size={14} /> {modal.submitting ? "در حال ذخیره..." : "ذخیره"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
