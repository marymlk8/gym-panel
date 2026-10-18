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

/* نرمال‌سازی نام برای جستجو: ی/ک عربی، نیم‌فاصله، فاصله‌های اضافه و اعراب */
function normalizeName(value) {
  return String(value ?? "")
    .replace(/[\u064A\u0649]/g, "\u06CC")
    .replace(/\u0643/g, "\u06A9")
    .replace(/[\u064B-\u065F\u0670\u0640]/g, "")
    .replace(/[\u200C\u200D]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .toLowerCase();
}

/* اول تطبیق دقیق؛ اگر نبود، تنها ماده‌ای که نامش با متن شروع می‌شود یا شامل آن است */
function findFoodByName(foods, value) {
  const q = normalizeName(value);
  if (!q) return null;
  const exact = foods.find((f) => normalizeName(f.name) === q);
  if (exact) return exact;
  const starts = foods.filter((f) => normalizeName(f.name).startsWith(q));
  if (starts.length === 1) return starts[0];
  const contains = foods.filter((f) => normalizeName(f.name).includes(q));
  return contains.length === 1 ? contains[0] : null;
}

const inputClass = "ui-field h-10 w-full px-3 text-sm";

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

function searchFoods(foods, value, limit = 8) {
  const q = normalizeName(value);
  if (!q) return [];
  const starts = [];
  const contains = [];
  for (const f of foods) {
    const name = normalizeName(f.name);
    if (name.startsWith(q)) starts.push(f);
    else if (name.includes(q)) contains.push(f);
  }
  return [...starts, ...contains].slice(0, limit);
}

function AddItemRow({ foods, onAdd }) {
  const [name, setName] = useState("");
  const [picked, setPicked] = useState(null);
  const [open, setOpen] = useState(false);
  const [highlight, setHighlight] = useState(0);
  const [quantity, setQuantity] = useState("");
  const [unit, setUnit] = useState("");
  const [error, setError] = useState("");
  const qtyRef = useRef(null);

  const food = useMemo(() => picked ?? findFoodByName(foods, name), [picked, foods, name]);
  const results = useMemo(() => (picked ? [] : searchFoods(foods, name)), [picked, foods, name]);
  const units = validUnitsForFood(food);
  const qty = Number(normalizeDigits(quantity));
  const preview =
    food && Number.isFinite(qty) && qty > 0
      ? calculateItemNutrition(food, qty, unit || food.baseUnit)
      : null;

  function chooseFood(match) {
    setPicked(match);
    setName(match.name);
    setOpen(false);
    setError("");
    setUnit(validUnitsForFood(match).includes(match.servingUnit) ? match.servingUnit : match.baseUnit);
    setTimeout(() => qtyRef.current?.focus(), 0);
  }

  function handleName(value) {
    setName(value);
    setPicked(null);
    setError("");
    setOpen(true);
    setHighlight(0);
    const match = findFoodByName(foods, value);
    setUnit(match ? (validUnitsForFood(match).includes(match.servingUnit) ? match.servingUnit : match.baseUnit) : "");
  }

  function handleNameKey(e) {
    if (!open || results.length === 0) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setHighlight((h) => Math.min(h + 1, results.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setHighlight((h) => Math.max(h - 1, 0));
    } else if (e.key === "Enter") {
      e.preventDefault();
      chooseFood(results[highlight] || results[0]);
    } else if (e.key === "Escape") {
      setOpen(false);
    }
  }

  function submit() {
    if (!food) return setError("این ماده در فهرست پیدا نشد. از فهرست پیشنهادها انتخاب کنید یا اول آن را در «بانک مواد غذایی» اضافه کنید.");
    if (!Number.isFinite(qty) || qty <= 0) return setError("مقدار را درست وارد کنید.");
    onAdd({ food, quantity: String(qty), unit: unit || food.baseUnit });
    setName("");
    setPicked(null);
    setQuantity("");
    setUnit("");
    setError("");
  }

  const per100 = (f) => {
    const base = f.baseUnit === "ML" ? "میلی‌لیتر" : "گرم";
    return `${fa(f.calories)} kcal · پروتئین ${fa(f.protein, 1)} در ۱۰۰ ${base}`;
  };

  return (
    <div className="rounded-xl border border-dashed border-border bg-surface-muted/40 p-3">
      <div className="grid gap-2 md:grid-cols-[minmax(0,1.6fr)_96px_132px_auto] md:items-center">
        <div className="relative">
          <input
            className={inputClass}
            placeholder="جستجو و انتخاب ماده غذایی..."
            value={name}
            role="combobox"
            aria-expanded={open && results.length > 0}
            aria-autocomplete="list"
            onChange={(e) => handleName(e.target.value)}
            onFocus={() => setOpen(true)}
            onBlur={() => setTimeout(() => setOpen(false), 150)}
            onKeyDown={handleNameKey}
          />
          {open && results.length > 0 && (
            <ul
              role="listbox"
              className="absolute inset-x-0 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-xl border border-border bg-surface p-1 shadow-lg"
            >
              {results.map((f, i) => (
                <li
                  key={f.id}
                  role="option"
                  aria-selected={i === highlight}
                  onMouseDown={(e) => {
                    e.preventDefault();
                    chooseFood(f);
                  }}
                  onMouseEnter={() => setHighlight(i)}
                  className={`cursor-pointer rounded-lg px-3 py-2 ${i === highlight ? "bg-primary-50" : ""}`}
                >
                  <div className="text-xs font-extrabold text-foreground">{f.name}</div>
                  <div className="mt-0.5 text-[10px] font-medium text-text-muted">{per100(f)}</div>
                </li>
              ))}
            </ul>
          )}
          {open && name.trim() && results.length === 0 && !picked && (
            <div className="absolute inset-x-0 top-full z-20 mt-1 rounded-xl border border-border bg-surface px-3 py-2 text-[11px] font-medium text-text-muted shadow-lg">
              ماده‌ای با این نام پیدا نشد.
            </div>
          )}
        </div>
        <input
          ref={qtyRef}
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
          این مقدار حدود {fa(preview.calories)} کیلوکالری
          {preview.protein != null ? ` و ${fa(preview.protein, 1)} گرم پروتئین` : ""} است.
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

  // هشدار هنگام کلیک روی لینک‌های داخلی (تب‌ها، بازگشت) وقتی تغییر ذخیره‌نشده هست؛ beforeunload ناوبری داخلی Next را نمی‌گیرد
  useEffect(() => {
    if (!dirty) return undefined;
    const onClick = (e) => {
      const a = e.target instanceof Element ? e.target.closest("a[href]") : null;
      if (!a || a.target === "_blank" || e.metaKey || e.ctrlKey) return;
      const href = a.getAttribute("href") || "";
      if (!href.startsWith("/")) return;
      if (!window.confirm("تغییرات ذخیره‌نشده از بین می‌رود. ادامه می‌دهید؟")) {
        e.preventDefault();
        e.stopPropagation();
      }
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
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

  /* ---------- مقیاس‌دهی مقدارها به کالری هدف ---------- */

  function roundQuantity(unit, value) {
    if (unit === "GRAM" || unit === "ML") return Math.max(5, Math.round(value / 5) * 5);
    return Math.max(0.5, Math.round(value * 2) / 2);
  }

  // scope: "day" فقط روز فعال، "all" همه‌ی روزها؛ هر کدام به سمت «کالری هدف» می‌روند.
  function scaleToTarget(scope) {
    setError("");
    const target = fieldNumber(form.targetCalories);
    if (target == null || !Number.isFinite(target) || target <= 0) {
      return setError("اول کالری هدف را وارد کنید.");
    }
    const indices = scope === "day" ? [activeIndex] : days.map((_, i) => i);
    const label = scope === "day" ? `روز ${fa(days[activeIndex]?.dayNumber)}` : "همه‌ی روزها";

    // ضریب هر روز جدا حساب می‌شود (روزهای خالی دست نمی‌خورند)
    const factors = new Map();
    for (const i of indices) {
      const cal = calculateDayTotals(calcPlan.days[i]).calories;
      if (cal > 0) factors.set(i, target / cal);
    }
    if (factors.size === 0) return setError("برای مقیاس‌دهی، حداقل یک روز با مواد غذایی لازم است.");
    const extreme = [...factors.values()].some((f) => f < 0.5 || f > 2);
    if (extreme) {
      return setError("فاصله‌ی کالری با هدف بیش از دو برابر است؛ مقیاس‌دهی خودکار مناسب نیست. وعده‌ها را دستی تنظیم کنید.");
    }

    const avgFactor = [...factors.values()].reduce((a, b) => a + b, 0) / factors.size;
    const pct = Math.round(Math.abs(avgFactor - 1) * 100);
    if (
      !window.confirm(
        `مقدار همه‌ی مواد در ${label} حدود ${fa(pct)}٪ ${avgFactor >= 1 ? "بیشتر" : "کمتر"} می‌شود تا به ${fa(target)} kcal نزدیک شود. ` +
          "مقدارها گرد می‌شوند و تا «ذخیره» نزنید چیزی ثبت نمی‌شود. ادامه می‌دهید؟"
      )
    ) {
      return;
    }

    mutateDays((current) =>
      current.map((d, i) => {
        const f = factors.get(i);
        if (!f) return d;
        return {
          ...d,
          meals: d.meals.map((m) => ({
            ...m,
            items: m.items.map((it) => {
              const q = Number(normalizeDigits(it.quantity));
              if (!Number.isFinite(q) || q <= 0) return it;
              return { ...it, quantity: String(roundQuantity(it.unit, q * f)) };
            }),
          })),
        };
      })
    );
    setMessage(`مقدارها در ${label} به سمت هدف تنظیم شد؛ نتیجه را بررسی و ذخیره کنید.`);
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
            className="ui-field w-full px-3 py-2 text-sm"
            value={form.description}
            onChange={(e) => setField("description", e.target.value)}
          />
        </label>
      </section>

      {/* هدف کالری و ماکرو + مقایسه‌ی زنده با میانگین برنامه */}
      <section className="ui-card space-y-3 p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-sm font-extrabold text-foreground">هدف روزانه‌ی شاگرد</h2>
          <Link href={`/members/${memberId}?tab=body`} className="text-[11px] font-bold text-primary-800 hover:underline">
            محاسبه‌ی هدف از روی مشخصات شاگرد (تب بدن و تغذیه)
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

        {targetCalories != null && Number.isFinite(targetCalories) && days.some((_, i) => calculateDayTotals(calcPlan.days[i]).calories > 0) && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-bold text-text-muted">تنظیم خودکار مقدارها به کالری هدف:</span>
            <Button size="sm" variant="secondary" onClick={() => scaleToTarget("day")}>
              فقط این روز
            </Button>
            <Button size="sm" variant="secondary" onClick={() => scaleToTarget("all")}>
              همه‌ی روزها
            </Button>
          </div>
        )}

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
      <div className="ui-card sticky bottom-3 z-10 flex items-center justify-between gap-3 px-4 py-3">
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
