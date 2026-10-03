"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check } from "lucide-react";
import { Alert, Segmented, Select, Input, Textarea } from "@/components/ui";
import { toEnglishDigits, formatPersianNumber } from "@/lib/formatters";
import { resolvePlanPrice } from "@/lib/plans/pricing";

/* ============================================================
   فرم فروش برنامه (بدون کلاس) — تنها فرمِ فروش برنامه در کل پنل.
   هم در پرونده‌ی شاگرد (تب مالی) و هم در صفحه‌ی «فروش برنامه» استفاده می‌شود،
   و هر دو به یک API می‌روند: POST /api/tuitions/plan-only

   قیمت: ۱) قیمت خودِ برنامه (قالب)  ۲) قیمت پیش‌فرض مربی  ۳) مبلغ دستی (قابل تغییر؛ ۰ = رایگان)
   مبلغ و سهم مربی را سرور حساب می‌کند.
============================================================ */

const METHOD_OPTIONS = [
  { value: "CASH", label: "نقدی" },
  { value: "POS", label: "کارتخوان" },
  { value: "ONLINE", label: "آنلاین" },
];

const DURATION_LABELS = { WEEKLY: "هفتگی", THIRTY_DAYS: "۳۰ روزه" };

const ROWS = [
  {
    key: "workout",
    type: "WORKOUT_PLAN",
    label: "برنامه تمرینی",
    coachPriceKey: "workoutPlanPrice",
    assignPath: "workout-plans",
  },
  {
    key: "nutrition",
    type: "NUTRITION_PLAN",
    label: "برنامه غذایی",
    coachPriceKey: "nutritionPlanPrice",
    assignPath: "nutrition-plans",
  },
];

const EMPTY_ROWS = {
  workout: { on: false, template: "", price: "" },
  nutrition: { on: false, template: "", price: "" },
};

/** مبلغ تایپ‌شده → عدد صحیح ≥ ۰ ؛ خالی/نامعتبر → null  (۰ یعنی رایگان) */
function parsePrice(value) {
  const raw = toEnglishDigits(String(value ?? ""))
    .replace(/[,٬\s]/g, "")
    .trim();
  if (raw === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : null;
}

function priceText(value) {
  return value === 0 ? "رایگان" : `${formatPersianNumber(value)} تومان`;
}

// برچسب هر گزینه‌ی لیست: عنوان — مشخصات — قیمت — (اگر مال مربی دیگری است) سازنده
function templateLabel(kind, t) {
  const meta =
    kind === "workout"
      ? t.daysPerWeek
        ? `${formatPersianNumber(t.daysPerWeek)} روز در هفته`
        : null
      : DURATION_LABELS[t.duration] || null;
  const price = t.isFree ? "رایگان" : t.price != null ? priceText(t.price) : null;
  const owner = t.own ? null : `عمومی · ${t.ownerName || "مربی دیگر"}`;
  return [t.title, meta, price, owner].filter(Boolean).join(" — ");
}

/**
 * @param {object}   props
 * @param {number|string} props.memberId  شاگردی که برنامه برایش خریده می‌شود
 * @param {(result: object) => void} [props.onSuccess]  بعد از ثبت موفق (مثلاً برای به‌روزرسانی تاریخچه)
 */
export default function PlanSaleForm({ memberId, onSuccess }) {
  const router = useRouter();

  const [coaches, setCoaches] = useState([]);
  const [coachId, setCoachId] = useState("");

  const [rows, setRows] = useState(EMPTY_ROWS);

  // قالب‌های (برنامه‌های) مربیِ انتخاب‌شده
  const [templates, setTemplates] = useState({ workout: [], nutrition: [] });
  const [templatesLoading, setTemplatesLoading] = useState(false);

  // نتیجه‌ی آخرین خرید (برای دکمه‌ی اختصاص برنامه)
  const [purchased, setPurchased] = useState([]);

  const [validityDays, setValidityDays] = useState("30");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [note, setNote] = useState("");

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // فهرست مربیان یک بار هنگام نمایش فرم گرفته می‌شود
  useEffect(() => {
    let cancelled = false;

    fetch("/api/coaches", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setCoaches(Array.isArray(data) ? data : data.coaches || []);
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, []);

  // با عوض شدن شاگرد (صفحه‌ی فروش مستقل)، فرم از اول شروع می‌شود
  useEffect(() => {
    setRows(EMPTY_ROWS);
    setPurchased([]);
    setMessage("");
    setError("");
  }, [memberId]);

  const selectedCoach = useMemo(
    () => coaches.find((c) => String(c.id) === String(coachId)) || null,
    [coaches, coachId]
  );

  function patchRow(key, patch) {
    setRows((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));
  }

  function clearFeedback() {
    setMessage("");
    setError("");
  }

  // با تغییر مربی: لیست برنامه‌ها عوض می‌شود و قیمت‌ها به پیش‌فرض همان مربی برمی‌گردند
  function pickCoach(value) {
    setCoachId(value);
    clearFeedback();
    setPurchased([]);
    setTemplates({ workout: [], nutrition: [] });

    const coach = coaches.find((c) => String(c.id) === String(value));
    setRows((prev) => {
      const next = {};
      for (const row of ROWS) {
        const def = coach?.[row.coachPriceKey];
        next[row.key] = {
          ...prev[row.key],
          template: "",
          price: def != null ? String(Math.round(Number(def))) : "",
        };
      }
      return next;
    });

    if (!value) return;

    setTemplatesLoading(true);
    fetch(`/api/tuitions/plan-templates?coachId=${encodeURIComponent(value)}`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data) setTemplates({ workout: data.workout || [], nutrition: data.nutrition || [] });
      })
      .catch(() => {})
      .finally(() => setTemplatesLoading(false));
  }

  // انتخاب برنامه ← قیمت همان برنامه (یا پیش‌فرض مربی) در فیلد قیمت پر می‌شود؛ قابل تغییر است
  function pickTemplate(row, value) {
    clearFeedback();

    const template =
      value && value !== "custom"
        ? (templates[row.key] || []).find((t) => String(t.id) === String(value)) || null
        : null;

    const resolved = resolvePlanPrice({
      template,
      coachDefault: selectedCoach?.[row.coachPriceKey],
    });

    patchRow(row.key, {
      template: value,
      price: resolved === null ? "" : String(resolved),
    });
  }

  const plans = ROWS.filter((row) => rows[row.key].on).map((row) => ({
    ...row,
    templateId: rows[row.key].template,
    price: parsePrice(rows[row.key].price),
  }));

  const total = plans.reduce((sum, p) => sum + (p.price || 0), 0);
  // «رایگان» فقط وقتی نمایش داده می‌شود که قیمت همه‌ی برنامه‌ها واقعاً وارد شده و جمعشان ۰ است
  const isFreeTotal = plans.length > 0 && plans.every((p) => p.price !== null) && total === 0;

  async function submit(event) {
    event.preventDefault();
    clearFeedback();

    if (!coachId) return setError("مربی را انتخاب کنید.");
    if (plans.length === 0) return setError("حداقل یک برنامه را انتخاب کنید.");

    for (const plan of plans) {
      if (!plan.templateId) return setError(`مشخص کنید کدام ${plan.label} خریداری می‌شود.`);
      if (plan.price === null) {
        return setError(`قیمت ${plan.label} را وارد کنید (عدد صحیح به تومان؛ برای رایگان ۰).`);
      }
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
          plans: plans.map((p) => ({
            type: p.type,
            price: p.price,
            templateId: p.templateId === "custom" ? "custom" : Number(p.templateId),
          })),
          validityDays: days,
          paymentMethod,
          note: note.trim() || null,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.error || "ثبت خرید برنامه انجام نشد.");

      setMessage(data.free ? "برنامه به‌صورت رایگان ثبت شد." : "خرید برنامه ثبت شد.");
      setPurchased(Array.isArray(data.plans) ? data.plans : []);
      setRows((prev) => ({
        workout: { ...prev.workout, on: false, template: "" },
        nutrition: { ...prev.nutrition, on: false, template: "" },
      }));
      setNote("");
      router.refresh();
      onSuccess?.(data);
    } catch (err) {
      setError(err.message || "ثبت خرید برنامه انجام نشد.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" dir="rtl">
      {message && (
        <Alert variant="success">
          <div className="space-y-2">
            <p>{message}</p>
            {purchased.map((p) => {
              const row = ROWS.find((r) => r.type === p.type);
              return (
                <p key={p.type} className="flex flex-wrap items-center gap-2">
                  <span>
                    {row?.label}: «{p.title}»
                  </span>
                  {p.templateId ? (
                    <Link
                      href={`/${row?.assignPath}/${p.templateId}/assign?memberId=${memberId}`}
                      className="font-extrabold underline"
                    >
                      اختصاص به شاگرد
                    </Link>
                  ) : (
                    <span className="font-medium opacity-80">
                      (سفارشی؛ بعد از ساخت قالب، از بخش برنامه‌ها اختصاص دهید)
                    </span>
                  )}
                </p>
              );
            })}
          </div>
        </Alert>
      )}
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
      </div>

      <div className="space-y-3">
        {ROWS.map((row) => {
          const state = rows[row.key];
          const list = templates[row.key] || [];
          const parsed = parsePrice(state.price);

          return (
            <div key={row.key} className="space-y-2 rounded-xl border border-border-soft p-3">
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex min-w-36 items-center gap-2 text-xs font-bold text-text-secondary">
                  <input
                    type="checkbox"
                    checked={state.on}
                    disabled={loading}
                    onChange={(e) => {
                      patchRow(row.key, { on: e.target.checked });
                      clearFeedback();
                    }}
                    className="h-4 w-4 rounded border-border accent-primary-700"
                  />
                  {row.label}
                </label>

                {state.on && (
                  <div className="flex items-center gap-2">
                    <div className="w-40">
                      <Input
                        dir="ltr"
                        inputMode="numeric"
                        value={state.price}
                        disabled={loading}
                        onChange={(e) => patchRow(row.key, { price: e.target.value })}
                        placeholder="قیمت"
                        aria-label={`قیمت ${row.label}`}
                      />
                    </div>
                    <span className="text-[11px] font-bold text-text-muted">
                      {parsed === 0 ? "رایگان" : "تومان"}
                    </span>
                  </div>
                )}
              </div>

              {state.on && (
                <div>
                  <label className="mb-1.5 block text-[11px] font-bold text-text-secondary">
                    کدام {row.label}؟
                  </label>
                  <Select
                    value={state.template}
                    disabled={loading || templatesLoading || !coachId}
                    onChange={(e) => pickTemplate(row, e.target.value)}
                  >
                    <option value="">
                      {!coachId
                        ? "اول مربی را انتخاب کنید"
                        : templatesLoading
                        ? "در حال دریافت برنامه‌ها..."
                        : "انتخاب برنامه"}
                    </option>
                    {list.map((t) => (
                      <option key={t.id} value={t.id}>
                        {templateLabel(row.key, t)}
                      </option>
                    ))}
                    <option value="custom">برنامه سفارشی (بعداً برای شاگرد ساخته می‌شود)</option>
                  </Select>

                  {coachId && !templatesLoading && list.length === 0 && (
                    <p className="mt-1 text-[11px] font-medium text-text-muted">
                      این مربی هنوز {row.label} آماده‌ای ندارد؛ از بخش برنامه‌ها بسازید یا «برنامه سفارشی» را انتخاب کنید.
                    </p>
                  )}

                  <p className="mt-1 text-[11px] font-medium text-text-muted">
                    قیمت از خودِ برنامه پر می‌شود (اگر نداشت، قیمت پیش‌فرض مربی) و قابل تغییر است. برای رایگان ۰ بزنید؛ سهم مربی و باشگاه صفر می‌شود.
                  </p>
                </div>
              )}
            </div>
          );
        })}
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
        <span className="t-num">{isFreeTotal ? "رایگان" : `${formatPersianNumber(total)} تومان`}</span>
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
  );
}
