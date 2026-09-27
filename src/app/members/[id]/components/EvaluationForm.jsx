"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { formatPersianDate } from "@/lib/formatters";

const GRADES = [
  { value: "A_PLUS", label: "A+" },
  { value: "A", label: "A" },
  { value: "B_PLUS", label: "B+" },
  { value: "B", label: "B" },
  { value: "C_PLUS", label: "C+" },
  { value: "C", label: "C" },
  { value: "D", label: "D" },
];

export default function EvaluationForm({
  memberId,
  classId,
  tuitionPeriodId,
  attendanceId,
  attendanceDate = null,
  existingEvaluation = null,
  onSaved,
}) {
  const router = useRouter();
  const [grade, setGrade] = useState(existingEvaluation?.grade || "");
  const [note, setNote] = useState(existingEvaluation?.note || "");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();

    if (!grade) {
      setError("لطفاً نمره شاگرد را انتخاب کنید.");
      return;
    }

    setLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch(
        `/api/members/${memberId}/evaluations`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            classId,
            tuitionPeriodId,
            attendanceId,
            grade,
            note,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || "ثبت ارزیابی با خطا مواجه شد."
        );
      }

      setMessage("ارزیابی با موفقیت ثبت شد.");

      if (onSaved) {
        onSaved(data.evaluation);
      }

      router.refresh();
    } catch (err) {
      setError(
        err.message || "خطا در ثبت ارزیابی."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-2xl border border-neutral-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-5">
        <h3 className="text-base font-bold text-neutral-900">
          ارزیابی جلسه
        </h3>

        <p className="mt-1 text-sm text-neutral-500">
          نمره عملکرد شاگرد را برای جلسه انتخاب‌شده ثبت کنید.
        </p>
        {attendanceDate && (
          <p className="mt-2 text-xs font-bold text-primary-600">
            تاریخ جلسه: {formatPersianDate(attendanceDate)}
          </p>
        )}
      </div>

      <div className="mb-5">
        <label className="mb-2 block text-sm font-medium text-neutral-700">
          نمره
        </label>

        <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
          {GRADES.map((item) => {
            const selected = grade === item.value;

            return (
              <button
                key={item.value}
                type="button"
                onClick={() => {
                  setGrade(item.value);
                  setError("");
                  setMessage("");
                }}
                className={`rounded-xl border px-3 py-3 text-sm font-bold transition ${
                  selected
                    ? "border-info-600 bg-info-600 text-white shadow-sm"
                    : "border-neutral-200 bg-neutral-50 text-neutral-700 hover:border-info-300 hover:bg-info-50"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="mb-5">
        <label
          htmlFor="evaluation-note"
          className="mb-2 block text-sm font-medium text-neutral-700"
        >
          توضیح مدرس
          <span className="mr-1 text-xs font-normal text-neutral-400">
            (اختیاری)
          </span>
        </label>

        <textarea
          id="evaluation-note"
          value={note}
          onChange={(event) => {
            setNote(event.target.value);
            setMessage("");
          }}
          rows={4}
          placeholder="مثلاً پیشرفت خوبی در مکالمه داشته است..."
          className="w-full resize-none rounded-xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm text-neutral-800 outline-none transition placeholder:text-neutral-400 focus:border-info-500 focus:bg-white focus:ring-2 focus:ring-info-100"
        />
      </div>

      {error && (
        <div className="mb-4 rounded-xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm text-danger-700">
          {error}
        </div>
      )}

      {message && (
        <div className="mb-4 rounded-xl border border-success-200 bg-success-50 px-4 py-3 text-sm text-success-700">
          {message}
        </div>
      )}

      <div className="flex justify-end">
        <button
          type="submit"
          disabled={loading || !grade}
          className="rounded-xl bg-neutral-900 px-5 py-3 text-sm font-semibold text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {loading
            ? "در حال ثبت..."
            : existingEvaluation
              ? "ویرایش ارزیابی"
              : "ثبت ارزیابی"}
        </button>
      </div>
    </form>
  );
}
