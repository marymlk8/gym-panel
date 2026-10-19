"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AlertTriangle, X } from "lucide-react";

const fa = (n) => (n == null || Number.isNaN(n) ? "—" : Number(n).toLocaleString("fa-IR", { maximumFractionDigits: 1 }));

/**
 * بنر اختیاری «برنامه‌ی غذایی با وضعیت فعلی شاگرد نمی‌خواند».
 * محاسبه‌گر با آخرین وزن کار می‌کند؛ اگر هدف ثبت‌شده‌ی برنامه با عدد امروز فاصله‌ی معنی‌دار داشته باشد،
 * این بنر فقط خبر می‌دهد و به صفحه‌ی مقایسه می‌برد. چیزی را خودکار تغییر نمی‌دهد.
 * اگر مربی ببندد، تا وقتی اعداد عوض نشوند در همین نشست دیگر نمی‌آید.
 */
export default function PlanReviewBanner({ memberId }) {
  const [review, setReview] = useState(null);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!memberId) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/api/members/${memberId}/plan-review`, { cache: "no-store" });
        if (!res.ok) return; // بنر اختیاری است؛ خطا یعنی نمایش داده نمی‌شود
        const data = await res.json();
        if (cancelled || !data?.needsReview) return;

        let wasDismissed = false;
        try {
          wasDismissed = sessionStorage.getItem(`planReview:${memberId}:${data.planTarget}:${data.currentTarget}`) === "1";
        } catch {
          /* حافظه‌ی نشست در دسترس نیست */
        }
        setDismissed(wasDismissed);
        setReview(data);
      } catch {
        /* نمایش بنر اختیاری است */
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [memberId]);

  if (!review || dismissed) return null;

  const above = review.direction === "ABOVE";

  function dismiss() {
    try {
      sessionStorage.setItem(`planReview:${memberId}:${review.planTarget}:${review.currentTarget}`, "1");
    } catch {
      /* ignore */
    }
    setDismissed(true);
  }

  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-xs font-semibold leading-6 text-amber-800"
    >
      <AlertTriangle size={16} className="mt-1 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="font-extrabold">برنامه‌ی غذایی با وضعیت فعلی این شاگرد نمی‌خواند.</p>
        <p>
          {review.weightKg != null ? `با وزن فعلی (${fa(review.weightKg)} کیلوگرم) ` : "با اطلاعات فعلی "}
          {review.goalLabel ? `و هدف «${review.goalLabel}»، ` : "، "}
          کالری مناسب حدود {fa(review.currentTarget)} است، ولی هدف ثبت‌شده‌ی برنامه {fa(review.planTarget)} است (
          {fa(Math.abs(review.diff))} کیلوکالری {above ? "بیشتر" : "کمتر"}).
        </p>
        <Link
          href={`/members/${memberId}/nutrition${review.planId ? `?plan=${review.planId}` : ""}`}
          className="mt-1 inline-block font-extrabold text-primary-800 underline underline-offset-2"
        >
          مقایسه و بازنگری برنامه
        </Link>
      </div>
      <button type="button" onClick={dismiss} aria-label="بستن" className="shrink-0 rounded-lg p-1 hover:bg-amber-500/20">
        <X size={14} />
      </button>
    </div>
  );
}
