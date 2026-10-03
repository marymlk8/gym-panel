"use client";

import { useState } from "react";
import { ClipboardList } from "lucide-react";
import PlanSaleForm from "@/components/plans/PlanSaleForm";

/* ============================================================
   خرید مستقل برنامه (بدون کلاس) — در تب مالیِ پرونده‌ی شاگرد.
   فقط یک پوسته‌ی بازشونده است؛ خودِ فرم همان PlanSaleForm است که صفحه‌ی
   «فروش برنامه» هم استفاده می‌کند. فرم (و دریافت لیست مربیان) فقط وقتی باز شد ساخته می‌شود.
============================================================ */

export default function PlanPurchaseCard({ memberId }) {
  const [open, setOpen] = useState(false);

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
        <div className="border-t border-border-soft p-5">
          <PlanSaleForm memberId={memberId} />
        </div>
      )}
    </section>
  );
}
