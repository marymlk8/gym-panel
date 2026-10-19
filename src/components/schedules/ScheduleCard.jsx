import Link from "next/link";
import { CalendarDays, Clock3, Dumbbell, UserRound } from "lucide-react";
import { Badge, Card } from "@/components/ui";
import { formatPersianTime } from "@/lib/formatters";

export function ScheduleBadge({ type }) {
  const isPrivate = type === "PRIVATE";
  const isSemiPrivate = type === "SEMI_PRIVATE";

  return (
    <Badge variant={isPrivate ? "warning" : isSemiPrivate ? "brand" : "brand"}>
      {isPrivate
        ? "خصوصی"
        : isSemiPrivate
        ? "نیمه‌خصوصی"
        : "گروهی"}
    </Badge>
  );
}

export function EmptyState({ children = "برنامه‌ای برای نمایش وجود ندارد." }) {
  return (
    <Card className="border-dashed py-12 text-center border-[var(--border-soft)] bg-[var(--surface)]">
      <CalendarDays className="mx-auto h-10 w-10 text-[var(--text-muted)]" />
      <p className="mt-3 text-sm font-bold text-[var(--text-muted)]">
        {children}
      </p>
    </Card>
  );
}

export default function ScheduleCard({ schedule }) {
  const coachName = `${schedule.coach?.firstname || ""} ${
    schedule.coach?.lastname || ""
  }`.trim();

  const memberName = `${schedule.member?.firstname || ""} ${
    schedule.member?.lastname || ""
  }`.trim();

  const isPrivate = schedule.type === "PRIVATE";
  const isSemiPrivate = schedule.type === "SEMI_PRIVATE";

  return (
    <Card
      padding="p-5"
      className="border border-[var(--border-soft)] bg-[var(--surface)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md hover:border-[var(--primary-border)]"
    >
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <ScheduleBadge type={schedule.type} />

            <span className="text-xs font-bold text-[var(--text-muted)]">
              {schedule.dayName}
            </span>
          </div>

          <h3 className="mt-3 truncate text-base font-extrabold text-[var(--foreground)]">
            {schedule.class?.title || "بدون عنوان"}
          </h3>
        </div>

        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
          <Dumbbell className="h-5 w-5" />
        </div>
      </div>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-muted)]">
            <Clock3 className="h-4 w-4" />
            <span>ساعت</span>
          </div>

          <p
            className="mt-1 text-sm font-extrabold text-[var(--foreground)]"
            dir="ltr"
          >
            {formatPersianTime(schedule.startTime)} تا{" "}
            {formatPersianTime(schedule.endTime)}
          </p>
        </div>

        <div className="rounded-2xl bg-[var(--surface-muted)] p-3">
          <div className="flex items-center gap-2 text-xs font-bold text-[var(--text-muted)]">
            <UserRound className="h-4 w-4" />

            <span>
              {isPrivate ? "شاگرد" : isSemiPrivate ? "شاگردان" : "مربی"}
            </span>
          </div>

          <p className="mt-1 truncate text-sm font-extrabold text-[var(--foreground)]">
            {isPrivate
              ? memberName || "بدون نام"
              : isSemiPrivate
              ? memberName || "بدون نام"
              : coachName || "بدون نام"}
          </p>
        </div>
      </div>

      {isPrivate && coachName && (
        <div className="mt-3 text-xs font-medium text-[var(--text-muted)]">
          مربی:{" "}
          <span className="font-bold text-[var(--foreground)]">
            {coachName}
          </span>
        </div>
      )}

      <div className="mt-4 flex items-center justify-between border-t border-[var(--border-soft)] pt-4">
        <span className="text-[11px] font-medium text-[var(--text-muted)]">
          {schedule.isActive ? "کلاس فعال" : "کلاس آرشیو شده"}
        </span>

        {schedule.member?.id ? (
          <Link
            href={`/members/${schedule.member.id}`}
            className="text-xs font-bold text-[var(--primary)] transition-colors hover:underline"
          >
            پروفایل شاگرد
          </Link>
        ) : null}
      </div>
    </Card>
  );
}
