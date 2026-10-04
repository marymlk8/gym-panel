"use client";

import { useEffect, useState } from "react";
import { CalendarClock } from "lucide-react";
import { getClassTypeLabel } from "@/lib/classConstants";
import { toPersianDigits } from "@/lib/formatters";

const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;

/**
 * زیر انتخاب روز/ساعت نشان می‌دهد در همان بازه چه برنامه‌هایی در باشگاه ثبت شده است.
 * فقط اطلاع‌رسانی است و جلوی ثبت را نمی‌گیرد.
 *
 * excludeType: "CLASS" | "MEMBER" و excludeId: برنامه‌ی در حال ویرایش (از مقایسه کنار گذاشته می‌شود)
 */
export default function ScheduleOverlapPreview({
  classId,
  dayOfWeek,
  startTime,
  endTime,
  excludeType = null,
  excludeId = null,
}) {
  const [state, setState] = useState({ status: "idle", items: [] });

  const day = dayOfWeek === "" || dayOfWeek == null ? null : Number(dayOfWeek);
  const ready =
    Number.isInteger(day) &&
    day >= 0 &&
    day <= 6 &&
    TIME_RE.test(startTime || "") &&
    TIME_RE.test(endTime || "") &&
    startTime < endTime;

  useEffect(() => {
    if (!ready) return undefined;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setState((prev) => ({ ...prev, status: "loading" }));
      try {
        const params = new URLSearchParams({
          classId: String(classId),
          dayOfWeek: String(day),
          startTime,
          endTime,
        });
        if (excludeType && excludeId) {
          params.set("excludeType", excludeType);
          params.set("excludeId", String(excludeId));
        }

        const res = await fetch(`/api/classes/schedule-overlaps?${params}`, {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("request failed");
        const data = await res.json();
        setState({ status: "done", items: Array.isArray(data.schedules) ? data.schedules : [] });
      } catch (error) {
        if (error?.name === "AbortError") return;
        setState({ status: "error", items: [] });
      }
    }, 300);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [ready, classId, day, startTime, endTime, excludeType, excludeId]);

  if (!ready || state.status === "idle") return null;

  const { status, items } = state;
  const hasSameCoach = items.some((item) => item.sameCoach);

  return (
    <div className="rounded-2xl border border-border/80 bg-surface p-3 text-xs">
      <div className="mb-2 flex items-center gap-2 font-bold text-foreground">
        <CalendarClock size={15} className="text-text-muted" aria-hidden="true" />
        برنامه‌های موجود در این بازه
      </div>

      {status === "loading" && <p className="text-text-muted">در حال بررسی...</p>}

      {status === "error" && (
        <p className="text-text-muted">
          بررسی برنامه‌ها انجام نشد؛ ثبت همچنان ممکن است.
        </p>
      )}

      {status === "done" && items.length === 0 && (
        <p className="text-text-muted">در این بازه برنامه‌ای ثبت نشده است.</p>
      )}

      {status === "done" && items.length > 0 && (
        <>
          <ul className="space-y-1.5">
            {items.map((item) => (
              <li
                key={item.key}
                className={`flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border px-3 py-2 ${
                  item.sameCoach
                    ? "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300"
                    : "border-border/70 bg-surface-muted/40 text-text-secondary"
                }`}
              >
                <span dir="ltr" className="font-bold tabular-nums">
                  {toPersianDigits(item.startTime)}–{toPersianDigits(item.endTime)}
                </span>
                <span>—</span>
                <span className="font-semibold">{item.classTitle}</span>
                <span>({getClassTypeLabel(item.classType)})</span>
                <span>—</span>
                <span>مربی {item.coachName || "-"}</span>
                {item.sameClass && (
                  <span className="rounded-full border border-current/30 px-2 py-0.5 text-[10px] font-bold">
                    همین کلاس
                  </span>
                )}
                {item.sameCoach && (
                  <span className="rounded-full border border-current/30 px-2 py-0.5 text-[10px] font-bold">
                    مربی انتخاب‌شده
                  </span>
                )}
              </li>
            ))}
          </ul>

          {hasSameCoach && (
            <p className="mt-2 leading-6 text-amber-700 dark:text-amber-300">
              مربی این کلاس در این بازه برنامهٔ دیگری هم دارد. ثبت همچنان ممکن است؛ تصمیم با شماست.
            </p>
          )}
        </>
      )}
    </div>
  );
}
