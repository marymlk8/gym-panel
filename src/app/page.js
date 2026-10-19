"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import moment from "moment-jalaali";
import TodayScheduleCard from "@/components/dashboard/TodayScheduleCard";
import Status from "@/components/status";
import AttendanceAlertsWidget from "@/components/dashboard/AttendanceAlertsWidget";
import TuitionAlertsWidget from "@/components/tuitions/TuitionAlertsWidget";
import ImageSlot from "@/components/ui/ImageSlot";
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
      <header className="hero-surface anim-in p-6 sm:p-8">
        <div className="pointer-events-none absolute -left-16 -top-16 h-56 w-56 rounded-full bg-[var(--primary)]/15 blur-3xl anim-drift" />
        <div className="pointer-events-none absolute -bottom-16 right-24 h-44 w-44 rounded-full bg-[var(--premium)]/20 blur-3xl anim-drift" style={{ animationDelay: "-6s" }} />

        <div className="relative grid items-center gap-6 md:grid-cols-[1.25fr_1fr]">
          {/* متن */}
          <div className="space-y-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-[var(--primary-border)] bg-[var(--primary-soft)] px-3 py-1 text-[11px] font-bold text-[var(--primary)]">
              <span className="relative flex h-2 w-2">
                <span className="absolute inset-0 rounded-full bg-emerald-500" style={{ animation: "ring-ping 2s ease-out infinite" }} />
                <span className="relative h-2 w-2 rounded-full bg-emerald-500" />
              </span>
              سیستم فعال است
            </div>

            <div className="space-y-1.5">
              <h1 className="text-2xl font-black tracking-tight text-[var(--foreground)] sm:text-3xl">
                {greetingText ? (
                  <>
                    {greetingText}، <span className="text-gradient">مدیر گرامی</span>
                  </>
                ) : (
                  <span className="text-gradient">مدیر گرامی</span>
                )}
              </h1>

              <p className="text-xs text-[var(--text-muted)] sm:text-sm">
                امروز:{" "}
                <span className="font-semibold text-[var(--foreground)]">
                  {currentDateText || "در حال دریافت تاریخ..."}
                </span>
              </p>
            </div>

            {quote && (
              <div className="glass inline-flex max-w-md items-start gap-2.5 rounded-2xl px-4 py-3 text-xs font-bold leading-6 text-[var(--primary)] shadow-sm sm:text-sm">
                <span className="anim-beat select-none text-base">✨</span>
                <span>{quote}</span>
              </div>
            )}
          </div>

          {/* جای عکس: public/images/dashboard-hero.webp را بگذار */}
          <div className="relative hidden h-56 md:block">
            <ImageSlot
              src="/images/dashboard-hero.webp"
              alt="باشگاه"
              className="anim-slide-r h-full w-full shadow-[0_24px_50px_-20px_rgb(0_0_0/.45)]"
              rounded="rounded-[2rem]"
              overlay
            />
            {/* چیپ‌های شناور روی عکس */}
            <div className="glass anim-float absolute -right-3 top-6 flex items-center gap-2 rounded-2xl px-3 py-2 text-[11px] font-bold text-[var(--foreground)] shadow-lg">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--primary)] text-[var(--on-primary)]">
                <CalendarDays size={14} />
              </span>
              {formatPersianNumber(sortedSchedules.length)} کلاس امروز
            </div>
            <div className="glass anim-float-b absolute -left-3 bottom-6 flex items-center gap-2 rounded-2xl px-3 py-2 text-[11px] font-bold text-[var(--foreground)] shadow-lg">
              <span className="flex h-7 w-7 items-center justify-center rounded-xl bg-[var(--premium)] text-white">
                <Zap size={14} />
              </span>
              {formatPersianNumber(memberCount)} عضو فعال
            </div>
          </div>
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
      <div className="stagger grid grid-cols-1 gap-6 lg:grid-cols-3">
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

            <div className="stagger grid grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { href: "/members/new", icon: UserPlus, title: "ثبت شاگرد جدید", sub: "ثبت پرونده و مشخصات" },
                { href: "/classes/new", icon: CalendarPlus, title: "تعریف کلاس", sub: "برنامه‌ریزی و زمان‌بندی" },
                { href: "/attendances", icon: CheckSquare, title: "حضور و غیاب", sub: "ثبت ورود و خروج" },
              ].map(({ href, icon: Icon, title, sub }) => (
                <Link
                  key={href}
                  href={href}
                  className="group relative flex flex-col items-center justify-center overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 p-4 text-center transition-all duration-500 [transition-timing-function:var(--ease-out)] hover:-translate-y-1.5 hover:border-[var(--primary-border)] hover:bg-[var(--surface)] hover:shadow-[var(--shadow-card-hover)]"
                >
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[var(--primary)]/0 to-[var(--primary)]/10 opacity-0 transition-opacity duration-500 group-hover:opacity-100" />
                  <div className="relative mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--surface)] text-[var(--primary)] shadow-sm ring-1 ring-[var(--border-soft)] transition-all duration-500 [transition-timing-function:var(--ease-spring)] group-hover:-rotate-6 group-hover:scale-110 group-hover:bg-[var(--primary)] group-hover:text-[var(--on-primary)]">
                    <Icon size={20} />
                  </div>
                  <span className="relative text-xs font-bold text-[var(--foreground)]">{title}</span>
                  <span className="relative mt-0.5 text-[11px] text-[var(--text-muted)]">{sub}</span>
                </Link>
              ))}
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
                <Loader2 size={18} className="animate-spin text-[var(--primary)]" />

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
