// src/components/dashboard/StatCardGroup.jsx

import React from "react";
import { Users, UserCheck, CalendarDays, CreditCard, ArrowUp, Minus } from "lucide-react";
import AnimatedNumber from "@/components/ui/AnimatedNumber";

export default function StatCardGroup({
  memberCount = 0,
  coachCount = 0,
  sessionCount = 0,
  paidTuitionCount = 0,
  loading = false,
}) {
  const stats = [
    { title: "اعضای فعال", value: memberCount, change: "+۱۲٪", subtext: "نسبت به هفته گذشته", icon: Users, trend: "up" },
    { title: "مربیان حاضر", value: coachCount, change: "۰٪", subtext: "بدون تغییر", icon: UserCheck, trend: "neutral" },
    { title: "کلاس‌های امروز", value: sessionCount, change: "+۱۴٪", subtext: "نسبت به هفته گذشته", icon: CalendarDays, trend: "up" },
    { title: "اشتراک‌های فعال", value: paidTuitionCount, change: "+۵٪", subtext: "نسبت به هفته گذشته", icon: CreditCard, trend: "up" },
  ];

  return (
    <div className="stagger grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((item, idx) => {
        const Icon = item.icon;

        return (
          <div key={item.title} className="ui-card ui-card-interactive group relative overflow-hidden p-5">
            {/* درخشش پس‌زمینه */}
            <span className="pointer-events-none absolute -left-10 -top-10 h-32 w-32 rounded-full bg-[var(--primary)]/10 blur-2xl transition-all duration-700 group-hover:scale-150 group-hover:bg-[var(--primary)]/20" />
            {/* نوار پایین که با ورود کارت رشد می‌کند */}
            <span
              style={{ "--i": idx }}
              className="anim-bar absolute inset-x-0 bottom-0 h-1 bg-[image:var(--grad-brand)] opacity-70"
            />

            <div className="relative flex items-center justify-between">
              <span className="text-sm font-semibold text-[var(--text-muted)]">{item.title}</span>

              <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)] transition-transform duration-500 [transition-timing-function:var(--ease-spring)] group-hover:-rotate-6 group-hover:scale-110">
                <Icon className="h-5 w-5" />
              </div>
            </div>

            <div className="relative my-4">
              {loading ? (
                <div className="skeleton h-9 w-20" />
              ) : (
                <AnimatedNumber value={item.value} className="text-3xl font-extrabold tracking-tight text-[var(--foreground)]" />
              )}
            </div>

            <div className="relative flex items-center gap-1.5 text-xs font-medium text-[var(--text-muted)]">
              <span
                className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 font-bold ${
                  item.trend === "up"
                    ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"
                    : "bg-[var(--surface-muted)] text-[var(--text-muted)]"
                }`}
              >
                {item.trend === "up" ? <ArrowUp className="h-3 w-3" /> : <Minus className="h-3 w-3" />}
                {item.change}
              </span>

              <span>{item.subtext}</span>
            </div>
          </div>
        );
      })}
    </div>
  );
}
