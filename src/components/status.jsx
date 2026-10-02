// src/components/dashboard/StatCardGroup.jsx

import React from "react";
import {
  Users,
  UserCheck,
  CalendarDays,
  CreditCard,
  ArrowUp,
  Minus,
} from "lucide-react";

export default function StatCardGroup({
  memberCount = 0,
  coachCount = 0,
  sessionCount = 0,
  paidTuitionCount = 0,
  loading = false,
}) {
  const stats = [
    {
      title: "اعضای فعال",
      value: memberCount,
      change: "+۱۲٪",
      subtext: "نسبت به هفته گذشته",
      icon: Users,
      trend: "up",
    },
    {
      title: "مربیان حاضر",
      value: coachCount,
      change: "۰٪",
      subtext: "بدون تغییر",
      icon: UserCheck,
      trend: "neutral",
    },
    {
      title: "کلاس‌های امروز",
      value: sessionCount,
      change: "+۱۴٪",
      subtext: "نسبت به هفته گذشته",
      icon: CalendarDays,
      trend: "up",
    },
    {
      title: "اشتراک‌های فعال",
      value: paidTuitionCount,
      change: "+۵٪",
      subtext: "نسبت به هفته گذشته",
      icon: CreditCard,
      trend: "up",
    },
  ];

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
      {stats.map((item) => {
        const Icon = item.icon;

        return (
          <div
            key={item.title}
            style={{
              backgroundColor: "var(--surface)",
              borderColor: "var(--border-soft)",
            }}
            className="flex flex-col justify-between rounded-2xl border p-5 shadow-xs transition-colors"
          >
            <div className="flex items-center justify-between">
              <span
                style={{ color: "var(--text-muted)" }}
                className="text-sm font-semibold"
              >
                {item.title}
              </span>

              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                <Icon className="h-5 w-5" />
              </div>
            </div>

            <div className="my-3">
              <span
                style={{ color: "var(--foreground)" }}
                className="font-sans text-3xl font-extrabold tracking-tight"
              >
                {loading
                  ? "—"
                  : Number(item.value || 0).toLocaleString("fa-IR")}
              </span>
            </div>

            <div
              style={{ color: "var(--text-muted)" }}
              className="flex items-center gap-1.5 text-xs font-medium"
            >
              <span
                className={`inline-flex items-center gap-0.5 font-bold ${
                  item.trend === "up"
                    ? "text-emerald-600 dark:text-emerald-400"
                    : "text-[var(--text-muted)]"
                }`}
              >
                {item.trend === "up" ? (
                  <ArrowUp className="h-3 w-3" />
                ) : (
                  <Minus className="h-3 w-3" />
                )}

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
