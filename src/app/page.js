"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import moment from "moment-jalaali";
import TodayScheduleCard from "@/components/dashboard/TodayScheduleCard";
import Status from "@/components/status";
import AttendanceAlertsWidget from "@/components/dashboard/AttendanceAlertsWidget";
import TuitionAlertsWidget from "@/components/tuitions/TuitionAlertsWidget";
import {
  UserPlus,
  Zap,
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  Loader2,
  CheckSquare,
  CreditCard,
  BellRing,
} from "lucide-react";

moment.loadPersian({
  dialect: "persian-modern",
  usePersianDigits: false,
});

const MOTIVATIONAL_QUOTES = [
  "انضباط یعنی انتخاب بین چیزی که الان می‌خوای و چیزی که واقعاً بهش نیاز داری.",
  "موفقیت تکرار مداوم عادت‌های کوچک و درست روزانه است.",
  "تمرکز امروز، قدرت و آرامش فردای توست.",
  "هر تمرین، یک قدم محکم به سمت بهترین نسخه خودت است.",
  "امروز روز ساختن نتایج درخشان فرداست؛ پرانرژی ادامه بده!",
];

function greetingFor(hour) {
  if (hour < 11) return "صبح‌بخیر";
  if (hour < 15) return "ظهر‌بخیر";
  if (hour < 19) return "عصربخیر";
  return "شب‌بخیر";
}

function formatPersianNumber(value) {
  return new Intl.NumberFormat("fa-IR").format(Number(value) || 0);
}

async function getJson(url) {
  const res = await fetch(url, {
    cache: "no-store",
  });

  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }

  return res.json();
}

export default function Dashboard() {
  /*
   * ------------------------------------------------------------------
   * مقادیر وابسته به زمان و تصادفی را در Render اولیه تولید نمی‌کنیم.
   *
   * دلیل:
   * Server و Client باید در اولین Render دقیقاً یک خروجی یکسان داشته
   * باشند تا Hydration Error ایجاد نشود.
   * ------------------------------------------------------------------
   */

  const [currentDateText, setCurrentDateText] = useState("");
  const [greetingText, setGreetingText] = useState("");

  // مقدار اولیه ثابت است تا Server و Client یک HTML تولید کنند.
  const [quote, setQuote] = useState(MOTIVATIONAL_QUOTES[0]);

  /*
   * ------------------------------------------------------------------
   * زمان، تاریخ و Quote بعد از Mount شدن Client تعیین می‌شوند.
   * ------------------------------------------------------------------
   */
  useEffect(() => {
    // یک تیک بعد از mount؛ همان رفتار قبلی، ولی setState مستقیم داخل بدنه‌ی effect نیست.
    const timer = setTimeout(() => {
      const now = moment();

      setCurrentDateText(
        now.format("dddd، jD jMMMM jYYYY")
      );

      setGreetingText(
        greetingFor(now.hour())
      );

      const randomIndex = Math.floor(
        Math.random() * MOTIVATIONAL_QUOTES.length
      );

      setQuote(MOTIVATIONAL_QUOTES[randomIndex]);
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  const [todaySchedules, setTodaySchedules] = useState([]);
  const [schedulesLoading, setSchedulesLoading] = useState(true);
  const [schedulesError, setSchedulesError] = useState("");

  const [memberCount, setMemberCount] = useState(0);
  const [coachCount, setCoachCount] = useState(0);
  const [sessionCount, setSessionCount] = useState(0);
  const [paidTuitionCount, setPaidTuitionCount] = useState(0);
  const [statsLoading, setStatsLoading] = useState(true);

  const [tuitionAlerts, setTuitionAlerts] = useState([]);

  // برنامه کلاس‌های امروز
  useEffect(() => {
    let alive = true;

    async function loadSchedules() {
      try {
        setSchedulesLoading(true);
        setSchedulesError("");

        const today = moment().format("YYYY-MM-DD");
        const data = await getJson(`/api/schedules?date=${today}`);

        if (!alive) return;

        const schedules = Array.isArray(data)
          ? data
          : Array.isArray(data?.schedules)
            ? data.schedules
            : [];

        setTodaySchedules(schedules);
      } catch (error) {
        if (!alive) return;

        console.error("Dashboard schedule error:", error);
        setTodaySchedules([]);
        setSchedulesError(
          error?.message || "خطا در دریافت برنامه امروز"
        );
      } finally {
        if (alive) {
          setSchedulesLoading(false);
        }
      }
    }

    loadSchedules();

    const interval = setInterval(
      loadSchedules,
      5 * 60 * 1000
    );

    return () => {
      alive = false;
      clearInterval(interval);
    };
  }, []);

  // آمار کلی داشبورد
  useEffect(() => {
    let alive = true;

    async function loadStats() {
      try {
        setStatsLoading(true);

        const data = await getJson("/api/dashboard/stats");

        if (!alive || !data) return;

        setMemberCount(Number(data.memberCount ?? 0));
        setCoachCount(Number(data.coachCount ?? 0));
        setSessionCount(Number(data.sessionCount ?? 0));
        setPaidTuitionCount(
          Number(data.paidTuitionCount ?? 0)
        );
      } catch (error) {
        console.error("Dashboard stats error:", error);
      } finally {
        if (alive) {
          setStatsLoading(false);
        }
      }
    }

    loadStats();

    return () => {
      alive = false;
    };
  }, []);

  // هشدارهای شهریه
  useEffect(() => {
    let alive = true;

    async function loadTuitionAlerts() {
      try {
        const data = await getJson("/api/tuitions/alerts");

        if (!alive) return;

        setTuitionAlerts(
          Array.isArray(data?.alerts)
            ? data.alerts
            : []
        );
      } catch (error) {
        console.error("Tuition alerts error:", error);

        if (alive) {
          setTuitionAlerts([]);
        }
      }
    }

    loadTuitionAlerts();

    return () => {
      alive = false;
    };
  }, []);

  // مرتب‌سازی ساعات کلاس
  const sortedSchedules = useMemo(() => {
    return [...todaySchedules].sort((a, b) =>
      String(a?.startTime || "").localeCompare(
        String(b?.startTime || "")
      )
    );
  }, [todaySchedules]);

  return (
    <div className="space-y-6 pb-12" dir="rtl">
      {/* ========================================================
          سربرگ خوش‌آمدگویی هماهنگ با تم
      ======================================================== */}
      <header className="ui-card relative overflow-hidden p-6 sm:p-7 border border-[var(--border-soft)] bg-[var(--surface)]">
        {/* افکت‌های ملایم پس‌زمینه */}
        <div className="pointer-events-none absolute -left-12 -top-12 h-44 w-44 rounded-full bg-[var(--primary)]/10 blur-3xl" />

        <div className="pointer-events-none absolute -bottom-10 right-20 h-32 w-32 rounded-full bg-amber-500/10 blur-2xl" />

        <div className="relative flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          {/* خوش‌آمدگویی و تاریخ */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <h1 className="text-xl sm:text-2xl font-black tracking-tight text-[var(--foreground)]">
                {greetingText
                  ? `${greetingText}، مدیر گرامی`
                  : "مدیر گرامی"}
              </h1>

              <span
                className="inline-block h-2.5 w-2.5 rounded-full bg-emerald-500 animate-pulse"
                title="سیستم فعال است"
              />
            </div>

            <p className="text-xs sm:text-sm text-[var(--text-muted)]">
              امروز:{" "}
              <span className="font-semibold text-[var(--foreground)]">
                {currentDateText || "در حال دریافت تاریخ..."}
              </span>
            </p>
          </div>

          {/* نقل قول انگیزشی */}
          {quote && (
            <div className="max-w-md">
              <div className="inline-flex items-center gap-2 rounded-2xl border border-[var(--primary-border)] bg-[var(--primary-soft)] px-4 py-2.5 text-xs sm:text-sm font-bold text-[var(--primary)] shadow-sm backdrop-blur-sm">
                <span className="text-base select-none">
                  ✨
                </span>

                <span className="leading-relaxed">
                  {quote}
                </span>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* ========================================================
          ویجت آمار کلیدی
      ======================================================== */}
      <Status
        memberCount={memberCount}
        coachCount={coachCount}
        sessionCount={sessionCount}
        paidTuitionCount={paidTuitionCount}
        loading={statsLoading}
      />

      {/* ========================================================
          چیدمان اصلی (۲ ستون + ۱ ستون کناری)
      ======================================================== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        {/* ستون اصلی */}
        <div className="space-y-6 lg:col-span-2">
          {/* دسترسی سریع */}
          <section className="ui-card p-5 border border-[var(--border-soft)] bg-[var(--surface)]">
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[var(--primary-soft)] text-[var(--primary)]">
                  <Zap size={16} />
                </span>

                <h2 className="text-sm font-bold text-[var(--foreground)]">
                  دسترسی سریع
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {/* ثبت شاگرد */}
              <Link
                href="/members/new"
                className="group relative flex flex-col items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 p-3.5 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary-border)] hover:bg-[var(--surface)] hover:shadow-sm"
              >
                <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--primary)] shadow-sm ring-1 ring-[var(--border-soft)] transition-all group-hover:scale-105 group-hover:bg-[var(--primary)] group-hover:text-white">
                  <UserPlus size={18} />
                </div>

                <span className="text-xs font-bold text-[var(--foreground)]">
                  ثبت شاگرد جدید
                </span>

                <span className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  ثبت پرونده و مشخصات
                </span>
              </Link>

              {/* ایجاد کلاس */}
              <Link
                href="/classes/new"
                className="group relative flex flex-col items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 p-3.5 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary-border)] hover:bg-[var(--surface)] hover:shadow-sm"
              >
                <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--primary)] shadow-sm ring-1 ring-[var(--border-soft)] transition-all group-hover:scale-105 group-hover:bg-[var(--primary)] group-hover:text-white">
                  <CalendarPlus size={18} />
                </div>

                <span className="text-xs font-bold text-[var(--foreground)]">
                  تعریف کلاس
                </span>

                <span className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  برنامه‌ریزی و زمان‌بندی
                </span>
              </Link>

              {/* حضور و غیاب */}
              <Link
                href="/attendances"
                className="group relative flex flex-col items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 p-3.5 text-center transition-all duration-200 hover:-translate-y-0.5 hover:border-[var(--primary-border)] hover:bg-[var(--surface)] hover:shadow-sm"
              >
                <div className="mb-2.5 flex h-11 w-11 items-center justify-center rounded-xl bg-[var(--surface)] text-[var(--primary)] shadow-sm ring-1 ring-[var(--border-soft)] transition-all group-hover:scale-105 group-hover:bg-[var(--primary)] group-hover:text-white">
                  <CheckSquare size={18} />
                </div>

                <span className="text-xs font-bold text-[var(--foreground)]">
                  حضور و غیاب
                </span>

                <span className="mt-0.5 text-[11px] text-[var(--text-muted)]">
                  ثبت ورود و خروج
                </span>
              </Link>
            </div>
          </section>

          {/* برنامه کلاس‌های امروز */}
          <section className="ui-card overflow-hidden border border-[var(--border-soft)] bg-[var(--surface)]">
            <div className="flex items-center justify-between gap-3 border-b border-[var(--border-soft)] px-5 py-4">
              <div className="flex items-center gap-3">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
                  <CalendarDays size={18} />
                </span>

                <div>
                  <h2 className="t-section-title text-sm font-bold text-[var(--foreground)]">
                    برنامه کلاس‌های امروز
                  </h2>

                  <p className="t-caption text-[11px] text-[var(--text-muted)]">
                    {schedulesLoading || schedulesError
                      ? "در حال بررسی وضعیت کلاس‌ها..."
                      : `${formatPersianNumber(sortedSchedules.length)} جلسه فعال`}
                  </p>
                </div>
              </div>

              <Link
                href="/schedules"
                className="inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-bold text-[var(--primary)] transition-colors hover:bg-[var(--primary-soft)]"
              >
                برنامه کامل
                <ChevronLeft size={14} />
              </Link>
            </div>

            {/* لودینگ */}
            {schedulesLoading && (
              <div className="flex items-center justify-center gap-2.5 px-5 py-12 text-xs font-semibold text-[var(--text-muted)]">
                <Loader2
                  size={18}
                  className="animate-spin text-[var(--primary)]"
                />

                در حال دریافت برنامه‌ها...
              </div>
            )}

            {/* خطا */}
            {!schedulesLoading && schedulesError && (
              <div className="m-4 rounded-xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-xs font-semibold text-rose-500">
                {schedulesError}
              </div>
            )}

            {/* خالی */}
            {!schedulesLoading &&
              !schedulesError &&
              sortedSchedules.length === 0 && (
                <div className="px-5 py-12 text-center">
                  <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-full bg-[var(--surface-muted)] text-[var(--text-muted)]">
                    <CalendarDays size={20} />
                  </div>

                  <p className="text-xs font-bold text-[var(--text-muted)]">
                    امروز کلاسی در برنامه ثبت نشده است.
                  </p>
                </div>
              )}

            {/* لیست برنامه‌ها */}
            {!schedulesLoading &&
              !schedulesError &&
              sortedSchedules.length > 0 && (
                <div className="divide-y divide-[var(--border-soft)]">
                  {sortedSchedules.map((schedule) => (
                    <TodayScheduleCard
                      key={
                        schedule.scheduleKey ??
                        `${schedule.scheduleType || "SCHEDULE"}-${schedule.id}`
                      }
                      schedule={schedule}
                    />
                  ))}
                </div>
              )}
          </section>
        </div>

        {/* ======================================================
            ستون کناری (ابزارک‌ها و هشدارها)
        ====================================================== */}
        <div className="space-y-6">
          {/* هشدارهای شهریه */}
          <div>
            <TuitionAlertsWidget
              alerts={tuitionAlerts}
            />
          </div>

          {/* هشدارهای حضور و غیاب */}
          <div>
            <AttendanceAlertsWidget />
          </div>
        </div>
      </div>
    </div>
  );
}
