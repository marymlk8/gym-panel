"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import AttendanceForm from "../components/AttendanceForm";
import AddPastAttendanceForm from "../components/AddPastAttendanceForm";
import AttendanceList from "../components/AttendanceList";

export default function AttendancePage() {
  const params = useParams();
  const memberId = Number(params.id);

  const [enrollments, setEnrollments] = useState([]);
  const [attendances, setAttendances] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // بارگذاری داده‌ها از endpoint اختصاصی حضور و غیاب
  async function loadData() { await Promise.resolve();
    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/members/${memberId}/attendance`);
      if (!res.ok) throw new Error("خطا در دریافت اطلاعات شاگرد");
      const data = await res.json();
      setEnrollments(data.enrollments || []);
      setAttendances(data.attendances || []);
    } catch (err) {
      console.error("AttendancePage load error:", err);
      setError(err.message || "خطای شبکه");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (!memberId) return;
    void (async () => {
      await Promise.resolve();
      await loadData();
    })();
  }, [memberId]);

  if (!memberId) {
    return <p className="p-6 text-danger-600">شناسه شاگرد نامعتبر است.</p>;
  }

  if (loading) {
    return (
      <div className="p-6 max-w-2xl mx-auto bg-neutral-100 rounded">
        <p className="text-neutral-500 animate-pulse text-center">در حال بارگذاری اطلاعات...</p>
      </div>
    );
  }

  return (
    <div className="p-6 max-w-2xl mx-auto bg-neutral-100 rounded">
      <h1 className="text-2xl font-bold mb-4">ثبت جلسه برای شاگرد</h1>

      {error && (
        <p className="mb-4 text-center text-danger-600 bg-danger-50 border border-danger-200 rounded-lg py-2">
          {error}
        </p>
      )}

      {/* فرم حضور امروز با لیست کلاس‌های ثبت‌نامی */}
      <AttendanceForm
        memberId={memberId}
        enrollments={enrollments}
        onSaved={loadData}
      />

      <AddPastAttendanceForm
        memberId={memberId}
        enrollments={enrollments}
        onSaved={loadData}
      />

      {/* لیست حضورها */}
      <AttendanceList attendances={attendances} />
    </div>
  );
}
