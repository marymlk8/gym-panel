"use client";

import { useState } from "react";
import { ClipboardList } from "lucide-react";
import PlanPurchaseForm from "@/components/plans/PlanPurchaseForm";
import PlanPurchaseList from "@/components/plans/PlanPurchaseList";

/* ============================================================
   خرید مستقل برنامه در صفحه‌ی شاگرد
   • فرم: انتخاب مربی، نوع و «خودِ برنامه» (قیمت ثابت مربی از سرور می‌آید)
   • فهرست: هر خرید با نام برنامه‌ی اختصاص‌یافته (لینک‌دار) یا وضعیت «در انتظار اختصاص»
============================================================ */
export default function PlanPurchaseSection({ memberId }) {
  const [open, setOpen] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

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
        <span className="text-xs font-bold text-primary-700">{open ? "بستن" : "ثبت خرید جدید"}</span>
      </button>

      {open && (
        <div className="border-t border-border-soft p-5">
          <PlanPurchaseForm memberId={memberId} onCompleted={() => setRefreshKey((k) => k + 1)} />
        </div>
      )}

      <div className="border-t border-border-soft p-5">
        <p className="mb-3 text-xs font-extrabold text-text-secondary">برنامه‌های خریداری‌شده</p>
        <PlanPurchaseList memberId={memberId} refreshKey={refreshKey} />
      </div>
    </section>
  );
}
