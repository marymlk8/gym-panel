"use client";

import React, { useMemo, useState } from "react";
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock3,
  XCircle,
} from "lucide-react";
import { toPersianDigits } from "@/lib/formatters";
import ClassFilter from "./ClassFilter";

const MAX_SESSIONS = 5;

const STATUS_CONFIG = {
  PRESENT: {
    label: "حاضر",
    className: "border-success-100 bg-success-50 text-success-700",
    iconClassName: "text-success-600",
    Icon: CheckCircle2,
  },
  CANCELLED: {
    label: "لغو شده",
    className: "border-neutral-200 bg-neutral-50 text-neutral-600",
    iconClassName: "text-neutral-500",
    Icon: XCircle,
  },
  ABSENT: {
    label: "غایب",
    className: "border-danger-100 bg-danger-50 text-danger-700",
    iconClassName: "text-danger-600",
    Icon: XCircle,
  },
  EXCUSED: {
    label: "موجه",
    className: "border-warning-100 bg-warning-50 text-warning-700",
    iconClassName: "text-warning-600",
    Icon: AlertCircle,
  },
};

function getStatusConfig(status) {
  return (
    STATUS_CONFIG[status] || {
      label: status || "نامشخص",
      className: "border-neutral-200 bg-neutral-50 text-neutral-600",
      iconClassName: "text-neutral-500",
      Icon: AlertCircle,
    }
  );
}

function formatDate(dateValue) {
  if (!dateValue) return "—";
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return "تاریخ نامعتبر";

  return date.toLocaleDateString("fa-IR", {
    weekday: "long",
    year: "numeric",
    month: "long",
    day: "numeric",
  });
}

function StatCard({ icon: Icon, label, value, tone }) {
  const tones = {
    indigo: {
      wrapper: "border-primary-100 bg-primary-50/70",
      icon: "bg-primary-100 text-primary-600",
      value: "text-primary-700",
    },
    emerald: {
      wrapper: "border-success-100 bg-success-50/70",
      icon: "bg-success-100 text-success-600",
      value: "text-success-700",
    },
    rose: {
      wrapper: "border-danger-100 bg-danger-50/70",
      icon: "bg-danger-100 text-danger-600",
      value: "text-danger-700",
    },
  };

  const selectedTone = tones[tone] || tones.indigo;

  return (
    <div
      className={`rounded-2xl border p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${selectedTone.wrapper}`}
    >
      <div className="flex items-center justify-between gap-3" dir="rtl">
        <div className="text-right">
          <p className="text-[11px] font-bold text-neutral-500">{label}</p>
          <strong
            className={`mt-1 block text-xl font-extrabold ${selectedTone.value}`}
          >
            {toPersianDigits(value)}
          </strong>
        </div>

        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${selectedTone.icon}`}
        >
          <Icon size={19} />
        </span>
      </div>
    </div>
  );
}

export default function AttendanceTable({ attendances = [], showClass = false }) {
  const [showAll, setShowAll] = useState(false);
  const [classFilter, setClassFilter] = useState("all");

  const validAttendances = useMemo(() => {
    if (!Array.isArray(attendances)) return [];
    return attendances.filter(Boolean);
  }, [attendances]);

  const classOptions = useMemo(() => {
    if (!showClass) return [];
    const map = new Map();
    validAttendances.forEach((x) => {
      if (x.classId && !map.has(x.classId)) map.set(x.classId, { id: x.classId, title: x.className || `کلاس #${x.classId}` });
    });
    return [...map.values()];
  }, [validAttendances, showClass]);

  const filtered = useMemo(
    () =>
      classFilter === "all"
        ? validAttendances
        : validAttendances.filter((x) => String(x.classId) === classFilter),
    [validAttendances, classFilter]
  );

  if (validAttendances.length === 0) {
    return (
      <div
        className="flex items-start gap-3 rounded-2xl border border-neutral-100 bg-white p-5 text-right shadow-sm"
        dir="rtl"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500">
          <CalendarDays size={19} />
        </span>

        <div>
          <h3 className="text-sm font-bold text-neutral-800">
            سابقه حضور و غیابی وجود ندارد
          </h3>
          <p className="mt-1 text-xs leading-6 text-neutral-500">
            هنوز هیچ جلسه‌ای برای این شاگرد ثبت نشده است.
          </p>
        </div>
      </div>
    );
  }

  const totalSessions = filtered.length;
  const totalPresent = filtered.filter(
    (attendance) => attendance.status === "PRESENT"
  ).length;
  const totalAbsent = filtered.filter(
    (attendance) => attendance.status === "ABSENT"
  ).length;

  const displayedAttendances = showAll
    ? filtered
    : filtered.slice(0, MAX_SESSIONS);

  return (
    <section className="mt-6 space-y-4" dir="rtl">
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">
          <Clock3 size={18} />
        </span>

        <div>
          <h2 className="text-sm font-bold text-neutral-800">
            سابقه حضور و غیاب
          </h2>
          <p className="mt-0.5 text-[11px] text-neutral-400">
            گزارش جلسات ثبت‌شده شاگرد
          </p>
        </div>
      </div>

      <ClassFilter
        classes={classOptions}
        value={classFilter}
        onChange={(v) => {
          setClassFilter(v);
          setShowAll(false);
        }}
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          icon={CalendarDays}
          label="کل جلسات"
          value={totalSessions}
          tone="indigo"
        />
        <StatCard
          icon={CheckCircle2}
          label="جلسات حاضر"
          value={totalPresent}
          tone="emerald"
        />
        <StatCard
          icon={XCircle}
          label="جلسات غایب"
          value={totalAbsent}
          tone="rose"
        />
      </div>

      <div className="overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-sm">
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
          <div>
            <h3 className="text-sm font-bold text-neutral-800">
              لیست جلسات شاگرد
            </h3>
            <p className="mt-1 text-[11px] text-neutral-400">
              نمایش {toPersianDigits(displayedAttendances.length)} جلسه از{" "}
              {toPersianDigits(totalSessions)}
            </p>
          </div>

          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-neutral-50 text-neutral-500">
            <CalendarDays size={17} />
          </span>
        </div>

        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[520px] text-right text-xs">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50/80 text-neutral-500">
                <th className="px-5 py-3 font-bold">ردیف</th>
                <th className="px-5 py-3 font-bold">تاریخ جلسه</th>
                {showClass && <th className="px-5 py-3 font-bold">کلاس</th>}
                <th className="px-5 py-3 font-bold">وضعیت حضور</th>
              </tr>
            </thead>

            <tbody>
              {displayedAttendances.map((attendance, index) => {
                const statusConfig = getStatusConfig(attendance.status);
                const StatusIcon = statusConfig.Icon;

                return (
                  <tr
                    key={attendance.id || `${attendance.date}-${index}`}
                    className="border-b border-neutral-50 last:border-b-0 transition-colors hover:bg-primary-50/30"
                  >
                    <td className="px-5 py-4 font-semibold text-neutral-400">
                      {toPersianDigits(index + 1)}
                    </td>

                    <td className="px-5 py-4 font-medium text-neutral-700">
                      {formatDate(attendance.date)}
                    </td>

                    {showClass && (
                      <td className="px-5 py-4 font-bold text-neutral-700">
                        {attendance.className || "—"}
                      </td>
                    )}

                    <td className="px-5 py-4">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-[11px] font-bold ${statusConfig.className}`}
                      >
                        <StatusIcon
                          size={14}
                          className={statusConfig.iconClassName}
                        />
                        {statusConfig.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-neutral-100 sm:hidden">
          {displayedAttendances.map((attendance, index) => {
            const statusConfig = getStatusConfig(attendance.status);
            const StatusIcon = statusConfig.Icon;

            return (
              <div
                key={attendance.id || `${attendance.date}-${index}`}
                className="flex items-center justify-between gap-3 px-4 py-4"
              >
                <div className="min-w-0 text-right">
                  <p className="text-[11px] font-bold text-neutral-400">
                    جلسه {toPersianDigits(index + 1)}
                  </p>
                  <p className="mt-1 truncate text-xs font-semibold text-neutral-700">
                    {formatDate(attendance.date)}
                  </p>
                  {showClass && attendance.className && (
                    <p className="mt-0.5 truncate text-[11px] font-bold text-primary-700">{attendance.className}</p>
                  )}
                </div>

                <span
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-xl border px-2.5 py-1.5 text-[11px] font-bold ${statusConfig.className}`}
                >
                  <StatusIcon
                    size={13}
                    className={statusConfig.iconClassName}
                  />
                  {statusConfig.label}
                </span>
              </div>
            );
          })}
        </div>

        {totalSessions > MAX_SESSIONS && (
          <div className="border-t border-neutral-100 p-4">
            <button
              type="button"
              onClick={() => setShowAll((prev) => !prev)}
              className="mx-auto inline-flex h-10 items-center justify-center gap-2 rounded-2xl border border-primary-100 bg-primary-50 px-4 text-xs font-bold text-primary-600 transition-all duration-150 hover:bg-primary-600 hover:text-white hover:shadow-md active:scale-95"
            >
              {showAll ? (
                <>
                  <ChevronUp size={16} />
                  نمایش کمتر
                </>
              ) : (
                <>
                  <ChevronDown size={16} />
                  نمایش همه جلسات
                </>
              )}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
