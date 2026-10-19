"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Gift } from "lucide-react";
import { Alert, Badge, Button, Card, SectionHeader, Select } from "@/components/ui";
import { formatPersianDate, formatPersianNumber } from "@/lib/formatters";

/**
 * خریدهای مستقل برنامه از «همین مربی».
 * مدیر/منشی خرید را ثبت می‌کند؛ مربی اینجا برنامه‌ی مناسب را به خرید اختصاص می‌دهد.
 * (مبلغ و سهم‌ها عمداً نمایش داده نمی‌شود.)
 */

const FILTERS = [
  { key: "AWAITING_ASSIGNMENT", label: "منتظر اختصاص" },
  { key: "ASSIGNED", label: "اختصاص‌یافته" },
  { key: "", label: "همه" },
];

function templatesUrl(type) {
  return type === "WORKOUT_PLAN"
    ? "/api/workout-plans?forAssign=true"
    : "/api/nutrition-plans?forAssign=true";
}

function assignUrl(type, templateId) {
  return type === "WORKOUT_PLAN"
    ? `/api/workout-plans/${templateId}/assign`
    : `/api/nutrition-plans/${templateId}/assign`;
}

function parseTemplates(data) {
  return Array.isArray(data) ? data : data?.plans ?? [];
}

function planHref(purchase) {
  const plan = purchase.assignedPlan;
  if (!plan?.id) return null;
  return purchase.type === "WORKOUT_PLAN"
    ? `/workout-plans/member/${plan.id}`
    : `/members/${purchase.member.id}/nutrition?plan=${plan.id}`;
}

function AssignInline({ purchase, onAssigned }) {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);
  const [templateId, setTemplateId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(templatesUrl(purchase.type), { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => active && setTemplates(parseTemplates(d).filter((t) => t.isActive !== false)))
      .catch(() => {})
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [purchase.type]);

  async function assign() {
    if (!templateId || saving) return;
    setSaving(true);
    setError("");
    try {
      const res = await fetch(assignUrl(purchase.type, templateId), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: Number(purchase.member.id), purchaseId: purchase.id }),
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
    <div className="mt-3 space-y-2 rounded-xl bg-surface-muted/60 p-3">
      {error && <Alert variant="danger">{error}</Alert>}
      <div className="flex flex-wrap items-center gap-2">
        <div className="min-w-56 flex-1">
          <Select value={templateId} onChange={(e) => setTemplateId(e.target.value)} disabled={loading || saving}>
            <option value="">{loading ? "در حال دریافت..." : `انتخاب قالب ${purchase.typeLabel}`}</option>
            {templates.map((t) => (
              <option key={t.id} value={t.id}>
                {t.title}
              </option>
            ))}
          </Select>
        </div>
        <Button onClick={assign} loading={saving} disabled={!templateId}>
          اختصاص برنامه
        </Button>
      </div>
      {!loading && templates.length === 0 && (
        <p className="text-[11px] font-semibold text-text-muted">
          قالبی برای اختصاص ندارید. ابتدا از بخش برنامه‌ها یک قالب بسازید.
        </p>
      )}
    </div>
  );
}

export default function CoachPlanPurchasesPage() {
  const [status, setStatus] = useState("AWAITING_ASSIGNMENT");
  const [purchases, setPurchases] = useState([]);
  const [awaitingCount, setAwaitingCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // فقط درخواست؛ هیچ setState ای ندارد (برای استفاده‌ی امن داخل effect)
  const fetchPurchases = useCallback(async (nextStatus) => {
    const qs = nextStatus ? `?status=${nextStatus}` : "";
    const res = await fetch(`/api/coach/plan-purchases${qs}`, { cache: "no-store" });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || "خطا در دریافت خریدها.");
    return data;
  }, []);

  // بارگذاری مجدد از روی رویداد (مثلاً بعد از اختصاص برنامه)
  const load = useCallback(
    (nextStatus) => {
      setLoading(true);
      setError("");
      return fetchPurchases(nextStatus)
        .then((data) => {
          setPurchases(data.purchases || []);
          setAwaitingCount(data.awaitingCount || 0);
        })
        .catch((e) => setError(e.message))
        .finally(() => setLoading(false));
    },
    [fetchPurchases]
  );

  // بارگذاری با تغییر فیلتر
  useEffect(() => {
    let cancelled = false;
    fetchPurchases(status)
      .then((data) => {
        if (cancelled) return;
        setError("");
        setPurchases(data.purchases || []);
        setAwaitingCount(data.awaitingCount || 0);
      })
      .catch((e) => {
        if (!cancelled) setError(e.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchPurchases, status]);

  function changeStatus(next) {
    if (next === status) return;
    setLoading(true); // نشانگر «در حال دریافت» همان لحظه‌ی کلیک، نه داخل effect
    setStatus(next);
  }

  return (
    <div dir="rtl" className="space-y-6">
      <SectionHeader
        eyebrow="PLAN PURCHASES"
        title="خرید برنامه‌ی شاگردان"
        description="شاگردهایی که برنامه‌ی تمرینی یا غذایی را از شما خریده‌اند. برنامه‌ی مناسب را به هر خرید اختصاص دهید."
      />

      <div className="flex flex-wrap gap-2">
        {FILTERS.map((f) => (
          <Button
            key={f.key || "all"}
            variant={status === f.key ? "primary" : "ghost"}
            onClick={() => changeStatus(f.key)}
          >
            {f.label}
            {f.key === "AWAITING_ASSIGNMENT" && awaitingCount > 0 ? ` (${formatPersianNumber(awaitingCount)})` : ""}
          </Button>
        ))}
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      <Card>
        {purchases.length === 0 ? (
          <div className="py-10 text-center text-sm font-bold text-text-muted">
            <Gift className="mx-auto mb-3" size={24} />
            {loading ? "در حال بارگذاری..." : "خریدی برای نمایش وجود ندارد."}
          </div>
        ) : (
          <div className="space-y-3">
            {purchases.map((p) => {
              const awaiting = p.status === "AWAITING_ASSIGNMENT";
              const href = planHref(p);
              return (
                <div key={p.id} className="rounded-2xl border border-border p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <Link href={`/coach/members/${p.member.id}`} className="text-sm font-extrabold hover:underline">
                        {p.member.firstname} {p.member.lastname}
                      </Link>
                      <div className="mt-1 text-xs font-semibold text-text-muted">
                        {p.typeLabel} · خرید در {formatPersianDate(p.paidAt)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant={awaiting ? "warning" : "success"}>
                        {awaiting ? "منتظر اختصاص" : "اختصاص‌یافته"}
                      </Badge>
                      {href && (
                        <Link href={href} className="text-xs font-bold text-primary-800 hover:underline">
                          {p.assignedPlan?.title || "مشاهده برنامه"}
                        </Link>
                      )}
                    </div>
                  </div>
                  {awaiting && <AssignInline purchase={p} onAssigned={() => load(status)} />}
                </div>
              );
            })}
          </div>
        )}
      </Card>
    </div>
  );
}
