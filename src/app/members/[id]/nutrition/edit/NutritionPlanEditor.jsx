"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState } from "react";
import { Copy, Plus, Printer, RotateCcw, Save, Trash2 } from "lucide-react";
import { Alert, Button } from "@/components/ui";
import { NUTRITION_MEALS, mealLabel } from "@/lib/nutrition/nutritionPlan";
import {
  UNIT_LABELS,
  calculateDayTotals,
  calculateItemNutrition,
  calculateMealTotals,
  calculatePlanTotals,
  validUnitsForFood,
} from "@/lib/nutrition/calculator";
import { formatPersianDate } from "@/lib/formatters";

/* ============================================================
   ابزارهای کوچک
============================================================ */

const MAX_DAYS = 31;
const DEFAULT_MEALS = ["BREAKFAST", "LUNCH", "DINNER"];

const inputClass =
  "h-10 w-full rounded-xl border border-border bg-surface px-3 text-sm font-medium text-foreground outline-none transition focus:border-primary-500 disabled:opacity-60";

function normalizeDigits(value) {
  return String(value ?? "")
    .replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d))
    .replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d))
    .replace(/٫/g, ".")
    .trim();
}

function fa(n, digits = 0) {
  if (n == null || Number.isNaN(Number(n))) return "—";
  return new Intl.NumberFormat("fa-IR", { maximumFractionDigits: digits }).format(n);
}

function toField(value) {
  return value == null ? "" : String(value);
}

/** عدد از فیلد متنی؛ خالی = null، نامعتبر = NaN */
function fieldNumber(value) {
  const s = normalizeDigits(value);
  return s === "" ? null : Number(s);
}

/* ============================================================
   ردیف افزودن ماده‌ی غذایی به یک وعده
============================================================ */

function AddItemRow({ foods, onAdd }) {
  const [name, setName] = useState("");
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  const [error, setError] = useState("");

  const food = useMemo(
    () => foods.find((f) => f.name === name.trim()) || null,
    [foods, name]
  );
  const units = validUnitsForFood(food);
  const qty = Number(normalizeDigits(quantity));
  const preview =
    food && Number.isFinite(qty) && qty > 0
      ? calculateItemNutrition(food, qty, unit || food.baseUnit)
      : null;

  function handleName(value) {
    setName(value);
    setError("");
    const match = foods.find((f) => f.name === value.trim());
    if (match) {
      // واحد پیش‌فرض: واحد سرو همان غذا (مثلاً «عدد» برای موز)
      setUnit(validUnitsForFood(match).includes(match.servingUnit) ? match.servingUnit : match.baseUnit);
    } else {
      setUnit("");
    }
  }

  function submit() {
    if (!food) return setError("ماده‌ی غذایی را از فهرست پیشنهادی انتخاب کنید.");
    if (!Number.isFinite(qty) || qty <= 0) return setError("مقدار را درست وارد کنید.");
    onAdd({ food, quantity: String(qty), unit: unit || food.baseUnit });
    setName("");
    setQuantity("");
    setUnit("");
    setError("");
  }

  return (
    <div className="rounded-xl border border-dashed border-border bg-surface-muted/40 p-3">
      <div className="grid gap-2 md:grid-cols-[minmax(0,1.6fr)_96px_132px_auto] md:items-center">
        <input
          list="member-nutrition-foods"
          className={inputClass}
          placeholder="جستجو و انتخاب ماده غذایی..."
          value={name}
          onChange={(e) => handleName(e.target.value)}
        />
        <input
          inputMode="decimal"
          className={inputClass}
          placeholder="مقدار"
          value={quantity}
          onChange={(e) => setQuantity(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              submit();
            }
          }}
        />
        <select
          className={inputClass}
          value={unit}
          onChange={(e) => setUnit(e.target.value)}
          disabled={!food}
        >
          {!food && <option value="">واحد</option>}
          {units.map((u) => (
            <option key={u} value={u}>
              {UNIT_LABELS[u] || u}
            </option>
          ))}
        </select>
        <Button size="sm" variant="soft" icon={<Plus size={15} />} onClick={submit}>
          افزودن
        </Button>
      </div>
      {preview?.calories != null && (
        <p className="mt-2 text-[11px] font-medium text-text-muted">
          این مقدار حدود {fa(preview.calories)} کیلوکالری است.
        </p>
      )}
      {error && <p className="mt-2 text-[11px] font-bold text-danger-700">{error}</p>}
    </div>
  );
}

/* ============================================================
   ویرایشگر
============================================================ */

export default function NutritionPlanEditor({ planId, memberId }) {
  const keyRef = useRef(0);
  const uid = () => `k${++keyRef.current}`;

  const [plan, setPlan] = useState(null);
  const [form, setForm] = useState(null);
  const [days, setDays] = useState([]);
  const [foods, setFoods] = useState([]);
  const [activeIndex, setActiveIndex] = useState(0);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState("");
  const [foodError, setFoodError] = useState("");
  const [message, setMessage] = useState("");

  const backHref = `/members/${memberId}/nutrition`;

  /* ---------- تبدیل پاسخ سرور به state ویرایشگر ---------- */

  function applyServerPlan(data) {
    setPlan(data);
    setForm({
      title: data.title || "",
      description: data.description || "",
      isActive: Boolean(data.isActive),
      targetCalories: toField(data.targetCalories),
      targetProtein: toField(data.targetProtein),
      targetCarbs: toField(data.targetCarbs),
      targetFat: toField(data.targetFat),
    });
    setDays(
      (data.days || []).map((day) => ({
        key: uid(),
        dayNumber: day.dayNumber,
        meals: (day.meals || []).map((meal) => ({
          key: uid(),
          type: meal.type,
          note: meal.note || "",
          items: (meal.items || []).map((item) => ({
            key: uid(),
            foodId: item.foodId,
            food: item.food,
            quantity: toField(item.quantity),
            unit: item.unit,
            note: item.note || "",
          })),
        })),
      }))
    );
    setActiveIndex((current) => Math.min(current, Math.max((data.days || []).length - 1, 0)));
    setDirty(false);
  }

  /* ---------- بارگذاری ---------- */

  useEffect(() => {
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/api/nutrition-plans/member/${planId}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "دریافت برنامه انجام نشد.");
        if (!cancelled) applyServerPlan(data);
      } catch (err) {
        if (!cancelled) setError(err?.message || "خطا در دریافت برنامه.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    (async () => {
      try {
        const res = await fetch("/api/nutrition-foods", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "دریافت فهرست مواد غذایی انجام نشد.");
        if (!cancelled) setFoods(Array.isArray(data) ? data : []);
      } catch (err) {
        if (!cancelled) setFoodError(err?.message || "خطا در دریافت مواد غذایی.");
      }
    })();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [planId]);

  // هشدار خروج با تغییرات ذخیره‌نشده
  useEffect(() => {
    if (!dirty) return undefined;
    const handler = (e) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [dirty]);

  /* ---------- محاسبات زنده ---------- */

  const calcPlan = useMemo(
    () => ({
      days: days.map((day) => ({
        meals: day.meals.map((meal) => ({
          items: meal.items.map((item) => ({
            food: item.food,
            quantity: Number(normalizeDigits(item.quantity)),
            unit: item.unit,
          })),
        })),
      })),
    }),
    [days]
  );

  const planTotals = useMemo(() => calculatePlanTotals(calcPlan), [calcPlan]);

  /* ---------- تغییر state ---------- */

  function touch() {
    setDirty(true);
    setMessage("");
  }

  function setField(field, value) {
    setForm((p) => ({ ...p, [field]: value }));
    touch();
  }

  function mutateDays(fn) {
    setDays((current) => fn(current));
    touch();
  }

  function mutateDay(index, fn) {
    mutateDays((current) => current.map((day, i) => (i === index ? fn(day) : day)));
  }

  function mutateMeal(dayIndex, mealKey, fn) {
    mutateDay(dayIndex, (day) => ({
      ...day,
      meals: day.meals.map((meal) => (meal.key === mealKey ? fn(meal) : meal)),
    }));
  }

  function newMeal(type) {
    return { key: uid(), type, note: "", items: [] };
  }

  function addDay() {
    if (days.length >= MAX_DAYS) return;
    mutateDays((current) => [
      ...current,
      { key: uid(), dayNumber: current.length + 1, meals: DEFAULT_MEALS.map(newMeal) },
    ]);
    setActiveIndex(days.length);
  }

  function duplicateDay(index) {
    if (days.length >= MAX_DAYS) return;
    mutateDays((current) => {
      const source = current[index];
      const copy = {
        key: uid(),
        dayNumber: current.length + 1,
        meals: source.meals.map((meal) => ({
          ...meal,
          key: uid(),
          items: meal.items.map((item) => ({ ...item, key: uid() })),
        })),
      };
      return [...current, copy];
    });
    setActiveIndex(days.length);
  }

  function removeDay(index) {
    if (!window.confirm(`روز ${days[index].dayNumber} و همه‌ی وعده‌هایش حذف شود؟`)) return;
    mutateDays((current) =>
      current.filter((_, i) => i !== index).map((day, i) => ({ ...day, dayNumber: i + 1 }))
    );
    setActiveIndex((i) => Math.max(0, Math.min(i, days.length - 2)));
  }

  function addMeal(dayIndex, type) {
    mutateDay(dayIndex, (day) => ({
      ...day,
      meals: [...day.meals, newMeal(type)].sort(
        (a, b) => NUTRITION_MEALS.indexOf(a.type) - NUTRITION_MEALS.indexOf(b.type)
      ),
    }));
  }

  function removeMeal(dayIndex, meal) {
    if (meal.items.length && !window.confirm(`وعده «${mealLabel(meal.type)}» با ${meal.items.length} مورد حذف شود؟`)) {
      return;
    }
    mutateDay(dayIndex, (day) => ({ ...day, meals: day.meals.filter((m) => m.key !== meal.key) }));
  }

  function addItem(dayIndex, mealKey, { food, quantity, unit }) {
    mutateMeal(dayIndex, mealKey, (meal) => ({
      ...meal,
      items: [...meal.items, { key: uid(), foodId: food.id, food, quantity, unit, note: "" }],
    }));
  }

  function updateItem(dayIndex, mealKey, itemKey, patch) {
    mutateMeal(dayIndex, mealKey, (meal) => ({
      ...meal,
      items: meal.items.map((item) => (item.key === itemKey ? { ...item, ...patch } : item)),
    }));
  }

  function removeItem(dayIndex, mealKey, itemKey) {
    mutateMeal(dayIndex, mealKey, (meal) => ({
      ...meal,
      items: meal.items.filter((item) => item.key !== itemKey),
    }));
  }

  function discard() {
    if (!window.confirm("همه‌ی تغییرات ذخیره‌نشده کنار گذاشته شود؟")) return;
    applyServerPlan(plan);
    setError("");
    setMessage("");
  }

  /* ---------- ذخیره ---------- */

  async function save() {
    setError("");
    setMessage("");

    if (!form.title.trim()) return setError("نام برنامه نمی‌تواند خالی باشد.");

    const targets = {
      targetCalories: fieldNumber(form.targetCalories),
      targetProtein: fieldNumber(form.targetProtein),
      targetCarbs: fieldNumber(form.targetCarbs),
      targetFat: fieldNumber(form.targetFat),
    };
    if (Object.values(targets).some((v) => v !== null && !Number.isFinite(v))) {
      return setError("مقدار هدف کالری و ماکروها باید عدد باشد.");
    }

    for (const day of days) {
      for (const meal of day.meals) {
        for (const item of meal.items) {
          const q = Number(normalizeDigits(item.quantity));
          if (!Number.isFinite(q) || q <= 0) {
            return setError(
              `مقدار «${item.food?.name || "ماده غذایی"}» در روز ${fa(day.dayNumber)} (${mealLabel(meal.type)}) معتبر نیست.`
            );
          }
        }
      }
    }

    setSaving(true);
    try {
      const res = await fetch(`/api/nutrition-plans/member/${planId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          expectedUpdatedAt: plan.updatedAt,
          title: form.title,
          description: form.description,
          isActive: form.isActive,
          ...targets,
          days: days.map((day) => ({
            dayNumber: day.dayNumber,
            meals: day.meals.map((meal) => ({
              type: meal.type,
              note: meal.note,
              items: meal.items.map((item) => ({
                foodId: item.foodId,
                quantity: Number(normalizeDigits(item.quantity)),
                unit: item.unit,
                note: item.note,
              })),
            })),
          })),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "ذخیره انجام نشد.");
      applyServerPlan(data);
      setMessage("تغییرات برنامه‌ی غذایی شاگرد ذخیره شد.");
    } catch (err) {
      setError(err?.message || "خطا در ذخیره‌ی برنامه.");
    } finally {
      setSaving(false);
    }
  }

  /* ============================================================
     رندر
  ============================================================ */

  if (loading) {
    return <div className="ui-card p-8 text-center text-sm font-bold text-text-muted">در حال دریافت برنامه...</div>;
  }
  if (!plan || !form) {
    return <Alert variant="danger">{error || "برنامه پیدا نشد."}</Alert>;
  }

  const day = days[activeIndex] || null;
  const targetCalories = fieldNumber(form.targetCalories);
  const avgCalories = Math.round(planTotals.dailyAverage.calories);
  const calorieDiff = targetCalories != null && avgCalories > 0 ? avgCalories - targetCalories : null;
  const missingMeals = day ? NUTRITION_MEALS.filter((t) => !day.meals.some((m) => m.type === t)) : [];

  const targetFields = [
    ["targetCalories", "کالری هدف (kcal)", planTotals.dailyAverage.calories],
    ["targetProtein", "پروتئین (g)", planTotals.dailyAverage.protein],
    ["targetCarbs", "کربوهیدرات (g)", planTotals.dailyAverage.carbs],
    ["targetFat", "چربی (g)", planTotals.dailyAverage.fat],
  ];

  return (
    <div className="space-y-5">
      <datalist id="member-nutrition-foods">
        {foods.map((f) => (
          <option key={f.id} value={f.name} />
        ))}
      </datalist>

      {/* نوار بالا */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          <Button href={backHref} variant="ghost" size="sm">
            بازگشت به برنامه‌ی غذایی
          </Button>
          <Button
            href={`/members/${memberId}/nutrition/print?plan=${planId}`}
            variant="secondary"
            size="sm"
            icon={<Printer size={15} />}
            disabled={dirty}
            title={dirty ? "ابتدا تغییرات را ذخیره کنید" : undefined}
          >
            چاپ
          </Button>
          {plan.template?.id && (
            <Button href={`/nutrition-plans/${plan.template.id}`} variant="ghost" size="sm">
              قالب اصلی
            </Button>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {dirty && (
            <Button variant="ghost" size="sm" icon={<RotateCcw size={15} />} onClick={discard} disabled={saving}>
              لغو تغییرات
            </Button>
          )}
          <Button icon={<Save size={16} />} onClick={save} loading={saving}>
            ذخیره تغییرات
          </Button>
        </div>
      </div>

      <p className="text-xs font-medium text-text-muted">
        این نسخه مستقل از قالب است؛ تغییرات اینجا فقط روی برنامه‌ی همین شاگرد اعمال می‌شود.
        {plan.template?.title ? ` (قالب: ${plan.template.title})` : ""}
        {plan.tuitionPeriod
          ? ` · دوره: ${formatPersianDate(plan.tuitionPeriod.startDate)} تا ${formatPersianDate(plan.tuitionPeriod.endDate)}`
          : ""}
      </p>

      {error && <Alert variant="danger">{error}</Alert>}
      {message && <Alert variant="success">{message}</Alert>}
      {foodError && <Alert variant="warning">{foodError} افزودن ماده غذایی جدید ممکن نیست.</Alert>}
      {dirty && !error && <Alert variant="warning">تغییرات ذخیره‌نشده دارید.</Alert>}

      {/* مشخصات برنامه */}
      <section className="ui-card space-y-4 p-5">
        <div className="grid gap-4 md:grid-cols-2">
          <label className="block space-y-1.5">
            <span className="text-xs font-extrabold text-foreground">نام برنامه</span>
            <input className={inputClass} value={form.title} onChange={(e) => setField("title", e.target.value)} />
          </label>
          <label className="flex items-end gap-2 pb-2 text-sm font-bold text-foreground">
            <input
              type="checkbox"
              checked={form.isActive}
              onChange={(e) => setField("isActive", e.target.checked)}
            />
            برنامه فعال است
          </label>
        </div>
        <label className="block space-y-1.5">
          <span className="text-xs font-extrabold text-foreground">توضیحات</span>
          <textarea
            rows={2}
            className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-sm font-medium text-foreground outline-none transition focus:border-primary-500"
            value={form.description}
            onChange={(e) => setField("description", e.target.value)}
          />
        </label>
      </section>

      {/* هدف کالری و ماکرو + مقایسه‌ی زنده با میانگین برنامه */}
      <section className="ui-card space-y-3 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-extrabold text-foreground">هدف روزانه‌ی شاگرد</h2>
          <Link href={`/members/${memberId}`} className="text-[11px] font-bold text-primary-800 hover:underline">
            محاسبه‌ی هدف از روی مشخصات شاگرد (صفحه‌ی خلاصه)
          </Link>
        </div>

        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {targetFields.map(([key, label, average]) => (
            <label key={key} className="block space-y-1.5">
              <span className="text-[11px] font-extrabold text-text-secondary">{label}</span>
              <input
                inputMode="numeric"
                className={inputClass}
                value={form[key]}
                onChange={(e) => setField(key, e.target.value)}
                placeholder="—"
              />
              <span className="block text-[11px] font-medium text-text-muted">
                میانگین برنامه: {average > 0 ? fa(average) : "—"}
              </span>
            </label>
          ))}
        </div>

        {targetCalories == null ? (
          <p className="text-[11px] font-medium text-text-muted">
            با ثبت هدف کالری، برای هر روز اختلاف با هدف نشان داده می‌شود.
          </p>
        ) : (
          calorieDiff != null && (
            <p
              className={`text-[11px] font-bold ${
                Math.abs(calorieDiff) <= targetCalories * 0.1 ? "text-success-700" : "text-warning-800"
              }`}
            >
              میانگین کالری برنامه {fa(avgCalories)} است؛ {fa(Math.abs(calorieDiff))} کیلوکالری{" "}
              {calorieDiff > 0 ? "بیشتر" : "کمتر"} از هدف.
              {Math.abs(calorieDiff) > targetCalories * 0.1 && " مقدار یا نوع وعده‌ها را تنظیم کنید."}
            </p>
          )
        )}
      </section>

      {/* انتخاب روز */}
      <section className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {days.map((d, i) => {
              const total = calculateDayTotals(calcPlan.days[i]).calories;
              const active = i === activeIndex;
              return (
                <button
                  key={d.key}
                  type="button"
                  onClick={() => setActiveIndex(i)}
                  className={`shrink-0 rounded-xl border px-4 py-2 text-center transition ${
                    active
                      ? "border-primary-800 bg-primary-800 text-white"
                      : "border-border bg-surface text-foreground hover:border-primary-500"
                  }`}
                >
                  <span className="block text-xs font-extrabold">روز {fa(d.dayNumber)}</span>
                  <span className={`block text-[10px] font-medium ${active ? "text-white/80" : "text-text-muted"}`}>
                    {total > 0 ? `${fa(total)} kcal` : "خالی"}
                  </span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="soft" icon={<Plus size={15} />} onClick={addDay} disabled={days.length >= MAX_DAYS}>
              افزودن روز
            </Button>
            {day && (
              <>
                <Button
                  size="sm"
                  variant="ghost"
                  icon={<Copy size={15} />}
                  onClick={() => duplicateDay(activeIndex)}
                  disabled={days.length >= MAX_DAYS}
                >
                  تکثیر این روز
                </Button>
                <Button size="sm" variant="ghost" icon={<Trash2 size={15} />} onClick={() => removeDay(activeIndex)}>
                  حذف روز
                </Button>
              </>
            )}
          </div>
        </div>
      </section>

      {!day ? (
        <div className="ui-card px-5 py-10 text-center text-sm font-bold text-text-muted">
          این برنامه هنوز روزی ندارد. با «افزودن روز» شروع کنید.
        </div>
      ) : (
        <div className="space-y-4">
          {/* خلاصه‌ی روز */}
          {(() => {
            const totals = calculateDayTotals(calcPlan.days[activeIndex]);
            const diff = targetCalories != null && totals.calories > 0 ? Math.round(totals.calories) - targetCalories : null;
            return (
              <div className="flex flex-wrap items-center gap-x-5 gap-y-1 rounded-2xl bg-primary-50 px-4 py-3 text-xs font-bold text-primary-800">
                <span>
                  کالری روز {fa(day.dayNumber)}: {fa(totals.calories)} kcal
                  {diff != null && (
                    <span className={Math.abs(diff) <= targetCalories * 0.1 ? "" : " text-warning-800"} dir="ltr">
                      {" "}({diff > 0 ? "+" : diff < 0 ? "−" : ""}{fa(Math.abs(diff))})
                    </span>
                  )}
                </span>
                <span>پروتئین: {fa(totals.protein)} g</span>
                <span>کربوهیدرات: {fa(totals.carbs)} g</span>
                <span>چربی: {fa(totals.fat)} g</span>
              </div>
            );
          })()}

          {day.meals.map((meal) => {
            const mealTotals = calculateMealTotals(
              calcPlan.days[activeIndex].meals[day.meals.indexOf(meal)]
            );
            return (
              <section key={meal.key} className="ui-card overflow-hidden">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-soft px-5 py-3">
                  <div>
                    <h3 className="text-sm font-extrabold text-primary-800">{mealLabel(meal.type)}</h3>
                    <p className="text-[11px] font-medium text-text-muted">
                      {fa(mealTotals.calories)} kcal · پروتئین {fa(mealTotals.protein)} · کربوهیدرات {fa(mealTotals.carbs)} · چربی {fa(mealTotals.fat)}
                    </p>
                  </div>
                  <Button size="sm" variant="ghost" icon={<Trash2 size={14} />} onClick={() => removeMeal(activeIndex, meal)}>
                    حذف وعده
                  </Button>
                </div>

                <div className="space-y-3 p-4">
                  {meal.items.length === 0 && (
                    <p className="text-[11px] font-medium text-text-muted">موردی ثبت نشده است.</p>
                  )}

                  {meal.items.map((item) => {
                    const q = Number(normalizeDigits(item.quantity));
                    const nutrition = calculateItemNutrition(item.food, q, item.unit);
                    return (
                      <div
                        key={item.key}
                        className="grid gap-2 md:grid-cols-[minmax(0,1.6fr)_96px_132px_72px_minmax(0,1.2fr)_36px] md:items-center"
                      >
                        <div className="text-sm font-extrabold text-foreground">{item.food?.name || "—"}</div>
                        <input
                          inputMode="decimal"
                          className={inputClass}
                          value={item.quantity}
                          onChange={(e) => updateItem(activeIndex, meal.key, item.key, { quantity: e.target.value })}
                        />
                        <select
                          className={inputClass}
                          value={item.unit}
                          onChange={(e) => updateItem(activeIndex, meal.key, item.key, { unit: e.target.value })}
                        >
                          {validUnitsForFood(item.food).map((u) => (
                            <option key={u} value={u}>
                              {UNIT_LABELS[u] || u}
                            </option>
                          ))}
                        </select>
                        <div className="text-[11px] font-bold text-text-secondary">
                          {nutrition?.calories != null ? `${fa(nutrition.calories)} kcal` : "—"}
                        </div>
                        <input
                          className={inputClass}
                          placeholder="توضیح (اختیاری)"
                          value={item.note}
                          onChange={(e) => updateItem(activeIndex, meal.key, item.key, { note: e.target.value })}
                        />
                        <button
                          type="button"
                          aria-label="حذف مورد"
                          onClick={() => removeItem(activeIndex, meal.key, item.key)}
                          className="flex h-9 w-9 items-center justify-center rounded-lg text-text-muted transition hover:bg-danger-50 hover:text-danger-700"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    );
                  })}

                  <AddItemRow foods={foods} onAdd={(payload) => addItem(activeIndex, meal.key, payload)} />

                  <input
                    className={inputClass}
                    placeholder="یادداشت وعده (اختیاری)"
                    value={meal.note}
                    onChange={(e) => mutateMeal(activeIndex, meal.key, (m) => ({ ...m, note: e.target.value }))}
                  />
                </div>
              </section>
            );
          })}

          {missingMeals.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-bold text-text-muted">افزودن وعده:</span>
              {missingMeals.map((type) => (
                <Button
                  key={type}
                  size="sm"
                  variant="secondary"
                  icon={<Plus size={14} />}
                  onClick={() => addMeal(activeIndex, type)}
                >
                  {mealLabel(type)}
                </Button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* نوار ذخیره‌ی چسبان */}
      <div className="sticky bottom-3 z-10 flex items-center justify-between gap-3 rounded-2xl border border-border bg-surface/95 px-4 py-3 shadow-lg backdrop-blur">
        <span className={`text-xs font-bold ${dirty ? "text-warning-800" : "text-text-muted"}`}>
          {dirty ? "تغییرات ذخیره‌نشده" : "همه‌ی تغییرات ذخیره شده است"}
        </span>
        <Button icon={<Save size={16} />} onClick={save} loading={saving} disabled={!dirty}>
          ذخیره تغییرات
        </Button>
      </div>
    </div>
  );
}
