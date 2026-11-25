"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ClipboardList, ChevronLeft } from "lucide-react";
import { formatPersianNumber } from "@/lib/formatters";

/**
 * نوار کوچک بالای «شهریه و پرداخت‌ها»: تعداد بدهکاران/مهلت‌گیرنده‌ها و لینک به لیست جدا.
 * اگر مورد نداشته باشیم یا خطا شود، چیزی نمایش داده نمی‌شود (اختیاری است).
 */
export default function DebtorsBanner() {
  const [summary, setSummary] = useState(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/tuitions/receivables", { cache: "no-store" });
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled) setSummary(data.summary || null);
      } catch {
        /* اختیاری */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  if (!summary || summary.totalCount === 0) return null;

  const n = formatPersianNumber;
  const { grace, installments } = summary;
  const parts = [];
  if (grace.expiredCount > 0) parts.push(`${n(grace.expiredCount)} مهلت تمام‌شده${grace.leftUnpaidCount > 0 ? ` (${n(grace.leftUnpaidCount)} نفر چند جلسه رفته و پرداخت نکرده‌اند)` : ""}`);
  if (grace.activeCount > 0) parts.push(`${n(grace.activeCount)} نفر در مهلت پرداخت`);
  if (installments.overdueCount > 0) parts.push(`${n(installments.overdueCount)} قسط معوق`);

  return (
    <Link
      href="/payments/debtors"
      className="mb-6 flex items-center justify-between gap-3 rounded-2xl border border-warning-200 bg-warning-50 px-4 py-3 text-sm transition hover:bg-warning-100"
    >
      <span className="flex items-center gap-3 font-bold text-warning-800">
        <ClipboardList size={18} />
        <span>
          بدهکاران و مهلت‌های پرداخت: {n(summary.totalCount)} مورد
          {parts.length > 0 && <span className="mr-1 font-medium"> — {parts.join("، ")}</span>}
        </span>
      </span>
      <span className="flex shrink-0 items-center gap-1 text-xs font-extrabold text-warning-800">
        مشاهده لیست
        <ChevronLeft size={14} />
      </span>
    </Link>
  );
}
