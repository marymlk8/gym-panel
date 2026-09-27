"use client";

import React, { useMemo } from "react";
import { toPersianDigits, formatPersianDate } from "@/lib/formatters";

export default function ActivePeriodCard({
  tuitionPeriods = [],
}) {
  // ============================================================
  // فقط دوره‌های معتبر را نگه می‌داریم
  // و بر اساس classId گروه‌بندی می‌کنیم
  // ============================================================

  const periodsByClass = useMemo(() => {
    const grouped = {};

    tuitionPeriods.forEach((period) => {
      if (!period?.classId) return;

      const classId = String(period.classId);

      if (!grouped[classId]) {
        grouped[classId] = [];
      }

      grouped[classId].push(period);
    });

    return grouped;
  }, [tuitionPeriods]);

  // ============================================================
  // پیدا کردن دوره فعلی هر کلاس
  // ============================================================

  const classCards = useMemo(() => {
    const today = new Date();

    return Object.entries(periodsByClass)
      .map(([classId, periods]) => {
        // ابتدا دوره فعال زمانی را پیدا می‌کنیم
        const activePeriod = periods.find((period) => {
          if (!period.startDate || !period.endDate) {
            return false;
          }

          const start = new Date(period.startDate);
          const end = new Date(period.endDate);

          return start <= today && end >= today;
        });

        // اگر دوره فعلی وجود نداشت،
        // آخرین دوره را برای نمایش وضعیت انتخاب می‌کنیم
        const latestPeriod =
          activePeriod ||
          [...periods].sort(
            (a, b) =>
              new Date(b.startDate) -
              new Date(a.startDate)
          )[0];

        return {
          classId,
          period: activePeriod,
          latestPeriod,
        };
      })
      .sort((a, b) => Number(a.classId) - Number(b.classId));
  }, [periodsByClass]);

  // ============================================================
  // اگر هیچ دوره‌ای وجود ندارد
  // ============================================================

  if (
    !tuitionPeriods ||
    tuitionPeriods.length === 0
  ) {
    return (
      <div className="p-5 rounded-2xl shadow-sm border bg-danger-50 border-danger-200 text-danger-700 text-center">
        هیچ دوره شهریه‌ای برای این شاگرد ثبت نشده است.
      </div>
    );
  }

  // ============================================================
  // اگر دوره‌ای با classId وجود نداشت
  // ============================================================

  if (classCards.length === 0) {
    return (
      <div className="p-5 rounded-2xl shadow-sm border bg-danger-50 border-danger-200 text-danger-700 text-center">
        دوره شهریه به هیچ کلاسی متصل نشده است.
      </div>
    );
  }

  // ============================================================
  // Render
  // ============================================================

  return (
    <div className="space-y-4">
      {classCards.map(
        ({
          classId,
          period,
          latestPeriod,
        }) => {
          // ----------------------------------------------------
          // اگر دوره فعال وجود داشته باشد از آن استفاده می‌کنیم
          // ----------------------------------------------------

          const currentPeriod =
            period || latestPeriod;

          if (!currentPeriod) {
            return null;
          }

          const usedSessions =
            Number(
              currentPeriod.usedSessions ?? 0
            );

          const totalAllowed =
            Number(
              currentPeriod.totalSessions ?? 0
            );

          const remainingSessions =
            Math.max(
              totalAllowed - usedSessions,
              0
            );

          const isActive = Boolean(period);

          const classTitle =
            currentPeriod.class?.title ||
            `کلاس #${classId}`;

          // ----------------------------------------------------
          // درصد پیشرفت جلسات
          // ----------------------------------------------------

          const progress =
            totalAllowed > 0
              ? Math.min(
                  (usedSessions /
                    totalAllowed) *
                    100,
                  100
                )
              : 0;

          return (
            <div
              key={classId}
              className={`p-5 rounded-2xl shadow-sm border ${
                isActive
                  ? "bg-gradient-to-br from-accent-50 to-accent-100 border-accent-200 text-accent-900"
                  : "bg-neutral-50 border-neutral-200 text-neutral-700"
              }`}
            >
              {/* =================================================
                  عنوان کلاس
              ================================================= */}

              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4">
                <div>
                  <p className="text-sm text-neutral-500 mb-1">
                    وضعیت شهریه
                  </p>

                  <h3 className="font-bold text-lg">
                    {classTitle}
                  </h3>
                </div>

                <span
                  className={`inline-flex items-center justify-center px-3 py-1 rounded-full text-xs font-semibold ${
                    isActive
                      ? "bg-success-100 text-success-700"
                      : "bg-neutral-200 text-neutral-600"
                  }`}
                >
                  {isActive
                    ? "دوره فعال"
                    : "دوره فعال ندارد"}
                </span>
              </div>

              {/* =================================================
                  تاریخ دوره
              ================================================= */}

              <div className="bg-white/70 border border-accent-100 rounded-xl p-3 mb-4">
                <p className="text-sm text-neutral-500 mb-1">
                  بازه دوره
                </p>

                <p className="font-semibold text-neutral-800">
                  {currentPeriod.startDate
                    ? formatPersianDate(currentPeriod.startDate) || "-"
                    : "-"}{" "}
                  <span className="text-neutral-400 mx-1">
                    تا
                  </span>{" "}
                  {currentPeriod.endDate
                    ? formatPersianDate(currentPeriod.endDate) || "-"
                    : "-"}
                </p>
              </div>

              {/* =================================================
                  آمار جلسات
              ================================================= */}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-sm">

                {/* جلسات استفاده شده */}

                <div className="bg-white/80 border border-danger-200 p-3 rounded-2xl text-center shadow-sm">
                  <p className="text-danger-800 font-medium mb-1">
                    جلسات استفاده‌شده
                  </p>

                  <div className="font-bold text-danger-800 text-xl">
                    {toPersianDigits(
                      usedSessions
                    )}{" "}
                    <span className="text-neutral-400 text-base">
                      /
                    </span>{" "}
                    {toPersianDigits(
                      totalAllowed
                    )}
                  </div>
                </div>

                {/* جلسات باقی مانده */}

                <div className="bg-white/80 border border-success-200 p-3 rounded-2xl text-center shadow-sm">
                  <p className="text-success-700 font-medium mb-1">
                    جلسات باقی‌مانده
                  </p>

                  <div className="font-bold text-success-700 text-xl">
                    {toPersianDigits(
                      remainingSessions
                    )}
                  </div>
                </div>

                {/* وضعیت */}

                <div className="bg-white/80 border border-info-200 p-3 rounded-2xl text-center shadow-sm">
                  <p className="text-info-700 font-medium mb-1">
                    وضعیت
                  </p>

                  <div className="font-bold text-info-700 text-lg">
                    {remainingSessions > 0 &&
                    isActive
                      ? "در حال برگزاری"
                      : "پایان یافته"}
                  </div>
                </div>
              </div>

              {/* =================================================
                  Progress Bar
              ================================================= */}

              <div className="mt-4">
                <div className="flex justify-between text-xs text-neutral-500 mb-1">
                  <span>
                    پیشرفت جلسات
                  </span>

                  <span>
                    {Math.round(progress)}٪
                  </span>
                </div>

                <div className="w-full h-2 bg-neutral-200 rounded-full overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all ${
                      isActive
                        ? "bg-accent-500"
                        : "bg-neutral-400"
                    }`}
                    style={{
                      width: `${progress}%`,
                    }}
                  />
                </div>
              </div>
            </div>
          );
        }
      )}
    </div>
  );
}
