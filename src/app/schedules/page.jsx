"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarDays, RotateCcw, Search, UsersRound, Dumbbell } from "lucide-react";
import ScheduleCard, { EmptyState } from "@/components/schedules/ScheduleCard";
import { formatPersianNumber, toPersianDigits } from "@/lib/formatters";

const DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه"];

export default function SchedulesPage() {
  const [schedules, setSchedules] = useState([]);
  const [coaches, setCoaches] = useState([]);
  const [classes, setClasses] = useState([]);
  const [coachId, setCoachId] = useState("");
  const [classId, setClassId] = useState("");
  const [type, setType] = useState("");
  const [dayOfWeek, setDayOfWeek] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadFilters() { await Promise.resolve();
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

    const coachRes = await fetch("/api/coach", { cache: "no-store" });
    const coachData = await coachRes.json();
    if (!coachRes.ok) throw new Error(coachData.error || "خطا در دریافت اطلاعات مربی");
    setCoaches(coachData.coach ? [coachData.coach] : []);
    setClasses(coachData.classes || []);
  }

  async function loadSchedules() { await Promise.resolve();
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

      if (!response.ok) throw new Error(data.error || "خطا در دریافت برنامه‌ها");
      setSchedules(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "خطا در دریافت برنامه‌های زمانی");
      setSchedules([]);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void (async () => {
      try {
        await Promise.resolve();
        await loadFilters();
      } catch (err) {
        setError(err.message || "خطا در دریافت فیلترها");
      }
    })();
  }, []);

  useEffect(() => {
    void (async () => {
      await Promise.resolve();
      await loadSchedules();
    })();
  }, [coachId, classId, type]);

  const visibleSchedules = useMemo(
    () =>
      dayOfWeek === ""
        ? schedules
        : schedules.filter((item) => String(item.dayOfWeek) === String(dayOfWeek)),
    [schedules, dayOfWeek]
  );

  const stats = useMemo(() => {
    const group = schedules.filter((item) => item.type === "GROUP").length;
    const privateCount = schedules.filter((item) => item.type === "PRIVATE").length;
    return {
      total: schedules.length,
      group,
      privateCount,
      coaches: new Set(schedules.map((item) => item.coach?.id).filter(Boolean)).size,
    };
  }, [schedules]);

  function resetFilters() {
    setCoachId("");
    setClassId("");
    setType("");
    setDayOfWeek("");
  }

  return (
    <main className="min-h-screen bg-background p-4 text-neutral-800 md:p-8" dir="rtl">
      <div className="mx-auto max-w-7xl space-y-6">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
              <CalendarDays className="h-4 w-4" />
              برنامه زمانی باشگاه
            </div>
            <h1 className="mt-2 text-2xl font-black tracking-tight text-neutral-950 md:text-3xl">
              برنامه‌های هفتگی
            </h1>
            <p className="mt-2 text-sm leading-6 text-neutral-500">
              مشاهده برنامه کلاس‌های گروهی و زمان‌بندی اعضای کلاس‌های خصوصی.
            </p>
          </div>
        </header>

        <section className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <Stat icon={CalendarDays} label="کل برنامه‌ها" value={stats.total} />
          <Stat icon={UsersRound} label="برنامه گروهی" value={stats.group} />
          <Stat icon={Dumbbell} label="برنامه خصوصی" value={stats.privateCount} />
          <Stat icon={UsersRound} label="مربی‌های فعال در برنامه" value={stats.coaches} />
        </section>

        <section className="rounded-3xl border border-neutral-200/80 bg-white p-5 shadow-sm">
          <div className="mb-4 flex items-center gap-2">
            <Search className="h-4 w-4 text-emerald-700" />
            <h2 className="text-sm font-black text-neutral-900">فیلتر برنامه‌ها</h2>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
            <Select label="مربی" value={coachId} onChange={setCoachId}>
              <option value="">همه مربیان</option>
              {coaches.map((coach) => (
                <option key={coach.id} value={coach.id}>
                  {`${coach.firstname || ""} ${coach.lastname || ""}`.trim() || "بدون نام"}
                </option>
              ))}
            </Select>

            <Select label="کلاس" value={classId} onChange={setClassId}>
              <option value="">همه کلاس‌ها</option>
              {classes.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.title || "بدون عنوان"}
                </option>
              ))}
            </Select>

            <Select label="نوع کلاس" value={type} onChange={setType}>
              <option value="">همه انواع</option>
              <option value="GROUP">گروهی</option>
              <option value="PRIVATE">خصوصی</option>
            </Select>

            <Select label="روز هفته" value={dayOfWeek} onChange={setDayOfWeek}>
              <option value="">همه روزها</option>
              {DAYS.map((day, index) => (
                <option key={index} value={index}>{day}</option>
              ))}
            </Select>
          </div>

          <button
            type="button"
            onClick={resetFilters}
            className="mt-4 inline-flex items-center gap-2 rounded-xl border border-neutral-200 px-4 py-2 text-xs font-bold text-neutral-600 transition hover:bg-neutral-50"
          >
            <RotateCcw className="h-4 w-4" />
            پاک کردن فیلترها
          </button>
        </section>

        {error && (
          <div className="rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-bold text-red-700">
            {error}
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, index) => (
              <div key={index} className="h-64 animate-pulse rounded-3xl border border-neutral-200 bg-white" />
            ))}
          </div>
        ) : visibleSchedules.length === 0 ? (
          <EmptyState>برنامه‌ای با فیلترهای انتخاب‌شده پیدا نشد.</EmptyState>
        ) : (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
            {visibleSchedules.map((schedule) => (
              <ScheduleCard key={`${schedule.scheduleType}-${schedule.id}`} schedule={schedule} />
            ))}
          </div>
        )}
      </div>
    </main>
  );
}

function Stat({ icon: Icon, label, value }) {
  return (
    <div className="rounded-3xl border border-neutral-200/80 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between gap-3">
        <span className="text-[11px] font-bold text-neutral-400">{label}</span>
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <Icon className="h-4 w-4" />
        </span>
      </div>
      <div className="mt-3 text-2xl font-black text-neutral-900">
        {formatPersianNumber(value)}
      </div>
    </div>
  );
}

function Select({ label, value, onChange, children }) {
  return (
    <label className="block">
      <span className="mb-2 block text-xs font-bold text-neutral-500">{label}</span>
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        className="w-full rounded-2xl border border-neutral-200 bg-white px-3 py-3 text-sm font-medium text-neutral-800 outline-none transition focus:border-emerald-500 focus:ring-2 focus:ring-emerald-100"
      >
        {children}
      </select>
    </label>
  );
}
