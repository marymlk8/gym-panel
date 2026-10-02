"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

export default function MemberEnrollmentManager({
  memberId,
  availableClasses = [],
  enrolledClassIds = [],
}) {
  const [selectedClassId, setSelectedClassId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const router = useRouter();

  // فیلتر کلاس‌هایی که شاگرد هنوز در آن‌ها ثبت‌نام نکرده است
  const unEnrolledClasses = availableClasses.filter(
    (c) => !enrolledClassIds.includes(c.id)
  );

  const handleEnroll = async (e) => {
  e.preventDefault();

  if (!selectedClassId) {
    setError("لطفاً یک کلاس را انتخاب کنید");
    return;
  }

  setLoading(true);
  setError("");
  setSuccess("");

  try {
    const res = await fetch(`/api/enrollments/${selectedClassId}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        memberId: Number(memberId),
        classId: Number(selectedClassId),
      }),
    });

    const contentType = res.headers.get("content-type") || "";

    const data = contentType.includes("application/json")
      ? await res.json()
      : {};

    if (!res.ok) {
      throw new Error(
        data.error || "خطا در ثبت‌نام کلاس"
      );
    }

    setSuccess("شاگرد با موفقیت به کلاس اضافه شد!");
    setSelectedClassId("");
    router.refresh();
  } catch (err) {
    setError(
      err?.message || "خطا در ثبت‌نام کلاس"
    );
  } finally {
    setLoading(false);
  }
};

  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-neutral-100 mb-8">
      <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4 pb-4 border-b border-neutral-100">
        <div>
          <h3 className="text-lg font-bold text-neutral-800">
            ثبت‌نام در کلاس جدید
          </h3>
          <p className="text-xs text-neutral-500 mt-1">
            کلاس مورد نظر را انتخاب کنید تا به دوره‌های این شاگرد اضافه شود.
          </p>
        </div>
      </div>

      <form onSubmit={handleEnroll} className="mt-4 flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
        <div className="flex-1">
          <select
            value={selectedClassId}
            onChange={(e) => {
              setSelectedClassId(e.target.value);
              setError("");
            }}
            disabled={loading || unEnrolledClasses.length === 0}
            className="w-full bg-neutral-50 border border-neutral-200 rounded-xl px-4 py-2.5 text-sm text-neutral-700 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-60"
          >
            <option value="">
              {unEnrolledClasses.length === 0
                ? "کلاسی برای ثبت‌نام وجود ندارد (در همه کلاس‌ها شاگرد است)"
                : "-- انتخاب کلاس --"}
            </option>
            {unEnrolledClasses.map((cls) => (
              <option key={cls.id} value={cls.id}>
                {cls.title} {cls.coach ? `(مربی: ${cls.coach.firstname} ${cls.coach.lastname})` : ""}
              </option>
            ))}
          </select>
        </div>

        <button
          type="submit"
          disabled={loading || !selectedClassId}
          className="bg-primary-600 hover:bg-primary-700 text-white font-medium text-sm px-6 py-2.5 rounded-xl transition-all shadow-sm hover:shadow disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
        >
          {loading ? (
            <span>در حال ثبت...</span>
          ) : (
            <>
              <span>+</span>
              <span>افزودن به کلاس</span>
            </>
          )}
        </button>
      </form>

      {error && (
        <div className="mt-3 p-3 bg-danger-50 text-danger-600 text-xs rounded-xl border border-danger-100">
          {error}
        </div>
      )}

      {success && (
        <div className="mt-3 p-3 bg-success-50 text-success-600 text-xs rounded-xl border border-success-100">
          {success}
        </div>
      )}
    </div>
  );
}
