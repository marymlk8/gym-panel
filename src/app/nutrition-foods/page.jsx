"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Apple,
  Check,
  CheckCircle2,
  Filter,
  Flame,
  Layers,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  UtensilsCrossed,
  X,
  XCircle,
} from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  Field,
  Input,
  SectionHeader,
} from "@/components/ui";

const CATEGORIES = [
  "MEAT",
  "EGGS",
  "SEAFOOD",
  "DAIRY",
  "GRAINS",
  "LEGUMES",
  "NUTS_SEEDS",
  "VEGETABLE",
  "FRUIT",
  "DRIED_FRUIT",
  "FAT_OIL",
  "BEVERAGE",
  "CONDIMENT",
  "SWEET",
  "DISH",
  "SUPPLEMENT",
  "OTHER",
];

const CATEGORY_LABELS = {
  MEAT: "گوشت و مرغ",
  EGGS: "تخم‌مرغ",
  SEAFOOD: "ماهی و غذاهای دریایی",
  DAIRY: "لبنیات",
  GRAINS: "غلات و نان",
  LEGUMES: "حبوبات",
  NUTS_SEEDS: "مغزها و دانه‌ها",
  VEGETABLE: "سبزیجات",
  FRUIT: "میوه‌ها",
  DRIED_FRUIT: "میوه خشک",
  FAT_OIL: "روغن و چربی",
  BEVERAGE: "نوشیدنی",
  CONDIMENT: "چاشنی‌ها",
  SWEET: "شیرینی و مواد شیرین",
  DISH: "غذاهای آماده",
  SUPPLEMENT: "مکمل",
  OTHER: "سایر",
};

const BASE_UNITS = ["GRAM", "ML"];
const BASE_UNIT_LABELS = { GRAM: "گرم", ML: "میلی‌لیتر" };

const SERVING_UNITS = [
  "GRAM",
  "ML",
  "PIECE",
  "TABLESPOON",
  "TEASPOON",
  "GLASS",
  "CUP",
];
const SERVING_UNIT_LABELS = {
  GRAM: "گرم",
  ML: "میلی‌لیتر",
  PIECE: "عدد / قطعه",
  TABLESPOON: "قاشق غذاخوری",
  TEASPOON: "قاشق چای‌خوری",
  GLASS: "لیوان",
  CUP: "پیمانه / فنجان",
};

function formatNumber(value, maximumFractionDigits = 1) {
  if (value == null || value === "") return "—";
  const number = Number(value);
  if (!Number.isFinite(number)) return "—";

  return new Intl.NumberFormat("fa-IR", {
    maximumFractionDigits,
  }).format(number);
}

function emptyForm() {
  return {
    name: "",
    category: "MEAT",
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

function formFromFood(food) {
  return {
    name: food.name || "",
    category: food.category || "OTHER",
    baseUnit: food.baseUnit || "GRAM",
    servingUnit: food.servingUnit || food.baseUnit || "GRAM",
    servingBaseAmount: String(food.servingBaseAmount ?? 1),
    calories: food.calories == null ? "" : String(food.calories),
    protein: food.protein == null ? "" : String(food.protein),
    carbs: food.carbs == null ? "" : String(food.carbs),
    fat: food.fat == null ? "" : String(food.fat),
    fiber: food.fiber == null ? "" : String(food.fiber),
  };
}

function NumberField({ label, value, onChange, step = "0.1" }) {
  return (
    <Field label={label}>
      <Input
        type="number"
        min="0"
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder="اختیاری"
      />
    </Field>
  );
}

export default function NutritionFoodsPage() {
  const [foods, setFoods] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isAdminView, setIsAdminView] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");

  const [form, setForm] = useState(emptyForm());
  const [creating, setCreating] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editForm, setEditForm] = useState(emptyForm());
  const [savingEdit, setSavingEdit] = useState(false);

  const [busyId, setBusyId] = useState(null);

  async function loadFoods() {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams({ scope: "all" });
      if (search.trim()) params.set("q", search.trim());
      if (categoryFilter) params.set("category", categoryFilter);

      const res = await fetch(`/api/nutrition-foods?${params.toString()}`, {
        cache: "no-store",
      });

      if (res.status === 403) {
        setIsAdminView(false);
        const fallback = await fetch("/api/nutrition-foods", {
          cache: "no-store",
        });
        const fallbackData = await fallback.json();
        if (!fallback.ok) {
          throw new Error(fallbackData.error || "خطا در دریافت بانک غذا.");
        }
        setFoods(Array.isArray(fallbackData) ? fallbackData : []);
        return;
      }

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در دریافت بانک غذا.");

      setIsAdminView(true);
      setFoods(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message);
      setFoods([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(loadFoods, 250);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search, categoryFilter]);

  function validateForm(current) {
    const name = current.name.trim();
    if (!name) return "نام ماده غذایی الزامی است.";

    const amount = Number(current.servingBaseAmount);
    if (!Number.isFinite(amount) || amount <= 0) {
      return "مقدار معادل واحد مصرف باید بیشتر از صفر باشد.";
    }

    if (current.servingUnit === current.baseUnit && amount !== 1) {
      return "وقتی واحد مصرف و واحد پایه یکسان است، مقدار معادل باید ۱ باشد.";
    }

    return null;
  }

  function payloadFromForm(current, includeActive = false) {
    const payload = {
      name: current.name.trim(),
      category: current.category,
      baseUnit: current.baseUnit,
      servingUnit: current.servingUnit,
      servingBaseAmount: Number(current.servingBaseAmount),
      calories: current.calories === "" ? null : Number(current.calories),
      protein: current.protein === "" ? null : Number(current.protein),
      carbs: current.carbs === "" ? null : Number(current.carbs),
      fat: current.fat === "" ? null : Number(current.fat),
      fiber: current.fiber === "" ? null : Number(current.fiber),
    };
    if (includeActive) payload.isActive = true;
    return payload;
  }

  async function handleCreate(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    const validationError = validateForm(form);
    if (validationError) {
      setError(validationError);
      return;
    }

    setCreating(true);
    try {
      const res = await fetch("/api/nutrition-foods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadFromForm(form)),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ثبت ماده غذایی.");

      setForm(emptyForm());
      setNotice(data.message || `«${data.name}» با موفقیت افزوده شد.`);
      loadFoods();
    } catch (err) {
      setError(err.message);
    } finally {
      setCreating(false);
    }
  }

  function startEdit(food) {
    setError("");
    setNotice("");
    setEditingId(food.id);
    setEditForm(formFromFood(food));
  }

  function cancelEdit() {
    setEditingId(null);
    setEditForm(emptyForm());
  }

  async function handleUpdate(id) {
    const validationError = validateForm(editForm);
    if (validationError) {
      setError(validationError);
      return;
    }

    setSavingEdit(true);
    setError("");
    setNotice("");

    try {
      const res = await fetch(`/api/nutrition-foods/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payloadFromForm(editForm, true)),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در ویرایش.");

      setNotice("تغییرات با موفقیت ذخیره شد.");
      setEditingId(null);
      loadFoods();
    } catch (err) {
      setError(err.message);
    } finally {
      setSavingEdit(false);
    }
  }

  async function handleToggleActive(food) {
    setBusyId(food.id);
    setError("");
    setNotice("");

    try {
      const res = await fetch(`/api/nutrition-foods/${food.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...formFromFood(food),
          isActive: !food.isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در تغییر وضعیت.");

      setNotice(food.isActive ? "ماده غذایی غیرفعال شد." : "ماده غذایی فعال شد.");
      loadFoods();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleApprove(food, action) {
    setBusyId(food.id);
    setError("");
    setNotice("");

    try {
      const res = await fetch(`/api/nutrition-foods/${food.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در انجام عملیات.");

      setNotice(data.message || "عملیات با موفقیت انجام شد.");
      loadFoods();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(food) {
    const confirmed = window.confirm(
      `آیا از حذف ماده غذایی «${food.name}» از بانک غذا مطمئن هستید؟`
    );
    if (!confirmed) return;

    setBusyId(food.id);
    setError("");
    setNotice("");

    try {
      const res = await fetch(`/api/nutrition-foods/${food.id}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در حذف.");

      setNotice(`«${food.name}» با موفقیت حذف شد.`);
      setFoods((current) => current.filter((f) => f.id !== food.id));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  const pending = useMemo(
    () => (isAdminView ? foods.filter((food) => !food.isApproved) : []),
    [foods, isAdminView]
  );

  const approved = useMemo(
    () => (isAdminView ? foods.filter((food) => food.isApproved) : foods),
    [foods, isAdminView]
  );

  const grouped = useMemo(() => {
    const map = new Map();
    approved.forEach((food) => {
      const key = food.category || "OTHER";
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(food);
    });
    return [...map.entries()].sort(
      (a, b) => CATEGORIES.indexOf(a[0]) - CATEGORIES.indexOf(b[0])
    );
  }, [approved]);

  const rowNumbers = useMemo(
    () => new Map(approved.map((food, index) => [food.id, index + 1])),
    [approved]
  );

  const hasFilterActive = Boolean(search.trim() || categoryFilter);

  return (
    <div dir="rtl" className="mx-auto max-w-7xl space-y-6 px-4 py-6 text-foreground sm:px-6 lg:px-8">
      {/* هدر صفحه */}
      <Card className="p-6">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-100 text-primary-900">
                <UtensilsCrossed size={16} />
              </span>
              <span className="text-xs font-bold uppercase tracking-wide text-primary-900">
                NUTRITION LIBRARY
              </span>
            </div>
            <h1 className="text-2xl font-black text-foreground">
              بانک مواد غذایی
            </h1>
            <p className="mt-1 text-xs text-text-muted">
              بانک آماده مواد غذایی جهت چینش رژیم‌ها؛ شامل درشت‌مغذی‌ها، واحد پایه و واحد مصرف معادل.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              href="/nutrition-plans"
              className="text-xs"
            >
              مدیریت برنامه‌های تغذیه
            </Button>
          </div>
        </div>
      </Card>

      {/* اعلان‌ها */}
      {error && <Alert variant="danger" className="text-xs">{error}</Alert>}
      {notice && <Alert variant="success" className="text-xs">{notice}</Alert>}

      {!isAdminView && !loading && (
        <Alert variant="info" className="text-xs">
          ماده‌ای که توسط مربی اضافه شود، فوراً در برنامه‌های شخصی او قابل انتخاب است، اما ورود به بانک عمومی نیازمند تأیید مدیریت است.
        </Alert>
      )}

      {/* فرم افزودن ماده غذایی جدید */}
      <Card className="p-6">
        <div className="mb-5 flex items-center justify-between border-b border-border/60 pb-3">
          <div className="flex items-center gap-2">
            <span className="flex h-6 w-6 items-center justify-center rounded-md bg-primary-50 text-primary-900">
              <Plus size={15} />
            </span>
            <h2 className="text-sm font-bold text-foreground">
              افزودن ماده غذایی جدید به سیستم
            </h2>
          </div>
        </div>

        <form onSubmit={handleCreate} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="نام ماده غذایی" required>
              <Input
                value={form.name}
                onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))}
                placeholder="مثلاً سینه مرغ آب‌پز"
              />
            </Field>

            <Field label="دسته‌بندی">
              <select
                value={form.category}
                onChange={(e) => setForm((c) => ({ ...c, category: e.target.value }))}
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-50"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
                ))}
              </select>
            </Field>

            <Field label="واحد پایه فرمولاسیون">
              <select
                value={form.baseUnit}
                onChange={(e) => {
                  const baseUnit = e.target.value;
                  setForm((c) => ({
                    ...c,
                    baseUnit,
                    servingUnit: baseUnit,
                    servingBaseAmount: "1",
                  }));
                }}
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-50"
              >
                {BASE_UNITS.map((unit) => (
                  <option key={unit} value={unit}>{BASE_UNIT_LABELS[unit]}</option>
                ))}
              </select>
            </Field>

            <Field label="واحد مصرف روزمره پیش‌فرض">
              <select
                value={form.servingUnit}
                onChange={(e) => {
                  const servingUnit = e.target.value;
                  setForm((c) => ({
                    ...c,
                    servingUnit,
                    servingBaseAmount: servingUnit === c.baseUnit ? "1" : c.servingBaseAmount,
                  }));
                }}
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-50"
              >
                {SERVING_UNITS.map((unit) => (
                  <option key={unit} value={unit}>{SERVING_UNIT_LABELS[unit]}</option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-6">
            <Field label={`معادل هر واحد (${BASE_UNIT_LABELS[form.baseUnit]})`}>
              <Input
                type="number"
                min="0.01"
                step="0.01"
                value={form.servingBaseAmount}
                disabled={form.servingUnit === form.baseUnit}
                onChange={(e) => setForm((c) => ({ ...c, servingBaseAmount: e.target.value }))}
              />
            </Field>

            <NumberField label={`کالری / ۱۰۰ ${BASE_UNIT_LABELS[form.baseUnit]}`} value={form.calories} onChange={(value) => setForm((c) => ({ ...c, calories: value }))} step="0.1" />
            <NumberField label={`پروتئین (گرم)`} value={form.protein} onChange={(value) => setForm((c) => ({ ...c, protein: value }))} />
            <NumberField label={`کربوهیدرات (گرم)`} value={form.carbs} onChange={(value) => setForm((c) => ({ ...c, carbs: value }))} />
            <NumberField label={`چربی کل (گرم)`} value={form.fat} onChange={(value) => setForm((c) => ({ ...c, fat: value }))} />
            <NumberField label={`فیبر غذایی (گرم)`} value={form.fiber} onChange={(value) => setForm((c) => ({ ...c, fiber: value }))} />
          </div>

          <div className="flex flex-col gap-3 rounded-xl border border-primary-100 bg-primary-50/40 p-3 text-xs text-primary-950 sm:flex-row sm:items-center sm:justify-between">
            <p className="font-medium">
              💡 مقادیر درشت‌مغذی‌ها بر حسب ۱۰۰ واحد پایه (مثلاً ۱۰۰ گرم یا ۱۰۰ میلی‌لیتر) محاسبه می‌شوند.
            </p>
            <Button type="submit" loading={creating} icon={<Plus size={16} />} className="text-xs">
              افزودن به بانک غذا
            </Button>
          </div>
        </form>
      </Card>

      {/* درخواست‌های در انتظار تأیید مدیریت */}
      {isAdminView && pending.length > 0 && (
        <Card className="border-amber-200 bg-amber-50/20 p-5">
          <div className="mb-4 flex items-center justify-between border-b border-amber-200/60 pb-3">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-amber-100 text-amber-800">
                <Flame size={14} />
              </span>
              <h2 className="text-sm font-bold text-foreground">
                غذاهای در انتظار تأیید مربیان ({formatNumber(pending.length)})
              </h2>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            {pending.map((food) => (
              <div
                key={food.id}
                className="flex flex-col justify-between gap-3 rounded-xl border border-amber-200 bg-surface p-4 shadow-xs"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <p className="text-sm font-bold text-foreground">{food.name}</p>
                    <Badge variant="warning">در انتظار بررسی</Badge>
                  </div>
                  <p className="mt-1 text-xs text-text-muted">
                    دسته: {CATEGORY_LABELS[food.category]} · {food.baseUnit === "GRAM" ? "گرم" : "میلی‌لیتر"} · ثبت‌شده توسط {food.createdBy?.username || "مربی"}
                  </p>
                </div>
                <div className="flex items-center justify-end gap-2 border-t border-border/40 pt-2">
                  <Button
                    type="button"
                    size="sm"
                    loading={busyId === food.id}
                    icon={<Check size={14} />}
                    onClick={() => handleApprove(food, "APPROVE")}
                  >
                    تأیید و انتشار
                  </Button>
                  <Button
                    type="button"
                    size="sm"
                    variant="danger"
                    disabled={busyId === food.id}
                    icon={<X size={14} />}
                    onClick={() => handleApprove(food, "REJECT")}
                  >
                    رد درخواست
                  </Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* فیلتر و جستجوی بانک غذا */}
      <Card className="p-5">
        <div className="grid gap-3 sm:grid-cols-[1fr_220px]">
          <div className="relative">
            <Search
              size={17}
              className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted"
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="جستجو بر اساس نام ماده غذایی (سینه مرغ، جو دوسر، شیر و...)"
              className="pr-10"
            />
            {search && (
              <button
                type="button"
                onClick={() => setSearch("")}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted transition hover:text-red-500"
                aria-label="پاک کردن جستجو"
              >
                <X size={16} />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs font-semibold text-foreground outline-none transition focus:border-primary-500"
            >
              <option value="">همه دسته‌بندی‌ها</option>
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
              ))}
            </select>

            {hasFilterActive && (
              <button
                type="button"
                onClick={() => {
                  setSearch("");
                  setCategoryFilter("");
                }}
                title="پاکسازی فیلترها"
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-muted transition hover:border-red-300 hover:text-red-600"
              >
                <RotateCcw size={15} />
              </button>
            )}
          </div>
        </div>

        <div className="mt-3 flex items-center justify-between text-xs text-text-muted">
          <span>
            {loading ? "در حال دریافت اطلاعات..." : `${formatNumber(approved.length)} ماده غذایی تأییدشده در سیستم`}
          </span>
        </div>
      </Card>

      {/* جدول نمایش غذاها */}
      <Card padding="p-0" className="overflow-hidden">
        {loading ? (
          <div className="py-16 text-center text-sm font-semibold text-text-muted">
            در حال دریافت داده‌های بانک غذا...
          </div>
        ) : approved.length === 0 ? (
          <div className="py-16 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-text-muted">
              <UtensilsCrossed size={22} />
            </div>
            <p className="text-sm font-bold text-foreground">
              ماده غذایی مطابق با جستجوی شما یافت نشد.
            </p>
            {hasFilterActive && (
              <Button
                variant="outline"
                onClick={() => {
                  setSearch("");
                  setCategoryFilter("");
                }}
                className="mt-3 text-xs"
              >
                پاک کردن فیلترها
              </Button>
            )}
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full table-fixed border-collapse text-right">
                <colgroup>
                  <col className="w-[5%]" />
                  <col className="w-[21%]" />
                  <col className="w-[12%]" />
                  <col className="w-[9%]" />
                  <col className="w-[9%]" />
                  <col className="w-[9%]" />
                  <col className="w-[9%]" />
                  <col className="w-[8%]" />
                  <col className="w-[8%]" />
                  <col className="w-[10%]" />
                </colgroup>

                <thead>
                  <tr className="border-b border-border bg-surface-muted/60 text-[11px] font-black text-text-muted">
                    <th className="border-l border-border px-2 py-3.5 text-center">ردیف</th>
                    <th className="border-l border-border px-3 py-3.5">نام ماده غذایی</th>
                    <th className="border-l border-border px-3 py-3.5 text-center">واحد مصرف</th>
                    <th className="border-l border-border px-2 py-3.5 text-center">کالری (۱۰۰g)</th>
                    <th className="border-l border-border px-2 py-3.5 text-center">پروتئین</th>
                    <th className="border-l border-border px-2 py-3.5 text-center">کربوهیدرات</th>
                    <th className="border-l border-border px-2 py-3.5 text-center">چربی</th>
                    <th className="border-l border-border px-2 py-3.5 text-center">فیبر</th>
                    <th className="border-l border-border px-2 py-3.5 text-center">وضعیت</th>
                    <th className="px-2 py-3.5 text-center">عملیات</th>
                  </tr>
                </thead>

                <tbody>
                  {grouped.map(([group, items]) => (
                    <React.Fragment key={group}>
                      <tr className="border-b border-border bg-surface-muted/30">
                        <td
                          colSpan={10}
                          className="px-4 py-2.5 text-[11px] font-black text-primary-900"
                        >
                          {CATEGORY_LABELS[group] || group} ({formatNumber(items.length)})
                        </td>
                      </tr>

                      {items.map((food) => (
                        <React.Fragment key={food.id}>
                          <tr
                            className={`border-b border-border transition-colors hover:bg-surface-muted/20 last:border-b-0 ${
                              isAdminView && !food.isActive ? "bg-surface-muted/50 opacity-60" : ""
                            }`}
                          >
                            {editingId === food.id ? (
                              <td colSpan={10} className="bg-primary-50/20 p-5">
                                <div className="space-y-4">
                                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                    <Field label="نام">
                                      <Input
                                        value={editForm.name}
                                        onChange={(e) =>
                                          setEditForm((c) => ({ ...c, name: e.target.value }))
                                        }
                                        autoFocus
                                      />
                                    </Field>

                                    <Field label="دسته">
                                      <select
                                        value={editForm.category}
                                        onChange={(e) =>
                                          setEditForm((c) => ({ ...c, category: e.target.value }))
                                        }
                                        className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs font-bold"
                                      >
                                        {CATEGORIES.map((c) => (
                                          <option key={c} value={c}>
                                            {CATEGORY_LABELS[c]}
                                          </option>
                                        ))}
                                      </select>
                                    </Field>

                                    <Field label="واحد پایه">
                                      <select
                                        value={editForm.baseUnit}
                                        onChange={(e) =>
                                          setEditForm((c) => ({
                                            ...c,
                                            baseUnit: e.target.value,
                                            servingUnit: e.target.value,
                                            servingBaseAmount: "1",
                                          }))
                                        }
                                        className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs font-bold"
                                      >
                                        {BASE_UNITS.map((u) => (
                                          <option key={u} value={u}>
                                            {BASE_UNIT_LABELS[u]}
                                          </option>
                                        ))}
                                      </select>
                                    </Field>

                                    <Field label="واحد مصرف">
                                      <select
                                        value={editForm.servingUnit}
                                        onChange={(e) => {
                                          const servingUnit = e.target.value;
                                          setEditForm((c) => ({
                                            ...c,
                                            servingUnit,
                                            servingBaseAmount:
                                              servingUnit === c.baseUnit ? "1" : c.servingBaseAmount,
                                          }));
                                        }}
                                        className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs font-bold"
                                      >
                                        {SERVING_UNITS.map((u) => (
                                          <option key={u} value={u}>
                                            {SERVING_UNIT_LABELS[u]}
                                          </option>
                                        ))}
                                      </select>
                                    </Field>
                                  </div>

                                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                                    <Field label="معادل واحد مصرف">
                                      <Input
                                        type="number"
                                        min="0.01"
                                        step="0.01"
                                        disabled={editForm.servingUnit === editForm.baseUnit}
                                        value={editForm.servingBaseAmount}
                                        onChange={(e) =>
                                          setEditForm((c) => ({
                                            ...c,
                                            servingBaseAmount: e.target.value,
                                          }))
                                        }
                                      />
                                    </Field>

                                    <NumberField
                                      label="کالری / ۱۰۰"
                                      value={editForm.calories}
                                      onChange={(value) =>
                                        setEditForm((c) => ({ ...c, calories: value }))
                                      }
                                    />

                                    <NumberField
                                      label="پروتئین / ۱۰۰"
                                      value={editForm.protein}
                                      onChange={(value) =>
                                        setEditForm((c) => ({ ...c, protein: value }))
                                      }
                                    />

                                    <NumberField
                                      label="کربوهیدرات / ۱۰۰"
                                      value={editForm.carbs}
                                      onChange={(value) =>
                                        setEditForm((c) => ({ ...c, carbs: value }))
                                      }
                                    />

                                    <NumberField
                                      label="چربی / ۱۰۰"
                                      value={editForm.fat}
                                      onChange={(value) =>
                                        setEditForm((c) => ({ ...c, fat: value }))
                                      }
                                    />
                                  </div>

                                  <div className="flex justify-end gap-2 border-t border-border/40 pt-3">
                                    <Button
                                      type="button"
                                      size="sm"
                                      loading={savingEdit}
                                      onClick={() => handleUpdate(food.id)}
                                    >
                                      ذخیره تغییرات
                                    </Button>

                                    <Button
                                      type="button"
                                      size="sm"
                                      variant="ghost"
                                      onClick={cancelEdit}
                                    >
                                      انصراف
                                    </Button>
                                  </div>
                                </div>
                              </td>
                            ) : (
                              <>
                                <td className="border-l border-border px-2 py-3 text-center text-xs font-bold text-text-muted">
                                  {formatNumber(rowNumbers.get(food.id))}
                                </td>

                                <td className="border-l border-border px-3 py-3">
                                  <div className="min-w-0">
                                    <p className="truncate text-xs font-bold text-foreground">
                                      {food.name}
                                    </p>
                                    <p className="mt-0.5 truncate text-[11px] text-text-muted">
                                      {CATEGORY_LABELS[food.category] || food.category}
                                    </p>
                                  </div>
                                </td>

                                <td className="border-l border-border px-3 py-3 text-center text-xs text-text-muted">
                                  {formatNumber(food.servingBaseAmount)}{" "}
                                  {BASE_UNIT_LABELS[food.baseUnit] || food.baseUnit}
                                </td>

                                <td className="border-l border-border px-2 py-3 text-center text-xs font-semibold text-foreground">
                                  {formatNumber(food.calories)}
                                </td>

                                <td className="border-l border-border px-2 py-3 text-center text-xs font-semibold text-foreground">
                                  {formatNumber(food.protein)}
                                </td>

                                <td className="border-l border-border px-2 py-3 text-center text-xs font-semibold text-foreground">
                                  {formatNumber(food.carbs)}
                                </td>

                                <td className="border-l border-border px-2 py-3 text-center text-xs font-semibold text-foreground">
                                  {formatNumber(food.fat)}
                                </td>

                                <td className="border-l border-border px-2 py-3 text-center text-xs font-semibold text-foreground">
                                  {formatNumber(food.fiber)}
                                </td>

                                <td className="border-l border-border px-2 py-3 text-center">
                                  <Badge variant={food.isActive ? "success" : "muted"}>
                                    {food.isActive ? "فعال" : "غیرفعال"}
                                  </Badge>
                                </td>

                                <td className="px-2 py-3">
                                  {isAdminView && (
                                    <div className="flex items-center justify-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => handleToggleActive(food)}
                                        disabled={busyId === food.id}
                                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-border text-text-muted transition hover:border-primary-500 hover:text-primary-800 disabled:opacity-40"
                                        title={food.isActive ? "غیرفعال کردن" : "فعال کردن"}
                                      >
                                        {food.isActive ? <X size={13} /> : <Check size={13} />}
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => startEdit(food)}
                                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-border text-text-muted transition hover:border-primary-500 hover:text-primary-800"
                                        title="ویرایش"
                                      >
                                        <Pencil size={13} />
                                      </button>

                                      <button
                                        type="button"
                                        onClick={() => handleDelete(food)}
                                        disabled={busyId === food.id}
                                        className="flex h-7 w-7 items-center justify-center rounded-lg border border-border text-text-muted transition hover:border-red-400 hover:text-red-600 disabled:opacity-40"
                                        title="حذف"
                                      >
                                        <Trash2 size={13} />
                                      </button>
                                    </div>
                                  )}
                                </td>
                              </>
                            )}
                          </tr>
                        </React.Fragment>
                      ))}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile / Tablet Cards */}
            <div className="lg:hidden divide-y divide-border">
              {grouped.map(([group, items]) => (
                <div key={group}>
                  <div className="bg-surface-muted/50 px-4 py-2 text-[11px] font-black text-primary-900">
                    {CATEGORY_LABELS[group] || group} ({formatNumber(items.length)})
                  </div>

                  {items.map((food) => (
                    <div
                      key={food.id}
                      className={`p-4 transition-colors ${
                        isAdminView && !food.isActive ? "bg-surface-muted/40 opacity-60" : ""
                      }`}
                    >
                      {editingId === food.id ? (
                        <div className="space-y-4 rounded-xl border border-primary-200 bg-surface p-4">
                          <div className="grid gap-3 sm:grid-cols-2">
                            <Field label="نام">
                              <Input
                                value={editForm.name}
                                onChange={(e) =>
                                  setEditForm((c) => ({ ...c, name: e.target.value }))
                                }
                                autoFocus
                              />
                            </Field>

                            <Field label="دسته">
                              <select
                                value={editForm.category}
                                onChange={(e) =>
                                  setEditForm((c) => ({ ...c, category: e.target.value }))
                                }
                                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs font-bold"
                              >
                                {CATEGORIES.map((c) => (
                                  <option key={c} value={c}>
                                    {CATEGORY_LABELS[c]}
                                  </option>
                                ))}
                              </select>
                            </Field>

                            <Field label="واحد پایه">
                              <select
                                value={editForm.baseUnit}
                                onChange={(e) =>
                                  setEditForm((c) => ({
                                    ...c,
                                    baseUnit: e.target.value,
                                    servingUnit: e.target.value,
                                    servingBaseAmount: "1",
                                  }))
                                }
                                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs font-bold"
                              >
                                {BASE_UNITS.map((u) => (
                                  <option key={u} value={u}>
                                    {BASE_UNIT_LABELS[u]}
                                  </option>
                                ))}
                              </select>
                            </Field>

                            <Field label="واحد مصرف">
                              <select
                                value={editForm.servingUnit}
                                onChange={(e) => {
                                  const servingUnit = e.target.value;
                                  setEditForm((c) => ({
                                    ...c,
                                    servingUnit,
                                    servingBaseAmount:
                                      servingUnit === c.baseUnit ? "1" : c.servingBaseAmount,
                                  }));
                                }}
                                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs font-bold"
                              >
                                {SERVING_UNITS.map((u) => (
                                  <option key={u} value={u}>
                                    {SERVING_UNIT_LABELS[u]}
                                  </option>
                                ))}
                              </select>
                            </Field>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <Field label="معادل واحد مصرف">
                              <Input
                                type="number"
                                min="0.01"
                                step="0.01"
                                disabled={editForm.servingUnit === editForm.baseUnit}
                                value={editForm.servingBaseAmount}
                                onChange={(e) =>
                                  setEditForm((c) => ({
                                    ...c,
                                    servingBaseAmount: e.target.value,
                                  }))
                                }
                              />
                            </Field>

                            <NumberField
                              label="کالری / ۱۰۰"
                              value={editForm.calories}
                              onChange={(value) =>
                                setEditForm((c) => ({ ...c, calories: value }))
                              }
                            />

                            <NumberField
                              label="پروتئین / ۱۰۰"
                              value={editForm.protein}
                              onChange={(value) =>
                                setEditForm((c) => ({ ...c, protein: value }))
                              }
                            />

                            <NumberField
                              label="کربوهیدرات / ۱۰۰"
                              value={editForm.carbs}
                              onChange={(value) =>
                                setEditForm((c) => ({ ...c, carbs: value }))
                              }
                            />

                            <NumberField
                              label="چربی / ۱۰۰"
                              value={editForm.fat}
                              onChange={(value) =>
                                setEditForm((c) => ({ ...c, fat: value }))
                              }
                            />
                          </div>

                          <div className="flex justify-end gap-2 border-t border-border/40 pt-3">
                            <Button
                              type="button"
                              size="sm"
                              loading={savingEdit}
                              onClick={() => handleUpdate(food.id)}
                            >
                              ذخیره
                            </Button>
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              onClick={cancelEdit}
                            >
                              انصراف
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex flex-col gap-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-sm font-bold text-foreground">
                                {food.name}
                              </p>
                              <p className="mt-0.5 text-xs text-text-muted">
                                {CATEGORY_LABELS[food.category] || food.category} · هر{" "}
                                {SERVING_UNIT_LABELS[food.servingUnit] || food.servingUnit} ={" "}
                                {formatNumber(food.servingBaseAmount)}{" "}
                                {BASE_UNIT_LABELS[food.baseUnit] || food.baseUnit}
                              </p>
                            </div>
                            <Badge variant={food.isActive ? "success" : "muted"}>
                              {food.isActive ? "فعال" : "غیرفعال"}
                            </Badge>
                          </div>

                          <div className="grid grid-cols-4 gap-2 rounded-xl bg-surface-muted/40 p-2 text-center text-xs font-semibold">
                            <div>
                              <span className="block text-[10px] text-text-muted">کالری</span>
                              <span>{formatNumber(food.calories)}</span>
                            </div>
                            <div>
                              <span className="block text-[10px] text-text-muted">پروتئین</span>
                              <span>{formatNumber(food.protein)}g</span>
                            </div>
                            <div>
                              <span className="block text-[10px] text-text-muted">کربوهیدرات</span>
                              <span>{formatNumber(food.carbs)}g</span>
                            </div>
                            <div>
                              <span className="block text-[10px] text-text-muted">چربی</span>
                              <span>{formatNumber(food.fat)}g</span>
                            </div>
                          </div>

                          {isAdminView && (
                            <div className="flex items-center justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => handleToggleActive(food)}
                                disabled={busyId === food.id}
                                className="rounded-lg border border-border px-2.5 py-1 text-xs font-semibold text-text-muted transition hover:border-primary-500 hover:text-primary-800 disabled:opacity-40"
                              >
                                {food.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}
                              </button>

                              <button
                                type="button"
                                onClick={() => startEdit(food)}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-text-muted transition hover:border-primary-500 hover:text-primary-800"
                                aria-label="ویرایش"
                              >
                                <Pencil size={14} />
                              </button>

                              <button
                                type="button"
                                onClick={() => handleDelete(food)}
                                disabled={busyId === food.id}
                                className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-text-muted transition hover:border-red-400 hover:text-red-600 disabled:opacity-40"
                                aria-label="حذف"
                              >
                                <Trash2 size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
