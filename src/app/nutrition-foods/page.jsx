"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Check,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import {
  Alert,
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
function formatNumber(value, maximumFractionDigits = 2) {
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
      setNotice(data.message || `«${data.name}» ثبت شد.`);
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

      setNotice("با موفقیت ویرایش شد.");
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

      setNotice(food.isActive ? "غیرفعال شد." : "فعال شد.");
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

      setNotice(data.message || "انجام شد.");
      loadFoods();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusyId(null);
    }
  }

  async function handleDelete(food) {
    const confirmed = window.confirm(
      `آیا از حذف «${food.name}» از بانک غذا مطمئن هستید؟`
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

      setNotice(`«${food.name}» حذف شد.`);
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

  return (
    <div dir="rtl" className="mx-auto max-w-6xl space-y-6">
      <SectionHeader
        eyebrow="NUTRITION LIBRARY"
        title="بانک غذا"
        description="بانک آماده مواد غذایی که در برنامه‌های تغذیه قابل انتخاب است. برای هر ماده، واحد پایه و واحد مصرف و اطلاعات تغذیه‌ای ثبت می‌شود."
      />

      {error && <Alert variant="danger">{error}</Alert>}
      {notice && <Alert variant="success">{notice}</Alert>}

      {!isAdminView && !loading && (
        <Alert variant="info">
          ماده‌ای که مربی اضافه می‌کند بلافاصله برای برنامه خودش قابل استفاده است، ولی تا تأیید مدیر وارد بانک سراسری نمی‌شود.
        </Alert>
      )}

      <Card>
        <h2 className="mb-4 flex items-center gap-2 text-sm font-black text-text">
          <Plus size={16} />
          افزودن ماده غذایی جدید
        </h2>

        <form onSubmit={handleCreate} className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label="نام ماده غذایی" required>
              <Input
                value={form.name}
                onChange={(e) => setForm((c) => ({ ...c, name: e.target.value }))}
                placeholder="مثلاً سینه مرغ گریل‌شده"
              />
            </Field>

            <Field label="دسته">
              <select
                value={form.category}
                onChange={(e) => setForm((c) => ({ ...c, category: e.target.value }))}
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold outline-none focus:border-primary-500"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
                ))}
              </select>
            </Field>

            <Field label="واحد پایه">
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
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold outline-none focus:border-primary-500"
              >
                {BASE_UNITS.map((unit) => (
                  <option key={unit} value={unit}>{BASE_UNIT_LABELS[unit]}</option>
                ))}
              </select>
            </Field>

            <Field label="واحد مصرف پیش‌فرض">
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
                className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold outline-none focus:border-primary-500"
              >
                {SERVING_UNITS.map((unit) => (
                  <option key={unit} value={unit}>{SERVING_UNIT_LABELS[unit]}</option>
                ))}
              </select>
            </Field>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <Field label={`معادل هر واحد مصرف (${BASE_UNIT_LABELS[form.baseUnit]})`}>
              <Input
                type="number"
                min="0.01"
                step="0.01"
                value={form.servingBaseAmount}
                disabled={form.servingUnit === form.baseUnit}
                onChange={(e) => setForm((c) => ({ ...c, servingBaseAmount: e.target.value }))}
              />
            </Field>

            <NumberField label={`کالری / 100 ${BASE_UNIT_LABELS[form.baseUnit]}`} value={form.calories} onChange={(value) => setForm((c) => ({ ...c, calories: value }))} step="0.1" />
            <NumberField label={`پروتئین / 100 ${BASE_UNIT_LABELS[form.baseUnit]} (g)`} value={form.protein} onChange={(value) => setForm((c) => ({ ...c, protein: value }))} />
            <NumberField label={`کربوهیدرات / 100 ${BASE_UNIT_LABELS[form.baseUnit]} (g)`} value={form.carbs} onChange={(value) => setForm((c) => ({ ...c, carbs: value }))} />
            <NumberField label={`چربی / 100 ${BASE_UNIT_LABELS[form.baseUnit]} (g)`} value={form.fat} onChange={(value) => setForm((c) => ({ ...c, fat: value }))} />
            <NumberField label={`فیبر / 100 ${BASE_UNIT_LABELS[form.baseUnit]} (g)`} value={form.fiber} onChange={(value) => setForm((c) => ({ ...c, fiber: value }))} />
          </div>

          <p className="text-xs font-bold text-text-muted">
            اطلاعات تغذیه‌ای بر اساس ۱۰۰ واحد پایه ثبت می‌شود؛ مثلاً ۱۰۰ گرم یا ۱۰۰ میلی‌لیتر.
          </p>

          <div className="flex justify-end">
            <Button type="submit" loading={creating} icon={<Plus size={16} />}>
              افزودن به بانک غذا
            </Button>
          </div>
        </form>
      </Card>

      {isAdminView && pending.length > 0 && (
        <Card>
          <h2 className="mb-4 text-sm font-black text-text">در انتظار تأیید ({pending.length})</h2>
          <div className="space-y-3">
            {pending.map((food) => (
              <div key={food.id} className="flex flex-col gap-3 rounded-xl border border-warning-200 bg-warning-50/40 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <p className="text-sm font-black text-text">{food.name}</p>
                  <p className="text-[11px] font-bold text-text-muted">
                    {CATEGORY_LABELS[food.category]} · {food.baseUnit === "GRAM" ? "گرم" : "میلی‌لیتر"} · ثبت‌شده توسط {food.createdBy?.username || "مربی"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Button type="button" size="sm" loading={busyId === food.id} icon={<Check size={14} />} onClick={() => handleApprove(food, "APPROVE")}>تأیید</Button>
                  <Button type="button" size="sm" variant="danger" disabled={busyId === food.id} icon={<X size={14} />} onClick={() => handleApprove(food, "REJECT")}>رد</Button>
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Card>
        <div className="grid gap-4 sm:grid-cols-[1fr_180px]">
          <div className="relative">
            <Search size={17} className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted" />
            <Input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="جستجوی نام ماده غذایی..." className="pr-10" />
            {search && (
              <button type="button" onClick={() => setSearch("")} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted hover:text-danger" aria-label="پاک کردن جستجو">
                <X size={16} />
              </button>
            )}
          </div>
          <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)} className="w-full rounded-2xl border border-border bg-white px-4 py-3.5 text-sm font-bold outline-none focus:border-primary-600">
            <option value="">همه دسته‌ها</option>
            {CATEGORIES.map((c) => <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>)}
          </select>
        </div>
        <p className="mt-3 text-xs font-bold text-text-muted">
          {loading ? "در حال دریافت..." : `${approved.length} ماده غذایی`}
        </p>
      </Card>
 <Card padding="p-0">
  {loading ? (
    <div className="py-14 text-center text-sm font-bold text-text-muted">
      در حال دریافت اطلاعات...
    </div>
  ) : approved.length === 0 ? (
    <div className="py-14 text-center text-sm font-bold text-text-muted">
      ماده‌ای پیدا نشد.
    </div>
  ) : (
    <>
      {/* Desktop */}
      <div className="hidden lg:block">
        <div className="overflow-hidden rounded-2xl">
          <table className="w-full table-fixed border-collapse text-right">
            <colgroup>
              <col className="w-[5%]" />
              <col className="w-[21%]" />
              <col className="w-[11%]" />
              <col className="w-[9%]" />
              <col className="w-[10%]" />
              <col className="w-[10%]" />
              <col className="w-[9%]" />
              <col className="w-[9%]" />
              <col className="w-[7%]" />
              <col className="w-[9%]" />
            </colgroup>

            <thead>
              <tr className="border-b border-border bg-surface/70 text-[11px] font-black text-text-muted">
                <th className="border-l border-border px-2 py-3 text-center">
                  ردیف
                </th>
                <th className="border-l border-border px-3 py-3">
                  نام ماده غذایی
                </th>
                <th className="border-l border-border px-3 py-3">
                  مقدار مرجع
                </th>
                <th className="border-l border-border px-2 py-3 text-center">
                  کالری
                </th>
                <th className="border-l border-border px-2 py-3 text-center">
                  پروتئین (g)
                </th>
                <th className="border-l border-border px-2 py-3 text-center">
                  کربوهیدرات (g)
                </th>
                <th className="border-l border-border px-2 py-3 text-center">
                  چربی (g)
                </th>
                <th className="border-l border-border px-2 py-3 text-center">
                  فیبر (g)
                </th>
                <th className="border-l border-border px-2 py-3 text-center">
                  وضعیت
                </th>
                <th className="px-2 py-3 text-center">
                  عملیات
                </th>
              </tr>
            </thead>

            <tbody>
              {grouped.map(([group, items]) => (
                <React.Fragment key={group}>
                  <tr className="border-b border-border bg-surface/40">
                    <td
                      colSpan={10}
                      className="px-4 py-2.5 text-[11px] font-black text-text-muted"
                    >
                      {CATEGORY_LABELS[group] || group} ({items.length})
                    </td>
                  </tr>

                  {items.map((food) => (
                    <React.Fragment key={food.id}>
                      <tr
                        className={`border-b border-border last:border-b-0 ${
                          isAdminView && !food.isActive ? "opacity-50" : ""
                        }`}
                      >
                        {editingId === food.id ? (
                          <td colSpan={10} className="px-4 py-4">
                            <div className="space-y-4">
                              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                <Field label="نام">
                                  <Input
                                    value={editForm.name}
                                    onChange={(e) =>
                                      setEditForm((c) => ({
                                        ...c,
                                        name: e.target.value,
                                      }))
                                    }
                                    autoFocus
                                  />
                                </Field>

                                <Field label="دسته">
                                  <select
                                    value={editForm.category}
                                    onChange={(e) =>
                                      setEditForm((c) => ({
                                        ...c,
                                        category: e.target.value,
                                      }))
                                    }
                                    className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold"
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
                                    className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold"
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
                                          servingUnit === c.baseUnit
                                            ? "1"
                                            : c.servingBaseAmount,
                                      }));
                                    }}
                                    className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold"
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
                                <Field label="معادل واحد">
                                  <Input
                                    type="number"
                                    min="0.01"
                                    step="0.01"
                                    disabled={
                                      editForm.servingUnit ===
                                      editForm.baseUnit
                                    }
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
                                  label="کالری / 100"
                                  value={editForm.calories}
                                  onChange={(value) =>
                                    setEditForm((c) => ({
                                      ...c,
                                      calories: value,
                                    }))
                                  }
                                />

                                <NumberField
                                  label="پروتئین / 100"
                                  value={editForm.protein}
                                  onChange={(value) =>
                                    setEditForm((c) => ({
                                      ...c,
                                      protein: value,
                                    }))
                                  }
                                />

                                <NumberField
                                  label="کربوهیدرات / 100"
                                  value={editForm.carbs}
                                  onChange={(value) =>
                                    setEditForm((c) => ({
                                      ...c,
                                      carbs: value,
                                    }))
                                  }
                                />

                                <NumberField
                                  label="چربی / 100"
                                  value={editForm.fat}
                                  onChange={(value) =>
                                    setEditForm((c) => ({
                                      ...c,
                                      fat: value,
                                    }))
                                  }
                                />
                              </div>

                              <div className="flex flex-wrap justify-end gap-2">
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
                          </td>
                        ) : (
                          <>
                            <td className="border-l border-border px-2 py-3 text-center text-xs font-bold text-text-muted">
                              {rowNumbers.get(food.id)}
                            </td>

                            <td className="border-l border-border px-3 py-3">
                              <div className="min-w-0">
                                <p className="truncate text-sm font-bold text-text">
                                  {food.name}
                                </p>

                                <p className="mt-0.5 truncate text-[10px] font-bold text-text-muted">
                                  {CATEGORY_LABELS[food.category] ||
                                    food.category}
                                </p>
                              </div>
                            </td>

                            <td className="border-l border-border px-3 py-3 text-center text-xs font-bold text-text-muted">
                              {food.servingBaseAmount}{" "}
                              {BASE_UNIT_LABELS[food.baseUnit] ||
                                food.baseUnit}
                            </td>

                            <td className="border-l border-border px-2 py-3 text-center text-xs font-bold text-text">
                              {food.calories ?? "—"}
                            </td>

                            <td className="border-l border-border px-2 py-3 text-center text-xs font-bold text-text">
                              {food.protein ?? "—"}
                            </td>

                            <td className="border-l border-border px-2 py-3 text-center text-xs font-bold text-text">
                              {food.carbs ?? "—"}
                            </td>

                            <td className="border-l border-border px-2 py-3 text-center text-xs font-bold text-text">
                              {food.fat ?? "—"}
                            </td>

                            <td className="border-l border-border px-2 py-3 text-center text-xs font-bold text-text">
                              {food.fiber ?? "—"}
                            </td>

                            <td className="border-l border-border px-2 py-3 text-center">
                              <span
                                className={`inline-flex rounded-lg px-2 py-1 text-[10px] font-black ${
                                  food.isActive
                                    ? "bg-success-50 text-success-700"
                                    : "bg-neutral-100 text-text-muted"
                                }`}
                              >
                                {food.isActive ? "فعال" : "غیرفعال"}
                              </span>
                            </td>

                            <td className="px-2 py-3">
                              {isAdminView && (
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleToggleActive(food)}
                                    disabled={busyId === food.id}
                                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-text-muted hover:border-primary-300 hover:text-primary-700 disabled:opacity-40"
                                    aria-label={
                                      food.isActive
                                        ? "غیرفعال کردن"
                                        : "فعال کردن"
                                    }
                                    title={
                                      food.isActive
                                        ? "غیرفعال کردن"
                                        : "فعال کردن"
                                    }
                                  >
                                    {food.isActive ? (
                                      <X size={14} />
                                    ) : (
                                      <Check size={14} />
                                    )}
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => startEdit(food)}
                                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-text-muted hover:border-primary-300 hover:text-primary-700"
                                    aria-label="ویرایش"
                                    title="ویرایش"
                                  >
                                    <Pencil size={14} />
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleDelete(food)}
                                    disabled={busyId === food.id}
                                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-border text-text-muted hover:border-danger/30 hover:text-danger disabled:opacity-40"
                                    aria-label="حذف"
                                    title="حذف"
                                  >
                                    <Trash2 size={14} />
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
      </div>

      {/* Mobile / Tablet */}
      <div className="lg:hidden divide-y divide-border">
        {grouped.map(([group, items]) => (
          <div key={group}>
            <div className="bg-surface/60 px-5 py-2 text-[11px] font-black text-text-muted">
              {CATEGORY_LABELS[group] || group} ({items.length})
            </div>

            {items.map((food) => (
              <div
                key={food.id}
                className={`flex flex-col gap-3 px-5 py-4 ${
                  isAdminView && !food.isActive ? "opacity-50" : ""
                }`}
              >
                {editingId === food.id ? (
                  <div className="space-y-4">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field label="نام">
                        <Input
                          value={editForm.name}
                          onChange={(e) =>
                            setEditForm((c) => ({
                              ...c,
                              name: e.target.value,
                            }))
                          }
                          autoFocus
                        />
                      </Field>

                      <Field label="دسته">
                        <select
                          value={editForm.category}
                          onChange={(e) =>
                            setEditForm((c) => ({
                              ...c,
                              category: e.target.value,
                            }))
                          }
                          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold"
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
                          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold"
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
                                servingUnit === c.baseUnit
                                  ? "1"
                                  : c.servingBaseAmount,
                            }));
                          }}
                          className="w-full rounded-xl border border-border bg-background px-3 py-2.5 text-sm font-bold"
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
                      <Field label="معادل واحد">
                        <Input
                          type="number"
                          min="0.01"
                          step="0.01"
                          disabled={
                            editForm.servingUnit === editForm.baseUnit
                          }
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
                        label="کالری / 100"
                        value={editForm.calories}
                        onChange={(value) =>
                          setEditForm((c) => ({
                            ...c,
                            calories: value,
                          }))
                        }
                      />

                      <NumberField
                        label="پروتئین / 100"
                        value={editForm.protein}
                        onChange={(value) =>
                          setEditForm((c) => ({
                            ...c,
                            protein: value,
                          }))
                        }
                      />

                      <NumberField
                        label="کربوهیدرات / 100"
                        value={editForm.carbs}
                        onChange={(value) =>
                          setEditForm((c) => ({
                            ...c,
                            carbs: value,
                          }))
                        }
                      />

                      <NumberField
                        label="چربی / 100"
                        value={editForm.fat}
                        onChange={(value) =>
                          setEditForm((c) => ({
                            ...c,
                            fat: value,
                          }))
                        }
                      />
                    </div>

                    <div className="flex flex-wrap justify-end gap-2">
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
                    <div>
                      <p className="text-sm font-bold text-text">
                        {food.name}
                      </p>

                      <p className="text-[11px] font-bold text-text-muted">
                        {CATEGORY_LABELS[food.category] || food.category} · هر{" "}
                        {SERVING_UNIT_LABELS[food.servingUnit] ||
                          food.servingUnit}{" "}
                        = {food.servingBaseAmount}{" "}
                        {BASE_UNIT_LABELS[food.baseUnit] || food.baseUnit}
                        {isAdminView && !food.isActive ? " · غیرفعال" : ""}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3 text-[11px] font-bold text-text-muted">
                      <span>{food.calories ?? "—"} kcal / 100</span>
                      <span>P {food.protein ?? "—"}g</span>
                      <span>C {food.carbs ?? "—"}g</span>
                      <span>F {food.fat ?? "—"}g</span>

                      {isAdminView && (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => handleToggleActive(food)}
                            disabled={busyId === food.id}
                            className="rounded-xl border border-border px-3 py-1.5 text-[11px] font-bold text-text-muted hover:border-primary-300 hover:text-primary-700 disabled:opacity-40"
                          >
                            {food.isActive
                              ? "غیرفعال کردن"
                              : "فعال کردن"}
                          </button>

                          <button
                            type="button"
                            onClick={() => startEdit(food)}
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border text-text-muted hover:border-primary-300 hover:text-primary-700"
                            aria-label="ویرایش"
                          >
                            <Pencil size={15} />
                          </button>

                          <button
                            type="button"
                            onClick={() => handleDelete(food)}
                            disabled={busyId === food.id}
                            className="flex h-9 w-9 items-center justify-center rounded-xl border border-border text-text-muted hover:border-danger/30 hover:text-danger disabled:opacity-40"
                            aria-label="حذف"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      )}
                    </div>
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
