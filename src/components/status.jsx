"use client";

import { Users, Dumbbell, CalendarCheck2, CreditCard } from "lucide-react";
import { StatCard } from "@/components/ui";

export default function Status({
  stats: initialStats,
  loading = false,
}) {
  const stats = {
    memberCount: Number(initialStats?.memberCount ?? 0),
    coachCount: Number(initialStats?.coachCount ?? 0),
    sessionCount: Number(initialStats?.sessionCount ?? 0),
    paidTuitionCount: Number(initialStats?.paidTuitionCount ?? 0),
  };

  const cards = [
    {
      title: "اعضای فعال",
      value: stats.memberCount,
      icon: Users,
      subtitle: "پرونده‌های اعضا",
    },
    {
      title: "مربیان",
      value: stats.coachCount,
      icon: Dumbbell,
      subtitle: "کادر مربیان",
    },
    {
      title: "جلسات ثبت‌شده",
      value: stats.sessionCount,
      icon: CalendarCheck2,
      subtitle: "جلسات حضور و غیاب",
    },
    {
      title: "پرداخت‌ها",
      value: stats.paidTuitionCount,
      icon: CreditCard,
      subtitle: "تراکنش‌های ثبت‌شده",
    },
  ];

  return (
    <div className="w-full space-y-4 text-right" dir="rtl">
      <div>
        <h2 className="text-lg font-black text-neutral-900 sm:text-xl">
          نمای کلی باشگاه
        </h2>

        <p className="text-xs font-medium text-neutral-400">
          خلاصه وضعیت اعضا، مربیان، جلسات و پرداخت‌ها
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon;

          return (
            <StatCard
              key={card.title}
              label={card.title}
              value={
                loading
                  ? "—"
                  : Number(card.value ?? 0).toLocaleString("fa-IR")
              }
              description={card.subtitle}
              icon={<Icon size={20} />}
            />
          );
        })}
      </div>
    </div>
  );
}
