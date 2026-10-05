"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Alert, Badge, Button, Select } from "@/components/ui";
import { formatPersianDate, formatPersianNumber } from "@/lib/formatters";
import { assignUrl, parseTemplates, templatesUrl } from "@/components/plans/PlanPurchaseForm";

/* ============================================================
   فهرست خریدهای مستقل برنامه‌ی یک شاگرد
   هر ردیف: چه برنامه‌ای، از کدام مربی، چند تومان، سهم‌ها، و «کدام برنامه اختصاص یافته».
   خریدی که هنوز اختصاص نیافته، همین‌جا اختصاص داده می‌شود.
============================================================ */

const METHOD_LABEL = { CASH: "نقدی", POS: "کارتخوان", ONLINE: "آنلاین" };
const coachName = (c) => (c ? `${c.firstname} ${c.lastname}`.trim() : "—");

function planHref(memberId, assigned) {
  if (!assigned) return null;
  return assigned.kind === "workout"
    ? `/workout-plans/member/${assigned.id}`
    : `/members/${memberId}/nutrition?plan=${assigned.id}`;
}

function AssignInline({ purchase, memberId, onAssigned }) {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [templateId, setTemplateId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(templatesUrl(purchase.type, purchase.coach.id), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => active && setTemplates(parseTemplates(d).filter((t) => t.isActive !== false)))
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [purchase.type, purchase.coach.id]);

  async function assign() {
    if (!templateId || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(assignUrl(purchase.type, templateId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: Number(memberId), purchaseId: purchase.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "اختصاص برنامه انجام نشد.");
      onAssigned();
    } catch (err) {
      setError(err.message || "اختصاص برنامه انجام نشد.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="mt-3 space-y-2 rounded-xl bg-neutral-50 p-3">
      {error && <Alert variant="danger">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-56 flex-1">
          <Select value={templateId} onChange={(e) => setTemplateId(e.target.value)} disabled={loading || saving}>
            <option value="">{loading ? "در حال دریافت..." : `انتخاب ${purchase.typeLabel} «${coachName(purchase.coach)}»`}</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </Select>
        </div>
        <Button size="sm" onClick={assign} loading={saving} disabled={!templateId}>
          اختصاص برنامه
        </Button>
      </div>
      {!loading && templates.length === 0 && (
        <p className="text-[11px] font-medium text-text-muted">این مربی هنوز برنامه‌ی فعالی از این نوع ندارد؛ ابتدا برنامه بسازد.</p>
      )}
    </div>
  );
}

export default function PlanPurchaseList({ memberId, refreshKey = 0 }) {
  const router = useRouter();
  const [purchases, setPurchases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // فقط درخواست؛ هیچ setState ای ندارد (برای استفاده‌ی امن داخل effect)
  const fetchPurchases = useCallback(async () => {
    const res = await fetch(`/api/plan-sales?memberId=${memberId}`, { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "خطا در دریافت خریدهای برنامه.");
    return Array.isArray(data.purchases) ? data.purchases : [];
  }, [memberId]);

  // بارگذاری مجدد بعد از اختصاص برنامه (از رویداد)
  const load = useCallback(
    () =>
      fetchPurchases()
        .then((list) => {
          setPurchases(list);
          setError("");
        })
        .catch((err) => setError(err.message || "خطا در دریافت خریدهای برنامه."))
        .finally(() => setLoading(false)),
    [fetchPurchases]
  );

  useEffect(() => {
    let cancelled = false;
    fetchPurchases()
      .then((list) => {
        if (cancelled) return;
        setPurchases(list);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(err.message || "خطا در دریافت خریدهای برنامه.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchPurchases, refreshKey]);

  if (loading) return <p className="text-xs font-bold text-text-muted">در حال دریافت خریدها...</p>;
  if (error) return <Alert variant="danger">{error}</Alert>;
  if (purchases.length === 0) {
    return <p className="text-xs font-bold text-text-muted">هنوز برنامه‌ای برای این شاگرد خریداری نشده است.</p>;
  }

  return (
    <ul className="space-y-3">
      {purchases.map((p) => {
        const href = planHref(memberId, p.assignedPlan);
        return (
          <li key={p.id} className="rounded-2xl border border-border-soft bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="text-sm font-extrabold text-text">
                  {p.typeLabel} <span className="text-text-muted">· {coachName(p.coach)}</span>
                </p>
                <p className="mt-0.5 text-[11px] font-bold text-text-muted">
                  {formatPersianDate(p.paidAt)} · {METHOD_LABEL[p.paymentMethod] || "—"}
                </p>
              </div>
              <Badge variant={p.status === "ASSIGNED" ? "success" : "warning"}>
                {p.status === "ASSIGNED" ? "اختصاص داده شده" : "در انتظار اختصاص"}
              </Badge>
            </div>

            <div className="mt-3 grid gap-2 text-xs font-bold text-text-secondary sm:grid-cols-3">
              <span>مبلغ: {p.amount === 0 ? "رایگان" : `${formatPersianNumber(p.amount)} تومان`}</span>
              <span>سهم مربی: {formatPersianNumber(p.coachShare)}</span>
              <span>سهم باشگاه: {formatPersianNumber(p.clubShare)}</span>
            </div>

            {p.assignedPlan ? (
              <p className="mt-3 text-xs font-bold text-text-secondary">
                برنامه‌ی اختصاص‌یافته:{" "}
                <Link href={href} className="font-extrabold text-primary-700 underline underline-offset-2">
                  {p.assignedPlan.title}
                </Link>
              </p>
            ) : (
              <AssignInline
                purchase={p}
                memberId={memberId}
                onAssigned={() => {
                  load();
                  router.refresh();
                }}
              />
            )}
          </li>
        );
      })}
    </ul>
  );
}
