
"use client";

import { useEffect, useMemo, useState } from "react";

import Status from "@/components/status";
import TuitionAlertsWidget from "@/components/tuitions/TuitionAlertsWidget";
import AttendanceAlertsWidget from "@/components/dashboard/AttendanceAlertsWidget";
import Link from "next/link";
import TodayScheduleCard from "@/components/dashboard/TodayScheduleCard";
import { formatPersianNumber } from "@/lib/formatters";
import moment from "moment-jalaali";
import {
  UserPlus,
  UserCheck,
  Users,
  GraduationCap,
  BookOpen,
  CreditCard,
  LayoutDashboard,
  BarChart3,
  Sparkles,
  ChevronLeft,
  Sun,
  Sunset,
  Moon,
  CalendarDays,
  Clock3,
  UserRound,
  ExternalLink,
  Loader2,
} from "lucide-react";

moment.loadPersian({
  dialect: "persian-modern",
  usePersianDigits: false,
});

const quickActions = [
  {
    href: "/members/new",
    icon: UserPlus,
    title: "شاگرد جدید",
    desc: "ایجاد پرونده شاگرد",
    badge: "پذیرش",
    iconClass:
      "bg-primary-50 text-primary-600 group-hover:bg-primary-600 group-hover:text-white",
  },
  {
    href: "/coaches/new",
    icon: UserCheck,
    title: "مربی جدید",
    desc: "افزودن مربی و تخصص",
    badge: "پرسنل",
    iconClass:
      "bg-accent-50 text-accent-600 group-hover:bg-accent-600 group-hover:text-white",
  },
  {
    href: "/members",
    icon: Users,
    title: "شاگردان",
    desc: "مدیریت پرونده‌ها",
    badge: "مدیریت",
    iconClass:
      "bg-info-50 text-info-600 group-hover:bg-info-600 group-hover:text-white",
  },
  {
    href: "/coaches",
    icon: GraduationCap,
    title: "اساتید",
    desc: "مشاهده و مدیریت اساتید",
    badge: "اساتید",
    iconClass:
      "bg-success-50 text-success-600 group-hover:bg-success-600 group-hover:text-white",
  },
  {
    href: "/classes",
    icon: BookOpen,
    title: "کلاس‌ها",
    desc: "برنامه و دوره‌های آموزشی",
    badge: "آموزش",
    iconClass:
      "bg-warning-50 text-warning-600 group-hover:bg-warning-600 group-hover:text-white",
  },
  {
    href: "/payments",
    icon: CreditCard,
    title: "شهریه و پرداخت‌ها",
    desc: "مدیریت امور مالی",
    badge: "مالی",
    iconClass:
      "bg-danger-50 text-danger-600 group-hover:bg-danger-600 group-hover:text-white",
  },
];

function getGreeting(hour) {
  if (hour >= 5 && hour < 12) {
    return {
      text: "صبح بخیر و خوش آمدید",
      icon: Sun,
    };
  }

  if (hour >= 12 && hour < 17) {
    return {
      text: "ظهر بخیر و خوش آمدید",
      icon: Sun,
    };
  }

  if (hour >= 17 && hour < 21) {
    return {
      text: "عصر بخیر و خوش آمدید",
      icon: Sunset,
    };
  }

  return {
    text: "شب بخیر و خوش آمدید",
    icon: Moon,
  };
}

function getHourRange() {
  return Array.from(
    { length: 15 },
    (_, index) => index + 8
  );
}

function getTimeInMinutes(time) {
  if (!time) return 0;

  const [hour, minute] = time
    .split(":")
    .map(Number);

  return hour * 60 + minute;
}

export default function Dashboard() {
  const [greeting, setGreeting] =
    useState(null);

  const [todaySchedules, setTodaySchedules] =
    useState([]);

  const [scheduleLoading, setScheduleLoading] =
    useState(true);

  const [
    scheduleError,
    setScheduleError,
  ] = useState("");
  const [stats, setStats] = useState({
  memberCount: 0,
  coachCount: 0,
  sessionCount: 0,
  paidTuitionCount: 0,
});

const [statsLoading, setStatsLoading] = useState(true);

const [tuitionAlerts, setTuitionAlerts] = useState([]);

  // ==========================================
  // ساعت و خوشامدگویی
  // ==========================================

 useEffect(() => {
  const run = () => {
    void loadTodaySchedules();
  };

  const initialTimer = setTimeout(run, 0);

  const interval = setInterval(
    run,
    5 * 60 * 1000
  );

  return () => {
    clearTimeout(initialTimer);
    clearInterval(interval);
  };
}, []);

  // ==========================================
  // دریافت برنامه امروز
  // ==========================================
async function loadDashboardStats() {
  setStatsLoading(true);

  try {
    const response = await fetch("/api/dashboard/stats", {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data?.error || "خطا در دریافت آمار داشبورد"
      );
    }

    setStats({
      memberCount: Number(data?.memberCount ?? 0),
      coachCount: Number(data?.coachCount ?? 0),
      sessionCount: Number(data?.sessionCount ?? 0),
      paidTuitionCount: Number(data?.paidTuitionCount ?? 0),
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);

    setStats({
      memberCount: 0,
      coachCount: 0,
      sessionCount: 0,
      paidTuitionCount: 0,
    });
  } finally {
    setStatsLoading(false);
  }
}
useEffect(() => {
  const timer = setTimeout(() => {
    void loadDashboardStats();
  }, 0);

  return () => clearTimeout(timer);
}, []);

async function loadTuitionAlerts() {
  try {
    const response = await fetch("/api/tuitions/alerts", {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok || data?.success === false) {
      throw new Error(data?.error || "خطا در دریافت هشدارهای شهریه");
    }

    setTuitionAlerts(Array.isArray(data?.alerts) ? data.alerts : []);
  } catch (error) {
    console.error("Tuition alerts error:", error);
    setTuitionAlerts([]);
  }
}

useEffect(() => {
  const timer = setTimeout(() => {
    void loadTuitionAlerts();
  }, 0);

  return () => clearTimeout(timer);
}, []);
  async function loadTodaySchedules() { await Promise.resolve();
    setScheduleLoading(true);
    setScheduleError("");

    try {
      const today = moment().format(
        "YYYY-MM-DD"
      );

      const response = await fetch(
        `/api/schedules?date=${today}`,
        {
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error ||
            "خطا در دریافت برنامه امروز"
        );
      }

      setTodaySchedules(
        Array.isArray(data) ? data : []
      );
    } catch (error) {
      console.error(
        "Dashboard schedule error:",
        error
      );

      setTodaySchedules([]);

      setScheduleError(
        error.message ||
          "خطا در دریافت برنامه امروز"
      );
    } finally {
      setScheduleLoading(false);
    }
  }

  useEffect(() => {
    const run = () => {
      void loadTodaySchedules();
    };

    const initialTimer = setTimeout(run, 0);
    const interval = setInterval(
      run,
      5 * 60 * 1000
    );

    return () =>
      clearInterval(interval);
  }, []);

  // ==========================================
  // آمار امروز
  // ==========================================

  const todayStats = useMemo(() => {
    const uniqueClasses =
      new Set(
        todaySchedules
          .map((item) => item.classId ?? item.class?.id)
          .filter((id) => id !== undefined && id !== null)
      );

    const privateCount =
      todaySchedules.filter(
        (item) =>
          (item.type ?? item.classType) === "PRIVATE"
      ).length;

    const groupCount =
      todaySchedules.filter(
        (item) =>
          (item.type ?? item.classType) === "GROUP"
      ).length;

    return {
      total: todaySchedules.length,
      classes: uniqueClasses.size,
      privateCount,
      groupCount,
    };
  }, [todaySchedules]);

  // ==========================================
  // برنامه بر اساس ساعت
  // ==========================================

  const hours = getHourRange();

  const GreetingIcon =
    greeting?.icon || Sun;

  return (
    <main
      dir="rtl"
      className="min-h-[calc(100vh-72px)] bg-background pb-16 text-neutral-800"
    >
      <div className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">

        {/* =====================================================
            HERO
        ====================================================== */}
        <section
          className="
            relative
            mb-6
            overflow-hidden
            rounded-[28px]
            border
            border-neutral-200/80
            bg-white
            px-6
            py-7
            shadow-sm
            sm:px-8
            sm:py-8
            lg:px-10
          "
        >
          <div className="pointer-events-none absolute -right-24 -top-28 h-72 w-72 rounded-full bg-primary-50 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-32 left-16 h-64 w-64 rounded-full bg-accent-50 blur-3xl" />

          <div className="relative z-10 grid gap-8 lg:grid-cols-[1fr_auto] lg:items-center">

            <div className="max-w-2xl">
              <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-primary-100 bg-primary-50 px-3 py-1.5 text-[11px] font-bold text-primary-700">
                <Sparkles size={13} />
                <span>
                  مرکز مدیریت آموزشگاه
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">
                  <GreetingIcon
                    size={23}
                    strokeWidth={2}
                  />
                </div>

                <div>
                  <p className="text-xs font-bold text-neutral-400">
                    امروز
                  </p>

                  <h1 className="mt-0.5 text-2xl font-black tracking-tight text-neutral-900 sm:text-3xl lg:text-[34px]">
                    {greeting?.text ||
                      "خوش آمدید"}
                  </h1>
                </div>
              </div>

              <p className="mt-4 max-w-xl text-sm leading-7 text-neutral-500">
                به پنل مدیریت آموزشگاه
                خوش آمدید.
                <br className="hidden sm:block" />
                همه چیز برای مدیریت
                شاگردان، اساتید،
                کلاس‌ها، حضور و غیاب و
                امور مالی در یک محیط
                یکپارچه در دسترس شماست.
              </p>

              <div className="mt-6 flex flex-wrap gap-2">
                <Link
                  href="/members/new"
                  className="
                    inline-flex
                    items-center
                    gap-2
                    rounded-xl
                    bg-primary-600
                    px-4
                    py-2.5
                    text-xs
                    font-black
                    text-white
                    shadow-sm
                    shadow-primary-200
                    transition
                    hover:-translate-y-0.5
                    hover:bg-primary-700
                    hover:shadow-md
                  "
                >
                  <UserPlus size={15} />
                  ثبت شاگرد جدید
                </Link>

                <Link
                  href="/payments"
                  className="
                    inline-flex
                    items-center
                    gap-2
                    rounded-xl
                    border
                    border-neutral-200
                    bg-white
                    px-4
                    py-2.5
                    text-xs
                    font-bold
                    text-neutral-700
                    transition
                    hover:-translate-y-0.5
                    hover:border-primary-200
                    hover:bg-primary-50
                    hover:text-primary-700
                  "
                >
                  <CreditCard size={15} />
                  مدیریت شهریه
                </Link>
              </div>
            </div>

            <div className="relative min-w-0 lg:min-w-[290px]">
              <div
                className="
                  overflow-hidden
                  rounded-3xl
                  border
                  border-neutral-200
                  bg-neutral-50/80
                  p-5
                  shadow-sm
                "
              >
                <div className="mb-4 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white text-primary-600 shadow-sm">
                      <LayoutDashboard
                        size={15}
                      />
                    </span>

                    <span className="text-[11px] font-bold text-neutral-500">
                      تاریخ و ساعت امروز
                    </span>
                  </div>

                  <span className="h-2 w-2 rounded-full bg-success-400 shadow-sm shadow-success-200" />
                </div>



                <div className="mt-4 border-t border-neutral-200/80 pt-3">
                  <p className="text-[10px] font-medium leading-5 text-neutral-400">
                    زمان و تاریخ به‌صورت زنده
                    نمایش داده می‌شود
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* =====================================================
            OVERVIEW
        ====================================================== */}
        <section className="mb-8 overflow-hidden rounded-[28px] border border-neutral-200/80 bg-white shadow-sm">
          <div className="flex flex-col gap-4 border-b border-neutral-100 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-7">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-950 text-white">
                <BarChart3 size={18} />
              </span>

              <div>
                <h2 className="text-sm font-black text-neutral-900 sm:text-base">
                  نمای کلی آموزشگاه
                </h2>

                <p className="mt-0.5 text-[11px] font-medium text-neutral-400">
                  وضعیت فعلی و آمار لحظه‌ای
                </p>
              </div>
            </div>

            <span className="w-fit rounded-full bg-neutral-50 px-3 py-1.5 text-[10px] font-bold text-neutral-400">
              اطلاعات زنده
            </span>
          </div>

          <div className="p-5 sm:p-7">
            <Status
  stats={stats}
  loading={statsLoading}
/>
          </div>
        </section>

        <AttendanceAlertsWidget />

        {/* =====================================================
            TODAY SCHEDULE
        ====================================================== */}
      <section className="mb-8 overflow-hidden rounded-[28px] border border-neutral-200/80 bg-white shadow-sm">
  <div className="flex flex-col gap-4 border-b border-neutral-100 px-6 py-5 sm:px-7">
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
          <CalendarDays size={18} />
        </span>

        <div>
          <h2 className="text-sm font-black text-neutral-900 sm:text-base">
            برنامه امروز
          </h2>

          <p className="mt-0.5 text-[11px] font-medium text-neutral-400">
            کلاس‌های امروز
          </p>
        </div>
      </div>

      <Link
        href="/schedules"
        className="inline-flex w-fit items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-[10px] font-black text-neutral-500 transition hover:border-primary-200 hover:bg-primary-50 hover:text-primary-600"
      >
        مشاهده برنامه کامل
        <ChevronLeft size={13} />
      </Link>
    </div>

    {!scheduleLoading && !scheduleError && (
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        <div className="rounded-xl bg-neutral-50 px-3 py-2.5">
          <div className="text-[9px] font-bold text-neutral-400">
            کل جلسات
          </div>

          <div className="mt-1 text-lg font-black text-neutral-900">
            {formatPersianNumber(todayStats.total)}
          </div>
        </div>

        <div className="rounded-xl bg-neutral-50 px-3 py-2.5">
          <div className="text-[9px] font-bold text-neutral-400">
            کلاس‌ها
          </div>

          <div className="mt-1 text-lg font-black text-neutral-900">
            {formatPersianNumber(todayStats.classes)}
          </div>
        </div>

        <div className="rounded-xl bg-primary-50/70 px-3 py-2.5">
          <div className="text-[9px] font-bold text-primary-500">
            گروهی
          </div>

          <div className="mt-1 text-lg font-black text-primary-700">
            {formatPersianNumber(todayStats.groupCount)}
          </div>
        </div>

        <div className="rounded-xl bg-accent-50/70 px-3 py-2.5">
          <div className="text-[9px] font-bold text-accent-500">
            خصوصی
          </div>

          <div className="mt-1 text-lg font-black text-accent-700">
            {formatPersianNumber(todayStats.privateCount)}
          </div>
        </div>
      </div>
    )}
  </div>

  <div className="p-5 sm:p-7">
    {scheduleLoading ? (
      <div className="flex min-h-[250px] items-center justify-center">
        <div className="flex items-center gap-2 text-xs font-bold text-neutral-400">
          <Loader2 size={17} className="animate-spin" />
          در حال دریافت برنامه امروز...
        </div>
      </div>
    ) : scheduleError ? (
      <div className="rounded-2xl border border-danger-100 bg-danger-50 p-5 text-center">
        <p className="text-xs font-bold text-danger-600">
          {scheduleError}
        </p>
      </div>
    ) : todaySchedules.length === 0 ? (
      <div className="flex min-h-[220px] flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-50/60 text-center">
        <CalendarDays
          size={30}
          className="text-neutral-300"
        />

        <p className="mt-3 text-sm font-black text-neutral-500">
          امروز کلاسی در برنامه ثبت نشده است.
        </p>

        <p className="mt-1 text-[10px] font-medium text-neutral-400">
          برای مدیریت برنامه می‌توانید وارد صفحه برنامه کلاس‌ها شوید.
        </p>
      </div>
    ) : (
      <div className="space-y-3">
        {[...todaySchedules]
          .sort((a, b) =>
            String(a?.startTime || "").localeCompare(
              String(b?.startTime || "")
            )
          )
          .map((schedule) => (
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
  </div>
</section>

        {/* =====================================================
            QUICK ACTIONS
        ====================================================== */}
        <section className="mb-8">
          <div className="mb-5 flex items-end justify-between gap-4">
            <div>
              <span className="mb-2 block text-[10px] font-black uppercase tracking-widest text-primary-500">
                Quick access
              </span>

              <h2 className="text-xl font-black tracking-tight text-neutral-900">
                دسترسی سریع
              </h2>

              <p className="mt-1 text-xs font-medium text-neutral-400">
                عملیات پرکاربرد را مستقیماً از اینجا انجام دهید
              </p>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {quickActions.map((action) => {
              const Icon = action.icon;

              return (
                <Link
                  key={action.href}
                  href={action.href}
                  className="
                    group
                    relative
                    flex
                    items-center
                    gap-4
                    overflow-hidden
                    rounded-2xl
                    border
                    border-neutral-200/80
                    bg-white
                    p-4
                    shadow-sm
                    transition-all
                    duration-200
                    hover:-translate-y-0.5
                    hover:border-neutral-300
                    hover:shadow-md
                    focus:outline-none
                    focus:ring-4
                    focus:ring-primary-500/10
                  "
                >
                  <span
                    className={`
                      flex h-12 w-12 shrink-0
                      items-center justify-center
                      rounded-2xl
                      transition-all
                      duration-200
                      ${action.iconClass}
                    `}
                  >
                    <Icon
                      size={21}
                      strokeWidth={2.2}
                    />
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <h3 className="truncate text-sm font-black text-neutral-900 transition-colors group-hover:text-primary-600">
                        {action.title}
                      </h3>

                      <span className="shrink-0 rounded-md bg-neutral-100 px-1.5 py-0.5 text-[9px] font-bold text-neutral-400">
                        {action.badge}
                      </span>
                    </div>

                    <p className="mt-1 truncate text-[11px] font-medium text-neutral-400">
                      {action.desc}
                    </p>
                  </div>

                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-neutral-50 text-neutral-300 transition-all group-hover:bg-primary-50 group-hover:text-primary-600">
                    <ChevronLeft size={16} />
                  </span>
                </Link>
              );
            })}
          </div>
        </section>

        {/* =====================================================
            TUITION ALERTS
        ====================================================== */}
        <section className="overflow-hidden rounded-[28px]">
          <TuitionAlertsWidget alerts={tuitionAlerts} />
        </section>

        {/* =====================================================
            FOOTER NOTE
        ====================================================== */}
        <div className="mt-8 flex items-center justify-center gap-2 text-[10px] font-medium text-neutral-400">
          <span className="h-1 w-1 rounded-full bg-neutral-300" />
          <span>Academy Manager</span>
          <span className="h-1 w-1 rounded-full bg-neutral-300" />
          <span>
            مدیریت هوشمند آموزشگاه
          </span>
        </div>
      </div>
    </main>
  );
}
