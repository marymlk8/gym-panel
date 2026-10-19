"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Alert, Badge, Card, SectionHeader, Segmented } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";
import PlanPurchaseForm from "@/components/plans/PlanPurchaseForm";
import { formatPersianDate, formatPersianNumber } from "@/lib/formatters";

/* ============================================================
   فروش برنامه (مستقل از دوره‌ی شهریه)
   ثبت خرید با همان فرمِ صفحه‌ی شاگرد انجام می‌شود (مربی ← نوع ← برنامه‌ی مشخص).
   جدول پایین نشان می‌دهد هر خرید دقیقاً کدام برنامه بوده است.
============================================================ */

const METHOD_LABEL = { CASH: "نقدی", POS: "کارتخوان", ONLINE: "آنلاین" };

const FILTER_OPTIONS = [
  { value: "ALL", label: "همه" },
  { value: "AWAITING_ASSIGNMENT", label: "در انتظار اختصاص" },
  { value: "ASSIGNED", label: "اختصاص‌یافته" },
];

const fullName = (p) => (p ? `${p.firstname} ${p.lastname}`.trim() : "—");

function planHref(memberId, assigned) {
  if (!assigned) return null;
  return assigned.kind === "workout"
    ? `/workout-plans/member/${assigned.id}`
    : `/members/${memberId}/nutrition?plan=${assigned.id}`;
}

export default function PlanSalesPage() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("ALL");

  // فقط درخواست؛ هیچ setState ای ندارد (برای استفاده‌ی امن داخل effect)
  const fetchSales = useCallback(async () => {
    const res = await fetch("/api/plan-sales", { cache: "no-store" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error || "خطا در دریافت فروش‌ها.");
    return Array.isArray(data.purchases) ? data.purchases : [];
  }, []);

  // بارگذاری مجدد بعد از ثبت فروش جدید (از رویداد)
  const loadSales = useCallback(
    () =>
      fetchSales()
        .then((list) => {
          setSales(list);
          setError("");
        })
        .catch((err) => setError(err?.message || "خطا در دریافت فروش‌ها."))
        .finally(() => setLoading(false)),
    [fetchSales]
  );

  useEffect(() => {
    let cancelled = false;
    fetchSales()
      .then((list) => {
        if (cancelled) return;
        setSales(list);
        setError("");
      })
      .catch((err) => {
        if (!cancelled) setError(err?.message || "خطا در دریافت فروش‌ها.");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fetchSales]);

  const rows = useMemo(
    () => (filter === "ALL" ? sales : sales.filter((s) => s.status === filter)),
    [sales, filter]
  );

  return (
    <div dir="rtl" className="space-y-6">
      <SectionHeader
        eyebrow="PLAN SALES"
        title="فروش برنامه"
        description="فروش مستقل برنامه‌ی تمرینی یا غذایی، بدون نیاز به کلاس یا دوره‌ی شهریه. هر فروش به یک برنامه‌ی مشخص از مربی صاحب برنامه وصل می‌شود و در گزارش مالی جدا دیده می‌شود."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <Card>
        <PlanPurchaseForm onCompleted={loadSales} />
      </Card>

      <Card>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <SectionHeader eyebrow="HISTORY" title="آخرین فروش‌ها" />
          <Segmented name="plan-sales-filter" value={filter} onChange={setFilter} options={FILTER_OPTIONS} />
        </div>

        <div className="mt-4">
          <Table>
            <TableHead>
              <TableRow>
                <TableCell header>تاریخ</TableCell>
                <TableCell header>شاگرد</TableCell>
                <TableCell header>مربی</TableCell>
                <TableCell header>نوع</TableCell>
                <TableCell header>برنامه‌ی خریداری‌شده</TableCell>
                <TableCell header>روش</TableCell>
                <TableCell header>مبلغ</TableCell>
                <TableCell header>سهم مربی</TableCell>
                <TableCell header>سهم باشگاه</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {rows.map((s) => {
                const href = planHref(s.member?.id, s.assignedPlan);
                return (
                  <TableRow key={s.id}>
                    <TableCell>{formatPersianDate(s.paidAt)}</TableCell>

                    <TableCell className="font-extrabold">
                      {s.member ? (
                        <Link href={`/members/${s.member.id}`} className="hover:underline">
                          {fullName(s.member)}
                        </Link>
                      ) : (
                        "—"
                      )}
                    </TableCell>

                    <TableCell>{fullName(s.coach)}</TableCell>
                    <TableCell>{s.typeLabel}</TableCell>

                    <TableCell>
                      {s.assignedPlan ? (
                        <Link href={href} className="font-extrabold text-primary-700 underline underline-offset-2">
                          {s.assignedPlan.title}
                        </Link>
                      ) : (
                        <Link href={`/members/${s.member?.id}`} title="رفتن به پرونده‌ی شاگرد برای اختصاص">
                          <Badge variant="warning">در انتظار اختصاص</Badge>
                        </Link>
                      )}
                    </TableCell>

                    <TableCell>{METHOD_LABEL[s.paymentMethod] || "—"}</TableCell>
                    <TableCell className="font-extrabold">
                      {s.amount === 0 ? "رایگان" : formatPersianNumber(s.amount)}
                    </TableCell>
                    <TableCell>{formatPersianNumber(s.coachShare)}</TableCell>
                    <TableCell>{formatPersianNumber(s.clubShare)}</TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>

          {!loading && rows.length === 0 && (
            <p className="mt-3 text-sm font-bold text-text-muted">
              {sales.length === 0 ? "هنوز فروشی ثبت نشده است." : "فروشی با این فیلتر پیدا نشد."}
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}
