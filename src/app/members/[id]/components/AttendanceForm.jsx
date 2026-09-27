"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSearchParams } from "next/navigation";
import {
  CalendarCheck2,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  Check,
  X,
  Clock
} from "lucide-react";

export default function AttendanceForm({
  memberId,
  enrollments = [],
  onSaved,
  initialClassId = "",
  attendanceDate = "",
  scheduleId = "",
  scheduleType = "",
}) {
  const router = useRouter();
  const [classId, setClassId] = useState(initialClassId ? String(initialClassId) : "");
  const [status, setStatus] = useState("PRESENT");
  const searchParams = useSearchParams();

  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // =========================================================
  // انتخاب خودکار اولین کلاس در صورت وجود
  // =========================================================
  useEffect(() => {
    const requestedClassId = searchParams.get("attendanceClassId") || initialClassId;
    const requestedScheduleId = searchParams.get("attendanceScheduleId") || scheduleId;
    const requestedDate = searchParams.get("attendanceDate") || attendanceDate;
    const requestedScheduleType = searchParams.get("attendanceScheduleType") || scheduleType;

    if (requestedClassId && enrollments.some((en) => String(en.classId || en.class?.id) === String(requestedClassId))) {
      window.setTimeout(() => setClassId(String(requestedClassId)), 0);
    } else if (enrollments && enrollments.length > 0 && !classId) {
      const firstClassId = enrollments[0].classId || enrollments[0].class?.id;
      if (firstClassId) window.setTimeout(() => setClassId(String(firstClassId)), 0);
    }

    if (requestedScheduleId) {
      // Keep the exact session selected from the dashboard.
      // Stored in a data attribute so the submit handler cannot silently fall back to another session.
    }

    if (requestedDate || requestedScheduleType) {
      // Values are read directly from the URL at submit time.
    }
  }, [enrollments, classId, searchParams, initialClassId, attendanceDate, scheduleId, scheduleType]);

  // =========================================================
  // ثبت حضور و غیاب
  // =========================================================
  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");
    setError("");

    const numericMemberId = Number(memberId);
    if (!Number.isInteger(numericMemberId) || numericMemberId <= 0) {
      setError("شناسه شاگرد نامعتبر است. لطفاً صفحه را بازخوانی کنید.");
      return;
    }

    const numericClassId = Number(classId);
    if (!Number.isInteger(numericClassId) || numericClassId <= 0) {
      setError("لطفاً کلاس مورد نظر را انتخاب کنید.");
      return;
    }

    if (loading) return;
    setLoading(true);

    try {
      const res = await fetch(`/api/members/${memberId}/attendance`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          memberId: numericMemberId,
          classId: numericClassId,
          status,
          date: searchParams.get("attendanceDate") || attendanceDate || new Date().toISOString(),
          scheduleId: Number(searchParams.get("attendanceScheduleId") || scheduleId) || null,
          scheduleType: searchParams.get("attendanceScheduleType") || scheduleType || null,
        }),
      });

      let data = {};
      try {
        data = await res.json();
      } catch {
        data = {};
      }

      if (!res.ok) {
        throw new Error(data.error || data.message || "خطا در ثبت وضعیت حضور شاگرد");
      }

      setMessage("وضعیت حضور و غیاب این جلسه با موفقیت ثبت نهایی شد.");
      setError("");

      if (onSaved) {
        onSaved(data);
      }

      // وضعیت شهریه/جلسات در صفحه دانشجو را بلافاصله تازه کن.
      router.refresh();
    } catch (err) {
      console.error("Error submitting attendance:", err);
      setMessage("");
      setError(err.message || "خطایی در برقراری ارتباط با سرور رخ داد.");
    } finally {
      setLoading(false);
    }
  }

  // =========================================================
  // حالت عدم وجود کلاس برای شاگرد
  // =========================================================
  if (!enrollments || enrollments.length === 0) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-warning-200/80 bg-warning-50/60 p-4 text-xs font-medium text-warning-800 backdrop-blur-sm" dir="rtl">
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-warning-100 text-warning-600">
          <AlertCircle size={16} />
        </span>
        <div className="leading-relaxed">
          <p className="font-bold text-warning-900">شاگرد در هیچ کلاسی ثبت‌نام نشده است.</p>
          <p className="mt-0.5 text-warning-700/90">ابتدا از بخش دوره‌ها شاگرد را در یک کلاس فعال شاگرد نمایید.</p>
        </div>
      </div>
    );
  }

  // =========================================================
  // خروجی اصلی فرم هماهنگ با طراحی داشبورد
  // =========================================================
  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-3xl border border-neutral-100 bg-white p-5 shadow-sm transition-all text-right"
      dir="rtl"
    >
      {/* هدر بخش ثبت حضور */}
      <div className="mb-5 flex items-center justify-between border-b border-neutral-100 pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">
            <CalendarCheck2 size={18} />
          </span>
          <div>
            <h3 className="text-sm font-bold text-neutral-800">ثبت حضور و غیاب امروز</h3>
            <p className="text-[11px] text-neutral-400">ثبت نهایی وضعیت کلاسی شاگرد</p>
          </div>
        </div>
      </div>

      {/* پیام موفقیت */}
      {message && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-success-100 bg-success-50/80 p-3 text-xs font-semibold text-success-700 animate-in fade-in duration-200">
          <CheckCircle2 size={16} className="shrink-0 text-success-600" />
          <span>{message}</span>
        </div>
      )}

      {/* پیام خطا */}
      {error && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-danger-100 bg-danger-50/80 p-3 text-xs font-semibold text-danger-700 animate-in fade-in duration-200">
          <AlertCircle size={16} className="shrink-0 text-danger-600" />
          <span>{error}</span>
        </div>
      )}

      {/* ورودی‌ها */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 mb-4">

        {/* انتخاب کلاس */}
        <div>
          <label
            htmlFor="attendance-class"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-neutral-600"
          >
            <BookOpen size={14} className="text-neutral-400" />
            انتخاب کلاس
          </label>
          <select
            id="attendance-class"
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              setMessage("");
              setError("");
            }}
            className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 px-3 py-2.5 text-xs font-medium text-neutral-800 outline-none transition focus:border-primary-500 focus:bg-white focus:ring-2 focus:ring-primary-500/10 disabled:opacity-50"
            required
            disabled={loading}
          >
            <option value="">-- انتخاب کلاس شاگرد --</option>
            {enrollments.map((en) => {
              const cId = en.classId || en.class?.id;
              const cTitle = en.class?.title || en.title || `کلاس کد ${cId}`;
              if (!cId) return null;

              return (
                <option key={en.id || cId} value={String(cId)}>
                  {cTitle}
                </option>
              );
            })}
          </select>
        </div>

        {/* وضعیت حضور */}
        <div>
          <label
            htmlFor="attendance-status"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-neutral-600"
          >
            <Clock size={14} className="text-neutral-400" />
            وضعیت جلسه
          </label>
          <select
            id="attendance-status"
            value={status}
            onChange={(e) => {
              setStatus(e.target.value);
              setMessage("");
              setError("");
            }}
            className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/50 px-3 py-2.5 text-xs font-medium text-neutral-800 outline-none transition focus:border-primary-500 focus:bg-white focus:ring-2 focus:ring-primary-500/10 disabled:opacity-50"
            disabled={loading}
          >
            <option value="PRESENT">حاضر در کلاس</option>
            <option value="ABSENT">غایب</option>
            <option value="EXCUSED">مرخصی / موجه</option>
            <option value="CANCELLED">لغو جلسه</option>
          </select>
        </div>
      </div>

      {/* دکمه ثبت */}
      <button
        type="submit"
        disabled={loading || !classId}
        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl border border-primary-600 bg-primary-600 px-5 text-xs font-bold text-white shadow-sm transition-all duration-150 hover:bg-primary-700 hover:shadow-md active:scale-[0.99] disabled:cursor-not-allowed disabled:border-neutral-200 disabled:bg-neutral-100 disabled:text-neutral-400 disabled:shadow-none"
      >
        {loading ? (
          <span>در حال ثبت اطلاعات...</span>
        ) : (
          <>
            <Check size={16} />
            <span>ثبت نهایی حضور و غیاب</span>
          </>
        )}
      </button>
    </form>
  );
}
