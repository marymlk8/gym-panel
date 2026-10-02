"use client";

import { useEffect, useMemo, useState , useCallback} from "react";
import {
  CalendarDays,
  RotateCcw,
  Search,
  UsersRound,
  Dumbbell,
  Layers,
  UserCheck,
  Filter
} from "lucide-react";
import ScheduleCard, { EmptyState as ScheduleEmptyState } from "@/components/schedules/ScheduleCard";
import { formatPersianNumber, toPersianDigits } from "@/lib/formatters";
import {
  Card,
  SectionHeader,
  Button,
  Badge,
  Alert
} from "@/components/ui";

const DAYS = [
  { value: "0", label: "شنبه" },
  { value: "1", label: "یکشنبه" },
  { value: "2", label: "دوشنبه" },
  { value: "3", label: "سه‌شنبه" },
  { value: "4", label: "چهارشنبه" },
  { value: "5", label: "پنج‌شنبه" },
  { value: "6", label: "جمعه" },
];

export default function SchedulesPage() {
  const [schedules, setSchedules] = useState([]);
  const [coaches, setCoaches] = useState([]);
  const [classes, setClasses] = useState([]);

  // Filters State
  const [coachId, setCoachId] = useState("");
  const [classId, setClassId] = useState("");
  const [type, setType] = useState("");
  const [dayOfWeek, setDayOfWeek] = useState("");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // بارگذاری داده‌های فیلتر اولیه (مربی‌ها و کلاس‌ها)
  async function loadFilters() {
    try {
      const [coachesRes, classesRes] = await Promise.all([
        fetch("/api/coaches", { cache: "no-store" }),
        fetch("/api/classes", { cache: "no-store" }),
      ]);

      if (coachesRes.ok && classesRes.ok) {
        const coachesData = await coachesRes.json();
        const classesData = await classesRes.json();
        setCoaches(Array.isArray(coachesData) ? coachesData : coachesData.coaches || []);
        setClasses(Array.isArray(classesData) ? classesData : classesData.classes || []);
        return;
      }

      // فال‌بک در صورتی که کاربر به عنوان مربی وارد شده باشد
      const coachRes = await fetch("/api/coach", { cache: "no-store" });
      const coachData = await coachRes.json();
      if (!coachRes.ok) throw new Error(coachData.error || "خطا در دریافت اطلاعات مربی");
      setCoaches(coachData.coach ? [coachData.coach] : []);
      setClasses(coachData.classes || []);
    } catch (err) {
      console.error("Filter loading error:", err);
    }
  }

  // بارگذاری برنامه‌های زمانی
 const loadSchedules = useCallback(async () => {
  try {
    setLoading(true);
    setError("");

    const params = new URLSearchParams();
    if (coachId) params.set("coachId", coachId);
    if (classId) params.set("classId", classId);
    if (type) params.set("type", type);

    const response = await fetch(`/api/schedules?${params.toString()}`, {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "خطا در دریافت برنامه‌ها");
    }

    setSchedules(Array.isArray(data) ? data : []);
  } catch (err) {
    setError(err.message || "خطا در دریافت برنامه‌های زمانی");
    setSchedules([]);
  } finally {
    setLoading(false);
  }
}, [coachId, classId, type]);

useEffect(() => {
  const timer = setTimeout(() => {
    void loadSchedules();
  }, 0);

  return () => clearTimeout(timer);
}, [loadSchedules]);
  // آمار جامع شامل گروهی، خصوصی، نیمه‌خصوصی و مربیان
  const stats = useMemo(() => {
    const group = schedules.filter((item) => item.type === "GROUP").length;
    const privateCount = schedules.filter((item) => item.type === "PRIVATE").length;
    const semiPrivate = schedules.filter((item) => item.type === "SEMI_PRIVATE").length;
    const uniqueCoaches = new Set(
      schedules.map((item) => item.coach?.id).filter(Boolean)
    ).size;

    return {
      total: schedules.length,
      group,
      privateCount,
      semiPrivate,
      coaches: uniqueCoaches,
    };
  }, [schedules]);

  const hasActiveFilters = Boolean(coachId || classId || type || dayOfWeek !== "");
  const visibleSchedules = useMemo(() => {
  if (!dayOfWeek) return schedules;

  return schedules.filter(
    (schedule) => String(schedule.dayOfWeek) === String(dayOfWeek)
  );
}, [schedules, dayOfWeek]);

  function resetFilters() {
    setCoachId("");
    setClassId("");
    setType("");
    setDayOfWeek("");
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl space-y-6">
        {/* ۱. هدر صفحه با دیزاین سیستم */}
        <Card className="p-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-100 text-primary-900">
                  <CalendarDays size={16} />
                </span>
                <span className="text-xs font-bold text-primary-900 uppercase tracking-wide">
                  جدول زمان‌بندی باشگاه
                </span>
              </div>
              <h1 className="text-2xl font-black text-foreground">
                برنامه‌های هفتگی و سانس‌ها
              </h1>
              <p className="mt-1 text-xs text-text-muted">
                مشاهده سانس‌های کلاس‌های گروهی، خصوصی و نیمه‌خصوصی به تفکیک روز و مربی.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                href="/classes"
                className="w-fit text-xs"
              >
                مدیریت کلاس‌ها
              </Button>
            </div>
          </div>
        </Card>

        {/* ۲. کارت‌های آمار وضعیت نوبت‌ها */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard
            icon={CalendarDays}
            label="کل برنامه‌ها"
            value={stats.total}
            color="primary"
          />
          <StatCard
            icon={UsersRound}
            label="سانس‌های گروهی"
            value={stats.group}
            color="info"
          />
          <StatCard
            icon={Dumbbell}
            label="نوبت‌های خصوصی"
            value={stats.privateCount}
            color="warning"
          />
          <StatCard
            icon={Layers}
            label="نوبت‌های نیمه‌خصوصی"
            value={stats.semiPrivate}
            color="success"
          />
        </div>

        {/* ۳. بخش فیلترهای پیشرفته */}
        <Card className="p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
            <div className="flex items-center gap-2">
              <Filter className="h-4 w-4 text-primary-800" />
              <h2 className="text-sm font-bold text-foreground">فیلتر و جستجوی برنامه</h2>
            </div>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-2.5 py-1 text-xs font-semibold text-text-muted transition hover:border-red-300 hover:text-red-600"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>پاک کردن همه فیلترها</span>
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {/* فیلتر مربی */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-muted">
                مربی مسئول
              </label>
              <select
                value={coachId}
                onChange={(e) => setCoachId(e.target.value)}
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-50"
              >
                <option value="">همه مربیان</option>
                {coaches.map((coach) => (
                  <option key={coach.id} value={coach.id}>
                    {`${coach.firstname || ""} ${coach.lastname || ""}`.trim() || "بدون نام"}
                  </option>
                ))}
              </select>
            </div>

            {/* فیلتر کلاس */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-muted">
                عنوان کلاس
              </label>
              <select
                value={classId}
                onChange={(e) => setClassId(e.target.value)}
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-50"
              >
                <option value="">همه کلاس‌ها</option>
                {classes.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.title || "بدون عنوان"}
                  </option>
                ))}
              </select>
            </div>

            {/* فیلتر نوع کلاس */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-muted">
                نوع برگزاری
              </label>
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-50"
              >
                <option value="">همه انواع کلاس</option>
                <option value="GROUP">گروهی</option>
                <option value="PRIVATE">خصوصی (۱ نفره)</option>
                <option value="SEMI_PRIVATE">نیمه‌خصوصی (تا ۵ نفر)</option>
              </select>
            </div>

            {/* فیلتر روز هفته */}
            <div>
              <label className="mb-1.5 block text-xs font-semibold text-text-muted">
                روز هفته
              </label>
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value)}
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-50"
              >
                <option value="">همه روزهای هفته</option>
                {DAYS.map((day) => (
                  <option key={day.value} value={day.value}>
                    {day.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </Card>

        {/* ۴. نمایش خطای احتمالی */}
        {error && (
          <Alert variant="danger" className="text-xs">
            {error}
          </Alert>
        )}

        {/* ۵. لیست برنامه‌ها یا حالت بارگذاری */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div
                key={index}
                className="h-56 animate-pulse rounded-2xl border border-border bg-surface-muted/60"
              />
            ))}
          </div>
        ) : visibleSchedules.length === 0 ? (
          <Card className="p-8 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-text-muted mb-3">
              <Search size={22} />
            </div>
            <p className="font-bold text-foreground text-sm">
              برنامه‌ای با فیلترهای انتخاب‌شده پیدا نشد.
            </p>
            <p className="mt-1 text-xs text-text-muted">
              می‌توانید فیلترها را تغییر دهید یا دکمه پاک کردن فیلترها را بزنید.
            </p>
            {hasActiveFilters && (
              <Button
                variant="outline"
                onClick={resetFilters}
                icon={<RotateCcw size={14} />}
                className="mt-4 text-xs"
              >
                بازنشانی فیلترها
              </Button>
            )}
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleSchedules.map((schedule) => (
              <ScheduleCard
                key={`${schedule.scheduleType || "sch"}-${schedule.id}`}
                schedule={schedule}
              />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

// کامپوننت داخلی و استاندارد کارت‌های آمار هماهنگ با تم
function StatCard({ icon: Icon, label, value, color = "primary" }) {
  const colorMap = {
    primary: "bg-primary-50 text-primary-900 border-primary-200/50",
    info: "bg-blue-50 text-blue-700 border-blue-200/50",
    warning: "bg-amber-50 text-amber-700 border-amber-200/50",
    success: "bg-emerald-50 text-emerald-700 border-emerald-200/50",
  };

  return (
    <Card className="p-4 transition hover:border-border">
      <div className="flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-text-muted">{label}</span>
        <span
          className={`flex h-8 w-8 items-center justify-center rounded-xl border ${colorMap[color] || colorMap.primary}`}
        >
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-2 text-2xl font-black text-foreground">
        {formatPersianNumber(value)}
      </div>
    </Card>
  );
}
