"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { CalendarCheck2, CheckCircle2, Check, X, MinusCircle } from "lucide-react";
import { Alert, Segmented, Select, Field } from "@/components/ui";

/** تاریخ امروز به وقت تهران با فرمت YYYY-MM-DD (نه UTC، تا نزدیک نیمه‌شب روز اشتباه ثبت نشود) */
function todayInTehran() {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Tehran",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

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
  const searchParams = useSearchParams();

  const [classId, setClassId] = useState(initialClassId ? String(initialClassId) : "");
  const [status, setStatus] = useState("PRESENT");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  // پارامترهای جلسه‌ی انتخاب‌شده از داشبورد/هشدار (اولویت با URL)
  const sessionDate = searchParams.get("attendanceDate") || attendanceDate;
  const sessionScheduleId = searchParams.get("attendanceScheduleId") || scheduleId;
  const sessionScheduleType = searchParams.get("attendanceScheduleType") || scheduleType;
  const requestedClassId = searchParams.get("attendanceClassId") || initialClassId;
  const fromDashboard = Boolean(sessionScheduleId);

  // انتخاب خودکار کلاس
  useEffect(() => {
  const inEnrollments = (id) =>
    enrollments.some(
      (en) => String(en.classId || en.class?.id) === String(id)
    );

  if (requestedClassId && inEnrollments(requestedClassId)) {
    Promise.resolve().then(() => {
      setClassId(String(requestedClassId));
    });
  } else if (enrollments.length > 0 && !classId) {
    const firstClassId =
      enrollments[0].classId || enrollments[0].class?.id;

    if (firstClassId) {
      Promise.resolve().then(() => {
        setClassId(String(firstClassId));
      });
    }
  }
}, [enrollments, classId, requestedClassId]);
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

    // اگر جلسه‌ی مشخصی انتخاب شده ولی تاریخش نیست، هرگز بی‌صدا روی امروز ثبت نکن
    if (sessionScheduleId && !sessionDate) {
      setError("تاریخ جلسه مشخص نیست. لطفاً دوباره از لیست هشدارها وارد شوید.");
      return;
    }

    if (loading) return;
    setLoading(true);

    try {
      const res = await fetch(`/api/members/${memberId}/attendance`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: numericMemberId,
          classId: numericClassId,
          status,
          date: sessionDate || todayInTehran(),
          scheduleId: Number(sessionScheduleId) || null,
          scheduleType: sessionScheduleType || null,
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

      if (onSaved) onSaved(data);

      // وضعیت شهریه/جلسات در صفحه شاگرد را بلافاصله تازه کن
      router.refresh();
    } catch (err) {
      console.error("Error submitting attendance:", err);
      setMessage("");
      setError(err.message || "خطایی در برقراری ارتباط با سرور رخ داد.");
    } finally {
      setLoading(false);
    }
  }

  if (!enrollments || enrollments.length === 0) {
    return (
      <Alert variant="warning">
        <p className="font-bold">شاگرد در هیچ کلاسی ثبت‌نام نشده است.</p>
        <p className="mt-0.5 font-medium">ابتدا او را در یک کلاس ثبت‌نام کنید.</p>
      </Alert>
    );
  }

  const multiple = enrollments.length > 1;

  const statusOptions = [
    { value: "PRESENT", label: "حاضر", icon: Check },
    { value: "ABSENT", label: "غایب", icon: X },
    { value: "EXCUSED", label: "موجه", icon: MinusCircle },
  ];

  return (
    <form onSubmit={handleSubmit} className="rounded-xl border border-border bg-white p-4 text-right sm:p-5" dir="rtl">
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
          <CalendarCheck2 size={19} />
        </span>
        <div>
          <h3 className="text-sm font-extrabold text-foreground">
            {fromDashboard && sessionDate ? "ثبت حضور جلسه‌ی انتخاب‌شده" : "ثبت حضور امروز"}
          </h3>
          <p className="t-caption">
            {fromDashboard && sessionDate
              ? `جلسه‌ی ${new Date(`${sessionDate.slice(0, 10)}T12:00:00+03:30`).toLocaleDateString("fa-IR", { timeZone: "Asia/Tehran" })}`
              : "وضعیت را انتخاب و ثبت کنید"}
          </p>
        </div>
      </div>

      {message && <Alert variant="success" className="mb-4">{message}</Alert>}
      {error && <Alert variant="danger" className="mb-4">{error}</Alert>}

      {multiple && (
        <Field label="کلاس" htmlFor="attendance-class" className="mb-4">
          <Select
            id="attendance-class"
            value={classId}
            onChange={(e) => {
              setClassId(e.target.value);
              setMessage("");
              setError("");
            }}
            required
            disabled={loading}
            empty="انتخاب کلاس"
          >
            {enrollments.map((en) => {
              const cId = en.classId || en.class?.id;
              if (!cId) return null;
              return (
                <option key={en.id || cId} value={String(cId)}>
                  {en.class?.title || en.title || `کلاس کد ${cId}`}
                </option>
              );
            })}
          </Select>
        </Field>
      )}

      <Segmented
        name="attendance-status"
        value={status}
        onChange={(v) => {
          setStatus(v);
          setMessage("");
          setError("");
        }}
        options={statusOptions}
        disabled={loading}
      />

      <button
        type="submit"
        disabled={loading || !classId}
        className="mt-4 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary-800 px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-primary-900 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500 disabled:shadow-none"
      >
        {loading ? "در حال ثبت..." : (<><CheckCircle2 size={17} /> ثبت حضور و غیاب</>)}
      </button>

      <button
        type="button"
        onClick={() => setStatus("CANCELLED")}
        disabled={loading}
        className={`mt-2 w-full rounded-xl py-2 text-[11px] font-bold transition-colors ${status === "CANCELLED" ? "bg-warning-50 text-warning-800" : "text-text-muted hover:text-foreground"}`}
      >
        {status === "CANCELLED" ? "حالت انتخاب‌شده: لغو جلسه (برای ثبت، دکمه‌ی بالا را بزنید)" : "این جلسه لغو شده است؟"}
      </button>
    </form>
  );
}
