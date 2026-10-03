"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ClipboardList, Check } from "lucide-react";
import { Alert, Segmented, Select, Input, Textarea } from "@/components/ui";
import { toEnglishDigits, formatPersianNumber } from "@/lib/formatters";

/* ============================================================
   خرید مستقل برنامه (بدون کلاس)
   شاگردی که فقط برنامه‌ی تمرینی یا غذایی می‌خواهد. قیمت پیش‌فرض را خود مربی
   تعیین کرده و اینجا قابل تغییر است. مبلغ و سهم مربی را سرور حساب می‌کند.
============================================================ */

const METHOD_OPTIONS = [
  { value: "CASH", label: "نقدی" },
  { value: "POS", label: "کارتخوان" },
  { value: "ONLINE", label: "آنلاین" },
];

function parsePrice(value) {
  const raw = toEnglishDigits(String(value ?? ""))
    .replace(/[,٬\s]/g, "")
    .trim();
  if (raw === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export default function PlanPurchaseCard({ memberId }) {
  const router = useRouter();

  const [open, setOpen] = useState(false);
  const [coaches, setCoaches] = useState([]);
  const [coachId, setCoachId] = useState("");

  const [workoutOn, setWorkoutOn] = useState(false);
  const [workoutPrice, setWorkoutPrice] = useState("");
  const [nutritionOn, setNutritionOn] = useState(false);
  const [nutritionPrice, setNutritionPrice] = useState("");

  const [validityDays, setValidityDays] = useState("30");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [note, setNote] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // فهرست مربیان فقط وقتی کارت باز شد گرفته می‌شود
  useEffect(() => {
    if (!open || coaches.length > 0) return;
    let cancelled = false;

    fetch("/api/coaches", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        const list = Array.isArray(data) ? data : data.coaches || [];
        setCoaches(list);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [open, coaches.length]);

  const selectedCoach = useMemo(
    () => coaches.find((c) => String(c.id) === String(coachId)) || null,
    [coaches, coachId]
  );

  // با تغییر مربی، قیمت پیش‌فرض همان مربی جایگزین می‌شود
  function pickCoach(value) {
    setCoachId(value);
    setMessage("");
    setError("");
    const coach = coaches.find((c) => String(c.id) === String(value));
    setWorkoutPrice(coach?.workoutPlanPrice != null ? String(coach.workoutPlanPrice) : "");
    setNutritionPrice(coach?.nutritionPlanPrice != null ? String(coach.nutritionPlanPrice) : "");
  }

  const plans = [
    workoutOn && { type: "WORKOUT_PLAN", label: "برنامه تمرینی", price: parsePrice(workoutPrice) },
    nutritionOn && { type: "NUTRITION_PLAN", label: "برنامه غذایی", price: parsePrice(nutritionPrice) },
  ].filter(Boolean);

  const total = plans.reduce((sum, p) => sum + (p.price || 0), 0);

  async function submit(event) {
    event.preventDefault();
    setMessage("");
    setError("");

    if (!coachId) return setError("مربی را انتخاب کنید.");
    if (plans.length === 0) return setError("حداقل یک برنامه را انتخاب کنید.");
    for (const plan of plans) {
      if (!plan.price) return setError(`قیمت ${plan.label} را به‌صورت عدد صحیح (تومان) وارد کنید.`);
    }

    const days = Number(toEnglishDigits(validityDays));
    if (!Number.isInteger(days) || days < 1 || days > 365) {
      return setError("مدت اعتبار باید بین ۱ تا ۳۶۵ روز باشد.");
    }

    setLoading(true);

    try {
      const res = await fetch("/api/tuitions/plan-only", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: Number(memberId),
          coachId: Number(coachId),
          plans: plans.map((p) => ({ type: p.type, price: p.price })),
          validityDays: days,
          paymentMethod,
          note: note.trim() || null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "ثبت خرید برنامه انجام نشد.");

      setMessage(
        "خرید برنامه ثبت شد. حالا می‌توانید برنامه را از بخش «برنامه‌های تمرینی / غذایی» به این شاگرد اختصاص دهید."
      );
      setWorkoutOn(false);
      setNutritionOn(false);
      setNote("");
      router.refresh();
    } catch (err) {
      setError(err.message || "ثبت خرید برنامه انجام نشد.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="mt-6 rounded-2xl border border-border bg-surface shadow-sm" dir="rtl">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className="flex w-full items-center justify-between gap-3 px-5 py-4 text-right"
        aria-expanded={open}
      >
        <span className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">
            <ClipboardList size={18} />
          </span>
          <span>
            <span className="block text-sm font-extrabold text-text">خرید مستقل برنامه (بدون کلاس)</span>
            <span className="block text-[11px] font-medium text-text-muted">
              برای شاگردی که فقط برنامه‌ی تمرینی یا غذایی می‌خواهد
            </span>
          </span>
        </span>
        <span className="text-xs font-bold text-primary-700">{open ? "بستن" : "باز کردن"}</span>
      </button>

      {open && (
        <form onSubmit={submit} className="space-y-4 border-t border-border-soft p-5">
          {message && <Alert variant="success">{message}</Alert>}
          {error && <Alert variant="danger">{error}</Alert>}

          <div>
            <label className="mb-1.5 block text-xs font-bold text-text-secondary">مربی</label>
            <Select value={coachId} onChange={(e) => pickCoach(e.target.value)} disabled={loading}>
              <option value="">انتخاب مربی</option>
              {coaches.map((coach) => (
                <option key={coach.id} value={coach.id}>
                  {coach.firstname} {coach.lastname}
                </option>
              ))}
            </Select>
            {selectedCoach && selectedCoach.workoutPlanPrice == null && selectedCoach.nutritionPlanPrice == null && (
              <p className="mt-1.5 text-[11px] font-medium text-text-muted">
                این مربی هنوز قیمتی برای برنامه‌ها ثبت نکرده؛ قیمت را دستی وارد کنید یا در پروفایل مربی تعریف کنید.
              </p>
            )}
          </div>

          <div className="space-y-3">
            {[
              { key: "w", label: "برنامه تمرینی", on: workoutOn, setOn: setWorkoutOn, price: workoutPrice, setPrice: setWorkoutPrice },
              { key: "n", label: "برنامه غذایی", on: nutritionOn, setOn: setNutritionOn, price: nutritionPrice, setPrice: setNutritionPrice },
            ].map((row) => (
              <div key={row.key} className="flex flex-wrap items-center gap-3">
                <label className="flex min-w-36 items-center gap-2 text-xs font-bold text-text-secondary">
                  <input
                    type="checkbox"
                    checked={row.on}
                    disabled={loading}
                    onChange={(e) => {
                      row.setOn(e.target.checked);
                      setMessage("");
                      setError("");
                    }}
                    className="h-4 w-4 rounded border-border accent-primary-700"
                  />
                  {row.label}
                </label>

                {row.on && (
                  <div className="flex items-center gap-2">
                    <div className="w-40">
                      <Input
                        dir="ltr"
                        inputMode="numeric"
                        value={row.price}
                        disabled={loading}
                        onChange={(e) => row.setPrice(e.target.value)}
                        placeholder="قیمت"
                        aria-label={`قیمت ${row.label}`}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-text-muted">تومان</span>
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-bold text-text-secondary">مدت اعتبار (روز)</label>
              <Input
                dir="ltr"
                inputMode="numeric"
                value={validityDays}
                disabled={loading}
                onChange={(e) => setValidityDays(e.target.value)}
              />
              <p className="mt-1 text-[11px] font-medium text-text-muted">
                در این مدت می‌توان برنامه را به شاگرد اختصاص داد.
              </p>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-bold text-text-secondary">روش پرداخت</label>
              <Segmented
                name="plan-payment-method"
                value={paymentMethod}
                onChange={setPaymentMethod}
                options={METHOD_OPTIONS}
                disabled={loading}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-text-secondary">توضیح (اختیاری)</label>
            <Textarea value={note} disabled={loading} onChange={(e) => setNote(e.target.value)} rows={2} />
          </div>

          <div className="flex items-center justify-between rounded-xl bg-primary-50 px-4 py-3 text-sm font-extrabold text-primary-950">
            <span>جمع کل</span>
            <span className="t-num">{formatPersianNumber(total)} تومان</span>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 items-center gap-2 rounded-xl bg-primary-700 px-5 text-sm font-extrabold text-white transition hover:bg-primary-800 disabled:opacity-60"
          >
            <Check size={17} />
            {loading ? "در حال ثبت..." : `ثبت خرید${total > 0 ? ` — ${formatPersianNumber(total)} تومان` : ""}`}
          </button>
        </form>
      )}
    </section>
  );
}
