"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Alert, Button, Segmented, Select, Textarea } from "@/components/ui";
import { formatPersianNumber, formatPersianPercent } from "@/lib/formatters";

/* ============================================================
   فرم خرید مستقل برنامه (تمرینی/غذایی) — مشترک بین «صفحه‌ی فروش برنامه» و «صفحه‌ی شاگرد»

   قانون‌ها:
   • مبلغ هیچ‌جا وارد نمی‌شود؛ قیمت ثابتِ مربی و سهم‌ها از سرور می‌آیند (پیش‌فاکتور).
   • خرید به یک «برنامه‌ی مشخص» وصل می‌شود: با ثبت خرید، همان برنامه بلافاصله به شاگرد
     اختصاص می‌یابد. فقط اگر برنامه هنوز آماده نیست می‌شود اختصاص را به بعد موکول کرد.
   • به کلاس و دوره‌ی شهریه ربطی ندارد.
============================================================ */

const TYPE_OPTIONS = [
  { value: "WORKOUT_PLAN", label: "برنامه تمرینی" },
  { value: "NUTRITION_PLAN", label: "برنامه غذایی" },
];

const METHOD_OPTIONS = [
  { value: "CASH", label: "نقدی" },
  { value: "POS", label: "کارتخوان" },
  { value: "ONLINE", label: "آنلاین" },
];

const fullName = (p) => (p ? `${p.firstname} ${p.lastname}`.trim() : "—");

export function templatesUrl(type, coachId) {
  return type === "WORKOUT_PLAN"
    ? `/api/workout-plans?forAssign=true&coachId=${coachId}`
    : `/api/nutrition-plans?forAssign=true&coachId=${coachId}`;
}

export function assignUrl(type, templateId) {
  return type === "WORKOUT_PLAN"
    ? `/api/workout-plans/${templateId}/assign`
    : `/api/nutrition-plans/${templateId}/assign`;
}

export function parseTemplates(data) {
  return Array.isArray(data) ? data : data?.plans ?? [];
}

function QuoteCard({ quote, loading }) {
  if (loading) {
    return <div className="rounded-xl bg-neutral-50 px-4 py-3 text-xs font-bold text-text-muted">در حال محاسبه‌ی قیمت و سهم‌ها...</div>;
  }
  if (!quote) return null;

  if (quote.error) {
    return <Alert variant="warning">{quote.error}</Alert>;
  }

  const cell = (label, value, sub) => (
    <div className="rounded-xl border border-border-soft bg-white px-3 py-2.5">
      <p className="text-[11px] font-bold text-text-muted">{label}</p>
      <p className="mt-0.5 text-sm font-extrabold text-text">{value}</p>
      {sub && <p className="mt-0.5 text-[11px] font-bold text-text-muted">{sub}</p>}
    </div>
  );

  return (
    <div className="space-y-2 rounded-2xl bg-primary-50/60 p-3">
      <div className="grid gap-2 sm:grid-cols-3">
        {cell("قیمت (ثابت)", quote.free ? "رایگان" : `${formatPersianNumber(quote.price)} تومان`, `قیمت ${quote.typeLabel} مربی «${quote.coach.name}»`)}
        {cell(
          "سهم مربی",
          `${formatPersianNumber(quote.coachShare)} تومان`,
          quote.coachPercent == null ? null : `${formatPersianPercent(quote.coachPercent, 2)} از قیمت`
        )}
        {cell(
          "سهم باشگاه",
          `${formatPersianNumber(quote.clubShare)} تومان`,
          quote.clubPercent == null ? null : `${formatPersianPercent(quote.clubPercent, 2)} از قیمت`
        )}
      </div>
      <p className="text-[11px] font-medium text-text-muted">
        {quote.ruleSource === "COACH" ? "سهم از قانون اختصاصیِ همین مربی" : "سهم از تنظیمات سراسری باشگاه"} محاسبه شده و در لحظه‌ی خرید ثبت می‌شود.
      </p>
    </div>
  );
}

/**
 * @param {object} props
 * @param {number|string} [props.memberId] اگر داده شود، شاگرد ثابت است (صفحه‌ی شاگرد)؛ وگرنه جست‌وجوی شاگرد نمایش داده می‌شود.
 * @param {() => void} [props.onCompleted] بعد از ثبت موفق صدا زده می‌شود
 */
export default function PlanPurchaseForm({ memberId = null, onCompleted }) {
  const router = useRouter();
  const fixedMember = memberId != null;

  const [coaches, setCoaches] = useState([]);

  const [memberQuery, setMemberQuery] = useState("");
  const [memberResults, setMemberResults] = useState([]);
  const [member, setMember] = useState(null);

  const [coachId, setCoachId] = useState("");
  const [type, setType] = useState("WORKOUT_PLAN");
  const [templates, setTemplates] = useState([]);
  const [templatesLoading, setTemplatesLoading] = useState(false);
  const [templateId, setTemplateId] = useState("");
  const [deferAssign, setDeferAssign] = useState(false);

  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);

  const [method, setMethod] = useState("CASH");
  const [note, setNote] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // مربی‌ها
  useEffect(() => {
    let active = true;
    fetch("/api/coaches", { cache: "no-store" })
      .then((r) => {
        if (!r.ok) throw new Error("خطا در دریافت فهرست مربی‌ها.");
        return r.json();
      })
      .then((d) => {
        if (!active || !d) return;
        setCoaches(Array.isArray(d) ? d : d.coaches || []);
      })
      .catch((err) => {
        if (active) setError(err.message || "خطا در دریافت فهرست مربی‌ها.");
      });
    return () => {
      active = false;
    };
  }, []);

  // جست‌وجوی شاگرد (فقط وقتی شاگرد ثابت نیست)
  useEffect(() => {
    const q = memberQuery.trim();
    if (fixedMember || member || q.length < 2) return;
    let active = true;
    const t = setTimeout(() => {
      fetch(`/api/members?search=${encodeURIComponent(q)}&pageSize=8`, { cache: "no-store" })
        .then((r) => r.json().catch(() => []))
        .then((d) => active && setMemberResults(Array.isArray(d) ? d.slice(0, 8) : Array.isArray(d?.members) ? d.members.slice(0, 8) : []))
        .catch(() => {});
    }, 300);
    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [memberQuery, member, fixedMember]);

  // پیش‌فاکتور + فهرست برنامه‌های همان مربی، با تغییر مربی یا نوع
  // (ریست انتخاب‌ها و نشانگر «در حال دریافت» در handler تغییر مربی/نوع انجام می‌شود، نه اینجا)
  useEffect(() => {
    if (!coachId) return;

    let active = true;

    fetch(`/api/plan-sales/quote?coachId=${coachId}&type=${type}`, { cache: "no-store" })
      .then(async (r) => ({ ok: r.ok, data: await r.json().catch(() => ({})) }))
      .then(({ ok, data }) => active && setQuote(ok ? data : { error: data.error || "محاسبه‌ی قیمت انجام نشد." }))
      .catch(() => active && setQuote({ error: "محاسبه‌ی قیمت انجام نشد." }))
      .finally(() => active && setQuoteLoading(false));

    fetch(templatesUrl(type, coachId), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => active && setTemplates(parseTemplates(d).filter((t) => t.isActive !== false)))
      .catch(() => {})
      .finally(() => active && setTemplatesLoading(false));

    return () => {
      active = false;
    };
  }, [coachId, type]);

  // با تغییر مربی یا نوع برنامه: انتخاب قبلی پاک و دریافت جدید علامت‌گذاری می‌شود.
  function resetPlanSelection(nextCoachId) {
    setTemplateId("");
    setTemplates([]);
    setQuote(null);
    setQuoteLoading(Boolean(nextCoachId));
    setTemplatesLoading(Boolean(nextCoachId));
  }

  function handleCoachChange(value) {
    setCoachId(value);
    resetPlanSelection(value);
  }

  function handleTypeChange(value) {
    setType(value);
    resetPlanSelection(coachId);
  }

  const selectedTemplate = useMemo(
    () => templates.find((t) => String(t.id) === String(templateId)) || null,
    [templates, templateId]
  );

  const targetMemberId = fixedMember ? Number(memberId) : member?.id;
  const quoteOk = quote && !quote.error;
  const planChosen = Boolean(templateId) || deferAssign;
  const canSubmit = !saving && targetMemberId && coachId && quoteOk && planChosen;

  async function submit(e) {
    e.preventDefault();
    if (saving) return;
    setError("");
    setMessage("");

    if (!targetMemberId) return setError("شاگرد را انتخاب کنید.");
    if (!coachId) return setError("مربی را انتخاب کنید.");
    if (!quoteOk) return setError(quote?.error || "قیمت و سهم هنوز مشخص نشده است.");
    if (!planChosen) return setError("برنامه‌ی مورد نظر را انتخاب کنید (یا اختصاص را به بعد موکول کنید).");

    setSaving(true);
    try {
      const res = await fetch("/api/plan-sales", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: targetMemberId,
          coachId: Number(coachId),
          type,
          paymentMethod: method,
          note: note.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "ثبت خرید انجام نشد.");

      let assignedTitle = null;
      if (templateId) {
        const a = await fetch(assignUrl(type, templateId), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ memberId: targetMemberId, purchaseId: data.purchaseId }),
        });
        const ad = await a.json().catch(() => ({}));
        if (!a.ok) {
          setError(`خرید ثبت شد، اما اختصاص برنامه انجام نشد: ${ad.error || "خطای نامشخص"}. از فهرست خریدها دوباره اختصاص دهید.`);
          router.refresh();
          onCompleted?.();
          return;
        }
        assignedTitle = selectedTemplate?.title || null;
      }

      setMessage(
        assignedTitle
          ? `${data.message} برنامه‌ی «${assignedTitle}» به شاگرد اختصاص داده شد (سهم مربی ${formatPersianNumber(data.coachShare)} · سهم باشگاه ${formatPersianNumber(data.clubShare)} تومان).`
          : `${data.message} برنامه هنوز اختصاص داده نشده؛ از فهرست خریدها اختصاص دهید.`
      );

      setTemplateId("");
      setDeferAssign(false);
      setNote("");
      if (!fixedMember) {
        setMember(null);
        setMemberQuery("");
        setMemberResults([]);
      }
      router.refresh();
      onCompleted?.();
    } catch (err) {
      setError(err?.message || "ثبت خرید انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  const labelCls = "mb-1.5 block text-xs font-bold text-text-secondary";

  return (
    <form onSubmit={submit} className="space-y-4" dir="rtl">
      {message && <Alert variant="success">{message}</Alert>}
      {error && <Alert variant="danger">{error}</Alert>}

      {!fixedMember && (
        <div>
          <span className={labelCls}>شاگرد</span>
          {member ? (
            <div className="flex items-center justify-between rounded-xl border border-border px-3 py-2.5">
              <span className="text-sm font-extrabold">
                {fullName(member)} <span className="text-[11px] font-medium text-text-muted">{member.nationalCode}</span>
              </span>
              <button type="button" onClick={() => setMember(null)} className="text-xs font-bold text-primary-700">
                تغییر
              </button>
            </div>
          ) : (
            <div className="relative">
              <Search size={16} className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-muted" />
              <input
                value={memberQuery}
                onChange={(e) => setMemberQuery(e.target.value)}
                placeholder="نام، کد ملی یا تلفن (حداقل ۲ حرف)"
                className="h-11 w-full rounded-xl border border-border bg-surface pr-9 pl-3 text-sm font-semibold text-text outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
              />
              {memberResults.length > 0 && (
                <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border border-border bg-surface shadow-lg">
                  {memberResults.map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() => {
                        setMember(m);
                        setMemberResults([]);
                      }}
                      className="flex w-full items-center justify-between px-3 py-2 text-right text-sm font-bold hover:bg-neutral-50"
                    >
                      <span>{fullName(m)}</span>
                      <span className="text-[11px] font-medium text-text-muted">{m.nationalCode}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      <div className="grid gap-4 md:grid-cols-2">
        <div>
          <label className={labelCls}>مربی صاحب برنامه</label>
          <Select value={coachId} onChange={(e) => handleCoachChange(e.target.value)} disabled={saving}>
            <option value="">انتخاب مربی</option>
            {coaches.map((c) => (
              <option key={c.id} value={c.id}>
                {fullName(c)}
              </option>
            ))}
          </Select>
        </div>

        <div>
          <span className={labelCls}>نوع برنامه</span>
          <Segmented name="plan-type" value={type} onChange={handleTypeChange} options={TYPE_OPTIONS} disabled={saving} />
        </div>
      </div>

      {coachId && (
        <>
          <QuoteCard quote={quote} loading={quoteLoading} />

          {quoteOk && (
            <div className="space-y-2">
              <label className={labelCls}>برنامه‌ی مورد نظر (همین برنامه به شاگرد اختصاص داده می‌شود)</label>
              <Select
                value={templateId}
                onChange={(e) => {
                  setTemplateId(e.target.value);
                  if (e.target.value) setDeferAssign(false);
                }}
                disabled={saving || templatesLoading || deferAssign}
              >
                <option value="">{templatesLoading ? "در حال دریافت..." : "انتخاب برنامه"}</option>
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.title}
                  </option>
                ))}
              </Select>
              {!templatesLoading && templates.length === 0 && (
                <p className="text-[11px] font-medium text-text-muted">این مربی هنوز برنامه‌ی فعالی از این نوع ندارد.</p>
              )}
              <label className="flex items-center gap-2 text-xs font-bold text-text-secondary">
                <input
                  type="checkbox"
                  checked={deferAssign}
                  disabled={saving}
                  onChange={(e) => {
                    setDeferAssign(e.target.checked);
                    if (e.target.checked) setTemplateId("");
                  }}
                  className="h-4 w-4 rounded border-border accent-primary-700"
                />
                برنامه هنوز آماده نیست؛ بعداً اختصاص می‌دهم
              </label>
            </div>
          )}
        </>
      )}

      <div>
        <span className={labelCls}>روش پرداخت</span>
        <Segmented name="plan-payment-method" value={method} onChange={setMethod} options={METHOD_OPTIONS} disabled={saving} />
      </div>

      <div>
        <label className={labelCls}>توضیح (اختیاری)</label>
        <Textarea value={note} disabled={saving} onChange={(e) => setNote(e.target.value)} rows={2} />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm font-extrabold text-text">
          {quoteOk ? (quote.free ? "رایگان" : `مبلغ قابل پرداخت: ${formatPersianNumber(quote.price)} تومان`) : ""}
        </p>
        <Button type="submit" loading={saving} disabled={!canSubmit}>
          {saving ? "در حال ثبت..." : "ثبت خرید و اختصاص برنامه"}
        </Button>
      </div>
    </form>
  );
}
