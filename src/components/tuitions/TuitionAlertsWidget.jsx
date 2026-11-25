"use client";

import { useState } from "react";
import Link from "next/link";
import { AlertCircle, CheckCircle2, ChevronLeft, CreditCard } from "lucide-react";
import { Badge } from "@/components/ui";

const STATUS = {
  EXPIRED: { label: "سررسید گذشته", variant: "danger", rank: 0 },
  GRACE_EXPIRED: { label: "مهلت پرداخت تمام شد", variant: "danger", rank: 0 },
  INSTALLMENT_BLOCKED: { label: "قسط معوق (حضور بسته)", variant: "danger", rank: 0 },
  INSTALLMENT_OVERDUE: { label: "قسط معوق", variant: "danger", rank: 0 },
  INSTALLMENT_SOON: { label: "سررسید قسط نزدیک است", variant: "premium", rank: 2 },
  NO_TUITION: { label: "پرداخت ثبت‌نشده", variant: "warning", rank: 1 },
  GRACE: { label: "در مهلت پرداخت", variant: "warning", rank: 1 },
  EXPIRING: { label: "نزدیک به اتمام", variant: "premium", rank: 2 },
};

export default function TuitionAlertsWidget({ alerts = [] }) {
  const [showAll, setShowAll] = useState(false);

  const sorted = [...alerts].sort(
    (a, b) => (STATUS[a.status]?.rank ?? 2) - (STATUS[b.status]?.rank ?? 2)
  );

  const visible = showAll ? sorted : sorted.slice(0, 4);

  return (
    <section className="ui-card overflow-hidden" dir="rtl">
      {/* هدر ویجت هماهنگ با ویجت حضور و غیاب */}
      <div className="flex items-center justify-between gap-3 border-b border-[var(--border-soft)] px-5 py-4">
        <div className="flex items-center gap-3">
          <span
            className={`flex h-10 w-10 items-center justify-center rounded-xl transition-colors ${
              alerts.length
                ? "bg-rose-500/10 text-rose-500"
                : "bg-emerald-500/10 text-emerald-500"
            }`}
          >
            {alerts.length ? <AlertCircle size={20} /> : <CheckCircle2 size={20} />}
          </span>
          <div>
            <h2 className="t-section-title">شهریه‌های نیازمند پیگیری</h2>
            <p className="t-caption t-num">
              {alerts.length
                ? `${alerts.length.toLocaleString("fa-IR")} مورد معوق یا نیازمند تمدید`
                : "همه وضعیت‌های شهریه منظم و به‌روز است"}
            </p>
          </div>
        </div>

        <Link
          href="/payments"
          className="inline-flex items-center gap-1 rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3 py-1.5 text-xs font-bold text-[var(--foreground)] transition-all hover:border-[var(--primary-border)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary)]"
        >
          <span>همه پرداخت‌ها</span>
          <ChevronLeft size={13} className="text-[var(--text-muted)]" />
        </Link>
      </div>

      {/* وضعیت خالی */}
      {sorted.length === 0 ? (
        <div className="flex items-center justify-center gap-2 px-5 py-9 text-sm font-bold text-emerald-600 dark:text-emerald-400">
          <CheckCircle2 size={18} /> موردی برای پیگیری وجود ندارد.
        </div>
      ) : (
        /* لیست سطرها */
        <div className="divide-y divide-[var(--border-soft)]">
          <ul className="divide-y divide-[var(--border-soft)]">
            {visible.map((item, index) => {
              const st = STATUS[item.status] || STATUS.EXPIRING;
              const memberId = item.memberId || item.studentId;
              const memberName = item.memberName || item.studentName || "شاگرد";
              const targetHref = memberId
                ? `/members/${memberId}?tab=classes&panel=tuition${item.classId ? `&classId=${item.classId}` : ""}`
                : null;

              const content = (
                <div className="flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[var(--surface-muted)] text-[var(--text-muted)] transition-colors group-hover:bg-[var(--primary-soft)] group-hover:text-[var(--primary)]">
                      <CreditCard size={16} />
                    </div>
                    <div className="min-w-0">
                      <div className="truncate text-sm font-extrabold text-[var(--foreground)] group-hover:text-[var(--primary)]">
                        {memberName}
                      </div>
                      <div className="t-caption truncate text-[var(--text-muted)]">
                        {item.classTitle || "بدون کلاس انتخابی"}
                      </div>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Badge variant={st.variant}>{st.label}</Badge>
                    {memberId && (
                      <span className="flex items-center gap-1 rounded-lg bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-bold text-[var(--foreground)] transition-all group-hover:bg-[var(--primary)] group-hover:text-white">
                        ثبت
                        <ChevronLeft size={12} />
                      </span>
                    )}
                  </div>
                </div>
              );

              return (
                <li key={item.id || `${memberId}-${index}`}>
                  {targetHref ? (
                    <Link
                      href={targetHref}
                      className="group block px-5 py-3.5 transition-colors hover:bg-[var(--primary-soft)]/50"
                    >
                      {content}
                    </Link>
                  ) : (
                    <div className="px-5 py-3.5">{content}</div>
                  )}
                </li>
              );
            })}
          </ul>

          {/* کلید نمایش موارد بیشتر */}
          {sorted.length > 4 && (
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="w-full px-5 py-3 text-center text-xs font-bold text-[var(--primary)] transition-colors hover:bg-[var(--primary-soft)]"
            >
              {showAll
                ? "نمایش کمتر"
                : `نمایش ${(sorted.length - 4).toLocaleString("fa-IR")} مورد دیگر`}
            </button>
          )}
        </div>
      )}
    </section>
  );
}
