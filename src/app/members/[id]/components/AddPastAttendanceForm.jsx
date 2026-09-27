"use client";

import { useState } from "react";
import moment from "moment-jalaali";
import {
  CalendarDays,
  FileText,
  GraduationCap,
  UserCheck,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Send,
} from "lucide-react";

export default function AddPastAttendanceForm({ memberId, onSuccess }) {
  const [status, setStatus] = useState("PRESENT");
  const [note, setNote] = useState("");
  const [attendDate, setAttendDate] = useState(""); // تاریخ شمسی
  const [classId, setClassId] = useState(2); // مقدار پیش‌فرض کلاس
  const [loading, setLoading] = useState(false);
  const [feedback, setFeedback] = useState({ type: "", message: "" });

  // لیست کلاس‌ها (در صورت نیاز می‌توانید در آینده به صورت props هم پاس دهید)
  const classes = [
    { id: 1, name: "کلاس عمومی" },
    { id: 2, name: "کلاس خصوصی" },
  ];

  async function handleSubmit(e) {
    e.preventDefault();
    setFeedback({ type: "", message: "" });

    if (!classId) {
      setFeedback({
        type: "error",
        message: "لطفاً کلاس مد نظر را انتخاب کنید.",
      });
      return;
    }

    if (!attendDate.trim().match(/^\d{4}\/\d{1,2}\/\d{1,2}$/)) {
      setFeedback({
        type: "error",
        message: "فرمت تاریخ صحیح نیست (مثال معتبر: 1403/08/14)",
      });
      return;
    }

    const m = moment(attendDate.trim(), "jYYYY/jM/jD");
    if (!m.isValid()) {
      setFeedback({
        type: "error",
        message: "تاریخ شمسی واردشده در تقویم معتبر نیست.",
      });
      return;
    }

    const gregorianDate = m.format("YYYY-MM-DD");
    setLoading(true);

    try {
      const res = await fetch(`/api/members/${memberId}/attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: Number(classId),
          status,
          note: note.trim() || null,
          date: gregorianDate,
        }),
      });

      const data = await res.json();

      if (res.ok) {
        setFeedback({
          type: "success",
          message: "جلسه گذشته با موفقیت در سوابق شاگرد ثبت گردید.",
        });
        setAttendDate("");
        setNote("");
        if (onSuccess) onSuccess();
      } else {
        setFeedback({
          type: "error",
          message: data.error || "خطا در ثبت جلسه، لطفاً دوباره تلاش کنید.",
        });
      }
    } catch (err) {
      console.error("Attendance submission error:", err);
      setFeedback({
        type: "error",
        message: "خطای ارتباط با سرور. اتصال اینترنت خود را بررسی کنید.",
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-right" dir="rtl">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* انتخاب کلاس */}
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-neutral-700">
            <GraduationCap size={15} className="text-primary-600" />
            انتخاب کلاس
          </label>
          <select
            value={classId}
            onChange={(e) => setClassId(Number(e.target.value))}
            className="w-full rounded-2xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs font-medium text-neutral-700 shadow-xs transition-all focus:border-primary-500 focus:outline-hidden focus:ring-3 focus:ring-primary-500/10"
            required
          >
            {classes.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        {/* وضعیت حضور */}
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-neutral-700">
            <UserCheck size={15} className="text-primary-600" />
            وضعیت حضور
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full rounded-2xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs font-medium text-neutral-700 shadow-xs transition-all focus:border-primary-500 focus:outline-hidden focus:ring-3 focus:ring-primary-500/10"
          >
            <option value="PRESENT">حاضر</option>
            <option value="ABSENT">غایب</option>
            <option value="EXCUSED">مرخصی / موجه</option>
            <option value="LATE">تأخیر</option>
          </select>
        </div>

        {/* تاریخ شمسی */}
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-neutral-700">
            <CalendarDays size={15} className="text-primary-600" />
            تاریخ جلسه (شمسی)
          </label>
          <input
            type="text"
            placeholder="مثال: 1403/08/14"
            value={attendDate}
            onChange={(e) => setAttendDate(e.target.value)}
            dir="ltr"
            className="w-full rounded-2xl border border-neutral-200 bg-white px-3.5 py-2.5 text-left text-xs font-medium text-neutral-700 placeholder:text-neutral-400 shadow-xs transition-all focus:border-primary-500 focus:outline-hidden focus:ring-3 focus:ring-primary-500/10"
            required
          />
        </div>

        {/* یادداشت اختیاری */}
        <div>
          <label className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-neutral-700">
            <FileText size={15} className="text-primary-600" />
            یادداشت / توضیحات
          </label>
          <input
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full rounded-2xl border border-neutral-200 bg-white px-3.5 py-2.5 text-xs font-medium text-neutral-700 placeholder:text-neutral-400 shadow-xs transition-all focus:border-primary-500 focus:outline-hidden focus:ring-3 focus:ring-primary-500/10"
            placeholder="توضیح کوتاه در مورد جلسه (اختیاری)"
          />
        </div>
      </div>

      {/* پیام بازخورد */}
      {feedback.message && (
        <div
          className={`flex items-center gap-2 rounded-2xl p-3 text-xs font-medium ${
            feedback.type === "success"
              ? "border border-success-100 bg-success-50/80 text-success-700"
              : "border border-danger-100 bg-danger-50/80 text-danger-700"
          }`}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 size={16} className="shrink-0" />
          ) : (
            <AlertCircle size={16} className="shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* دکمه ارسال */}
      <div className="pt-2">
        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-2xl bg-primary-600 py-3 text-xs font-bold text-white shadow-xs transition-all duration-200 hover:bg-primary-700 hover:shadow-md disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.99]"
        >
          {loading ? (
            <>
              <Loader2 size={16} className="animate-spin" />
              <span>در حال ذخیره‌سازی...</span>
            </>
          ) : (
            <>
              <Send size={15} />
              <span>ثبت جلسه گذشته</span>
            </>
          )}
        </button>
      </div>
    </form>
  );
}
