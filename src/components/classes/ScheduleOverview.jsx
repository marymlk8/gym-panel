"use client";

import { useEffect, useMemo, useState } from "react";
import { Calendar, Clock, Layers, UserCheck, Users } from "lucide-react";
import { getClassTypeLabel } from "@/lib/classConstants";
import { toPersianDigits } from "@/lib/formatters";
import {
  CLASS_TYPE_ORDER,
  DAY_LABELS,
  coachesBusy,
  hourWindow,
  hourlyLoad,
  isValidRange,
  slotsOverlapping,
  summarizeByDay,
  summarizeSlots,
} from "@/lib/scheduleOverview";

const pad = (n) => String(n).padStart(2, "0");
const fa = (n) => toPersianDigits(n);

function Stat({ icon, label, value, hint }) {
  return (
    <div className="rounded-2xl border border-border/80 bg-surface p-3">
      <div className="flex items-center gap-2 text-[11px] font-semibold text-text-muted">
        {icon}
        {label}
      </div>
      <div className="mt-1 text-lg font-extrabold text-foreground">{fa(value)}</div>
      {hint ? <div className="mt-0.5 text-[11px] leading-5 text-text-muted">{hint}</div> : null}
    </div>
  );
}

/**
 * «وضعیت برنامه باشگاه» — قبل از ثبت Schedule یک نگاه به ظرفیت باشگاه.
 *
 * دو عدد جدا نشان داده می‌شود (تعریف‌ها در lib/scheduleOverview.js):
 *   • نوبت‌های برنامه‌ریزی‌شده
 *   • اعضای فعالِ برنامه‌ریزی‌شده (شاگرد یکتا)
 *
 * همه‌ی props اختیاری‌اند. در صفحه‌ی مدیریت کلاس‌ها بدون هیچ prop (جز refreshToken) استفاده می‌شود.
 * classId: اگر بدهید، نوبت‌های همان کلاس برچسب «همین کلاس» می‌گیرند.
 * formDay/formStart/formEnd: مقدار فعلی یک فرم ثبت؛ اگر پر باشد، جزئیات همان روز/بازه باز می‌شود.
 * onPickDay(dayOfWeek): با کلیک روی یک روز، روز فرم هم همان می‌شود.
 * refreshToken: با تغییرش داده دوباره خوانده می‌شود (مثلاً بعد از تغییر لیست کلاس‌ها).
 */
export default function ScheduleOverview({
  classId,
  formDay = "",
  formStart = "",
  formEnd = "",
  onPickDay,
  refreshToken,
}) {
  const [state, setState] = useState({ status: "loading", slots: [] });
  const [open, setOpen] = useState(true);
  const [userDay, setUserDay] = useState(null);
  const [override, setOverride] = useState(null); // { day, whole } | { day, start, end }

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const res = await fetch("/api/classes/schedule-overview", {
          cache: "no-store",
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("request failed");
        const data = await res.json();
        setState({ status: "done", slots: Array.isArray(data.slots) ? data.slots : [] });
      } catch (error) {
        if (error?.name === "AbortError") return;
        setState((prev) => ({ status: "error", slots: prev.slots }));
      }
    })();
    return () => controller.abort();
  }, [refreshToken]);

  const { slots } = state;

  const days = useMemo(() => summarizeByDay(slots), [slots]);
  const totals = useMemo(() => summarizeSlots(slots), [slots]);
  const maxDaySlots = Math.max(1, ...days.map((d) => d.slots));
  const window = useMemo(() => hourWindow(slots), [slots]);

  // روز انتخاب‌شده: اگر فرم روز دارد همان، وگرنه انتخاب خودِ کاربر
  const formDayNum = formDay === "" || formDay == null ? null : Number(formDay);
  const formDayValid = Number.isInteger(formDayNum) && formDayNum >= 0 && formDayNum <= 6;
  const selectedDay = formDayValid ? formDayNum : userDay;

  const formRangeValid = isValidRange(formStart, formEnd);

  // بازه‌ی مؤثر: انتخاب دستی کاربر ← بازه‌ی فرم ← کل روز
  const manual = override && override.day === selectedDay ? override : null;
  let range = null; // null = کل روز
  if (manual) {
    range = manual.whole ? null : { start: manual.start, end: manual.end };
  } else if (formDayValid && formRangeValid) {
    range = { start: formStart, end: formEnd };
  }
  const rangeInvalid = range !== null && !isValidRange(range.start, range.end);

  const detail = useMemo(() => {
    if (selectedDay === null) return null;
    const rangeSlots = rangeInvalid
      ? []
      : range
      ? slotsOverlapping(slots, selectedDay, range.start, range.end)
      : slotsOverlapping(slots, selectedDay, "00:00", "23:59");
    return {
      rangeSlots,
      summary: summarizeSlots(rangeSlots),
      coaches: coachesBusy(rangeSlots),
      hours: hourlyLoad(slots, selectedDay, window.from, window.to),
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slots, selectedDay, range?.start, range?.end, rangeInvalid, window.from, window.to]);

  const maxHourSlots = detail ? Math.max(1, ...detail.hours.map((h) => h.slots)) : 1;

  function pickDay(dayOfWeek) {
    setUserDay(dayOfWeek);
    onPickDay?.(dayOfWeek);
  }

  function setRangePart(part, value) {
    const base = range || { start: "", end: "" };
    setOverride({ day: selectedDay, start: base.start, end: base.end, [part]: value });
  }

  function pickHour(hour) {
    setOverride({
      day: selectedDay,
      start: `${pad(hour)}:00`,
      end: hour >= 23 ? "23:59" : `${pad(hour + 1)}:00`,
    });
  }

  return (
    <section className="rounded-2xl border border-border/80 bg-surface-muted/40 p-4">
      <div className="flex items-center justify-between gap-3">
        <h3 className="flex items-center gap-2 text-sm font-extrabold text-foreground">
          <Calendar size={16} className="text-text-muted" aria-hidden="true" />
          وضعیت برنامه باشگاه
        </h3>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className="rounded-lg px-2 py-1 text-xs font-semibold text-text-muted hover:text-foreground"
        >
          {open ? "بستن" : "نمایش"}
        </button>
      </div>

      {open && state.status === "loading" && (
        <p className="mt-3 text-xs text-text-muted">در حال دریافت وضعیت برنامه...</p>
      )}

      {open && state.status === "error" && (
        <p className="mt-3 text-xs text-text-muted">
          دریافت وضعیت برنامه انجام نشد؛ ثبت برنامه همچنان ممکن است.
        </p>
      )}

      {open && state.status === "done" && (
        <div className="mt-3 space-y-4">
          {/* خلاصه کل */}
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            <Stat
              icon={<Layers size={14} aria-hidden="true" />}
              label="کلاس برنامه‌ریزی‌شده"
              value={totals.classes}
              hint={CLASS_TYPE_ORDER.map((t) => `${getClassTypeLabel(t)} ${fa(totals.byType[t])}`).join(" · ")}
            />
            <Stat
              icon={<Clock size={14} aria-hidden="true" />}
              label="نوبت‌های ثبت‌شده"
              value={totals.slots}
              hint="هر کلاس × روز × بازه"
            />
            <Stat
              icon={<Users size={14} aria-hidden="true" />}
              label="اعضای فعالِ برنامه‌ریزی‌شده"
              value={totals.members}
              hint="هر نفر یک بار شمرده می‌شود"
            />
            <Stat
              icon={<UserCheck size={14} aria-hidden="true" />}
              label="مربیان درگیر"
              value={totals.coaches}
            />
          </div>

          {/* جدول روزها */}
          <div className="overflow-x-auto rounded-2xl border border-border/80 bg-surface">
            <table className="w-full min-w-[420px] text-xs">
              <thead>
                <tr className="border-b border-border/70 text-text-muted">
                  <th className="px-3 py-2 text-right font-semibold">روز</th>
                  <th className="px-3 py-2 text-center font-semibold">کلاس</th>
                  <th className="px-3 py-2 text-center font-semibold">نوبت</th>
                  <th className="px-3 py-2 text-center font-semibold">اعضای فعال</th>
                  <th className="w-1/4 px-3 py-2 text-right font-semibold">شلوغی</th>
                </tr>
              </thead>
              <tbody>
                {days.map((d) => {
                  const active = selectedDay === d.dayOfWeek;
                  return (
                    <tr
                      key={d.dayOfWeek}
                      onClick={() => pickDay(d.dayOfWeek)}
                      className={`cursor-pointer border-b border-border/40 last:border-0 transition hover:bg-surface-muted/60 ${
                        active ? "bg-primary-500/10" : ""
                      }`}
                    >
                      <td className="px-3 py-2 font-bold text-foreground">
                        <button
                          type="button"
                          aria-pressed={active}
                          className="text-right"
                          onClick={(e) => {
                            e.stopPropagation();
                            pickDay(d.dayOfWeek);
                          }}
                        >
                          {d.label}
                        </button>
                      </td>
                      <td className="px-3 py-2 text-center">{fa(d.classes)}</td>
                      <td className="px-3 py-2 text-center">{fa(d.slots)}</td>
                      <td className="px-3 py-2 text-center">{fa(d.members)}</td>
                      <td className="px-3 py-2">
                        <div className="h-2 overflow-hidden rounded-full bg-surface-muted">
                          <div
                            className="h-full rounded-full bg-primary-500"
                            style={{ width: `${(d.slots / maxDaySlots) * 100}%` }}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {selectedDay === null && (
            <p className="text-xs text-text-muted">
              برای دیدن ساعت‌های شلوغ و برنامه‌های هر بازه، یک روز را انتخاب کنید.
            </p>
          )}

          {/* جزئیات روز/بازه */}
          {detail && (
            <div className="space-y-3 rounded-2xl border border-border/80 bg-surface p-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-xs font-extrabold text-foreground">
                  {DAY_LABELS[selectedDay]}
                  {range && !rangeInvalid
                    ? ` — ${fa(range.start)} تا ${fa(range.end)}`
                    : " — کل روز"}
                </h4>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="time"
                    value={range?.start || ""}
                    onChange={(e) => setRangePart("start", e.target.value)}
                    aria-label="از ساعت"
                    className="h-8 rounded-lg border border-border bg-surface px-2 text-xs"
                  />
                  <span className="text-xs text-text-muted">تا</span>
                  <input
                    type="time"
                    value={range?.end || ""}
                    onChange={(e) => setRangePart("end", e.target.value)}
                    aria-label="تا ساعت"
                    className="h-8 rounded-lg border border-border bg-surface px-2 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => setOverride({ day: selectedDay, whole: true })}
                    className="h-8 rounded-lg border border-border px-2 text-xs font-semibold text-text-secondary hover:text-foreground"
                  >
                    کل روز
                  </button>
                  {formDayValid && formRangeValid && (
                    <button
                      type="button"
                      onClick={() => setOverride(null)}
                      className="h-8 rounded-lg border border-border px-2 text-xs font-semibold text-text-secondary hover:text-foreground"
                    >
                      بازهٔ فرم
                    </button>
                  )}
                </div>
              </div>

              {/* ساعت‌های شلوغ */}
              <div>
                <div className="mb-1.5 text-[11px] font-semibold text-text-muted">
                  شلوغی ساعت‌ها (تعداد نوبت / اعضای فعال) — برای انتخاب بازه روی یک ساعت بزنید
                </div>
                <div className="grid grid-cols-4 gap-1.5 sm:grid-cols-6 md:grid-cols-8">
                  {detail.hours.map((h) => {
                    const ratio = h.slots / maxHourSlots;
                    const inRange =
                      range &&
                      !rangeInvalid &&
                      range.start < `${pad(h.hour + 1)}:00` &&
                      range.end > `${pad(h.hour)}:00`;
                    return (
                      <button
                        type="button"
                        key={h.hour}
                        onClick={() => pickHour(h.hour)}
                        className={`relative overflow-hidden rounded-lg border px-1 py-1.5 text-center text-[11px] ${
                          inRange ? "border-primary-500 ring-1 ring-primary-500" : "border-border/70"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 bg-primary-500"
                          style={{ opacity: h.slots ? 0.1 + ratio * 0.45 : 0 }}
                        />
                        <span className="relative block font-bold text-foreground" dir="ltr">
                          {fa(`${pad(h.hour)}:00`)}
                        </span>
                        <span className="relative block text-text-secondary">
                          {fa(h.slots)} / {fa(h.members)}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* آمار بازه */}
              {rangeInvalid ? (
                <p className="text-xs text-text-muted">
                  بازهٔ زمانی را کامل وارد کنید (ساعت پایان باید بعد از شروع باشد).
                </p>
              ) : (
                <>
                  <p className="text-xs font-semibold text-text-secondary">
                    {fa(detail.summary.slots)} نوبت · {fa(detail.summary.classes)} کلاس ·{" "}
                    {fa(detail.summary.members)} عضو فعال · {fa(detail.summary.coaches)} مربی
                  </p>

                  {detail.rangeSlots.length === 0 ? (
                    <p className="text-xs text-text-muted">در این بازه برنامه‌ای ثبت نشده است.</p>
                  ) : (
                    <>
                      <ul className="space-y-1.5">
                        {detail.rangeSlots.map((s) => (
                          <li
                            key={s.key}
                            className="flex flex-wrap items-center gap-x-2 gap-y-1 rounded-xl border border-border/70 bg-surface-muted/40 px-3 py-2 text-xs text-text-secondary"
                          >
                            <span dir="ltr" className="font-bold tabular-nums text-foreground">
                              {fa(s.startTime)}–{fa(s.endTime)}
                            </span>
                            <span>—</span>
                            <span className="font-semibold text-foreground">{s.classTitle}</span>
                            <span>({getClassTypeLabel(s.classType)})</span>
                            <span>—</span>
                            <span>مربی {s.coachName || "-"}</span>
                            <span>— {fa(s.memberIds.length)} نفر</span>
                            {Number(s.classId) === Number(classId) && (
                              <span className="rounded-full border border-current/30 px-2 py-0.5 text-[10px] font-bold">
                                همین کلاس
                              </span>
                            )}
                          </li>
                        ))}
                      </ul>

                      <div>
                        <div className="mb-1.5 text-[11px] font-semibold text-text-muted">
                          مربیان مشغول در این بازه
                        </div>
                        <div className="flex flex-wrap gap-1.5">
                          {detail.coaches.map((c) => (
                            <span
                              key={c.coachId}
                              className="rounded-full border border-border/70 bg-surface-muted/40 px-2.5 py-1 text-[11px] text-text-secondary"
                            >
                              {c.name} · {fa(c.slots)} نوبت
                            </span>
                          ))}
                        </div>
                      </div>
                    </>
                  )}
                </>
              )}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
