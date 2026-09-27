"use client";

import { toast } from "@/components/ui/ToastProvider";
import { useCallback, useEffect, useMemo, useState, use } from "react";
import Link from "next/link";
import {
  PRIVATE_SLOT_CAPACITY,
  SEMI_PRIVATE_SLOT_CAPACITY,
} from "@/lib/classConstants";
import { toPersianDigits } from "@/lib/formatters";

const DAYS = [
{ value: 0, label: "شنبه" },
{ value: 1, label: "یکشنبه" },
{ value: 2, label: "دوشنبه" },
{ value: 3, label: "سه‌شنبه" },
{ value: 4, label: "چهارشنبه" },
{ value: 5, label: "پنج‌شنبه" },
{ value: 6, label: "جمعه" },
];

function getDayName(value) {
const day = DAYS.find((item) => item.value === Number(value));
return day?.label || "-";
}

function scheduleKey(item) {
return [
Number(item.dayOfWeek),
String(item.startTime || ""),
String(item.endTime || ""),
].join("|");
}

function getMemberName(member) {
if (!member) return "شاگرد";
return `${member.firstname || ""} ${member.lastname || ""}`.trim() || "شاگرد";
}

export default function ClassDetailsPage({ params }) {
const resolvedParams = use(params);
const classId = resolvedParams.id;

const [classData, setClassData] = useState(null);
const [allMembers, setAllMembers] = useState([]);
const [schedules, setSchedules] = useState([]);

const [selectedMemberId, setSelectedMemberId] = useState("");

const [dayOfWeek, setDayOfWeek] = useState("");
const [startTime, setStartTime] = useState("");
const [endTime, setEndTime] = useState("");
const [scheduleMemberId, setScheduleMemberId] = useState("");

const [editingSchedule, setEditingSchedule] = useState(null);
const [editDayOfWeek, setEditDayOfWeek] = useState("");
const [editStartTime, setEditStartTime] = useState("");
const [editEndTime, setEditEndTime] = useState("");
const [editMemberId, setEditMemberId] = useState("");

const [loading, setLoading] = useState(true);
const [submitting, setSubmitting] = useState(false);
const [scheduleSubmitting, setScheduleSubmitting] = useState(false);
const [savingEdit, setSavingEdit] = useState(false);

const [message, setMessage] = useState("");
const [error, setError] = useState("");

const isGroupClass = classData?.type === "GROUP";
const isPrivateClass = classData?.type === "PRIVATE";
const isSemiPrivateClass = classData?.type === "SEMI_PRIVATE";
const isClassActive = classData?.isActive !== false;

const loadData = useCallback(async () => { await Promise.resolve();
try {
setLoading(true);
setError("");


  const [classRes, membersRes] = await Promise.all([
    fetch(`/api/classes/${classId}`, {
      cache: "no-store",
    }),
    fetch("/api/members", {
      cache: "no-store",
    }),
  ]);

  if (!classRes.ok) {
    throw new Error("خطا در دریافت اطلاعات کلاس");
  }

  if (!membersRes.ok) {
    throw new Error("خطا در دریافت لیست شاگردان");
  }

  const [classJson, membersJson] = await Promise.all([
    classRes.json(),
    membersRes.json(),
  ]);

  setClassData(classJson);

  const members = Array.isArray(membersJson)
    ? membersJson
    : Array.isArray(membersJson.members)
    ? membersJson.members
    : [];

  setAllMembers(members);
} catch (err) {
  setError(err.message || "خطا در ارتباط با سرور");
} finally {
  setLoading(false);
}


}, [classId]);

const loadSchedules = useCallback(async () => { await Promise.resolve();
try {
const res = await fetch(
`/api/classes/${classId}/schedules`,
{
cache: "no-store",
}
);


  if (!res.ok) {
    return;
  }

  const data = await res.json();

  setSchedules(Array.isArray(data) ? data : []);
} catch (err) {
  console.error("خطا در دریافت برنامه‌های زمانی:", err);
}


}, [classId]);

useEffect(() => {
if (!classId) return;

const timer = setTimeout(() => {
  void Promise.all([loadData(), loadSchedules()]);
}, 0);

return () => clearTimeout(timer);
}, [classId, loadData, loadSchedules]);

const enrolledStudents = useMemo(() => classData?.enrollments || [], [classData?.enrollments]);

const enrolledMemberIds = useMemo(
() =>
new Set(
enrolledStudents.map(
(item) => item.memberId ?? item.member?.id
)
),
[enrolledStudents]
);

const availableMembers = allMembers.filter(
(member) => !enrolledMemberIds.has(member.id)
);

/*

* در نیمه‌خصوصی:
*
* چند MemberSchedule با day/start/end یکسان
* یک نوبت مشترک محسوب می‌شوند.
  */
  const semiPrivateSlots = useMemo(() => {
  if (!isSemiPrivateClass) return [];


const groups = new Map();



schedules.forEach((schedule) => {
  const key = scheduleKey(schedule);

  if (!groups.has(key)) {
    groups.set(key, {
      key,
      dayOfWeek: Number(schedule.dayOfWeek),
      startTime: schedule.startTime,
      endTime: schedule.endTime,
      members: [],
    });
  }

  groups.get(key).members.push(schedule);
});

return Array.from(groups.values()).sort((a, b) => {
  if (a.dayOfWeek !== b.dayOfWeek) {
    return a.dayOfWeek - b.dayOfWeek;
  }

  return String(a.startTime).localeCompare(
    String(b.startTime)
  );
});


}, [schedules, isSemiPrivateClass]);

async function handleEnroll(event) {
event.preventDefault();


if (!isClassActive) {
  setError(
    "این کلاس آرشیو شده و امکان ثبت‌نام شاگرد جدید وجود ندارد."
  );
  return;
}

if (!selectedMemberId) {
  setError("لطفاً یک شاگرد انتخاب کنید.");
  return;
}

try {
  setSubmitting(true);
  setError("");
  setMessage("");

  const res = await fetch(`/api/enrollments/${classId}`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      memberId: Number(selectedMemberId),
      classId: Number(classId),
    }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(
      data.error || "خطا در افزودن شاگرد به کلاس"
    );
  }

  setMessage("شاگرد با موفقیت به کلاس اضافه شد.");
  setSelectedMemberId("");

  await loadData();
} catch (err) {
  setError(err.message);
} finally {
  setSubmitting(false);
}


}

async function handleAddSchedule(event) {
event.preventDefault();


if (!isClassActive) {
  setError(
    "این کلاس آرشیو شده و امکان تغییر برنامه زمانی آن وجود ندارد."
  );
  return;
}

if (dayOfWeek === "") {
  setError("لطفاً روز نوبت را انتخاب کنید.");
  return;
}

if (!startTime || !endTime) {
  setError("ساعت شروع و پایان را وارد کنید.");
  return;
}

if (startTime >= endTime) {
  setError("ساعت پایان باید بعد از ساعت شروع باشد.");
  return;
}

/*
 * PRIVATE و SEMI_PRIVATE هر دو MemberSchedule دارند.
 * تفاوت ظرفیت است:
 * PRIVATE = 1
 * SEMI_PRIVATE = 5
 */
if (!isGroupClass && !scheduleMemberId) {
  setError("لطفاً شاگرد مورد نظر را انتخاب کنید.");
  return;
}

if (isSemiPrivateClass) {
  const sameSlot = schedules.filter(
    (item) =>
      Number(item.dayOfWeek) === Number(dayOfWeek) &&
      item.startTime === startTime &&
      item.endTime === endTime
  );

  if (sameSlot.length >= SEMI_PRIVATE_SLOT_CAPACITY) {
    setError(
      `این نوبت نیمه‌خصوصی ظرفیتش تکمیل است. حداکثر ${toPersianDigits(
        SEMI_PRIVATE_SLOT_CAPACITY
      )} شاگرد می‌توانند در یک نوبت باشند.`
    );
    return;
  }
}

if (isPrivateClass) {
  const sameSlot = schedules.filter(
    (item) =>
      Number(item.dayOfWeek) === Number(dayOfWeek) &&
      item.startTime === startTime &&
      item.endTime === endTime
  );

  if (sameSlot.length >= PRIVATE_SLOT_CAPACITY) {
    setError(
      "این نوبت خصوصی قبلاً برای یک شاگرد ثبت شده است."
    );
    return;
  }
}

try {
  setScheduleSubmitting(true);
  setError("");
  setMessage("");

  const body = {
    dayOfWeek: Number(dayOfWeek),
    startTime,
    endTime,
  };

  if (!isGroupClass) {
    body.memberId = Number(scheduleMemberId);
    body.studentId = Number(scheduleMemberId);
  }

  const res = await fetch(
    `/api/classes/${classId}/schedules`,
    {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );

  const data = await res.json();

  if (!res.ok) {
    throw new Error(
      data.error || "خطا در ثبت نوبت"
    );
  }

  setMessage("نوبت با موفقیت ثبت شد.");

  setDayOfWeek("");
  setStartTime("");
  setEndTime("");
  setScheduleMemberId("");

  await loadSchedules();
} catch (err) {
  setError(err.message);
} finally {
  setScheduleSubmitting(false);
}


}

function openEdit(schedule) {
setEditingSchedule(schedule);


setEditDayOfWeek(
  Number(schedule.dayOfWeek)
);
setEditStartTime(schedule.startTime || "");
setEditEndTime(schedule.endTime || "");

setEditMemberId(
  schedule.memberId ??
    schedule.member?.id ??
    schedule.enrollment?.memberId ??
    ""
);


}

async function handleSaveEdit(event) {
event.preventDefault();


if (!editingSchedule) return;

if (!isClassActive) {
  toast.error(
    "این کلاس آرشیو شده و امکان تغییر برنامه زمانی آن وجود ندارد."
  );
  return;
}

if (editDayOfWeek === "") {
  toast.error("لطفاً روز را انتخاب کنید.");
  return;
}

if (!editStartTime || !editEndTime) {
  toast.error("ساعت شروع و پایان الزامی است.");
  return;
}

if (editStartTime >= editEndTime) {
  toast.error("ساعت پایان باید بعد از ساعت شروع باشد.");
  return;
}

if (!isGroupClass && !editMemberId) {
  toast.error("لطفاً شاگرد را انتخاب کنید.");
  return;
}

/*
 * ظرفیت را برای مقصد جدید هم کنترل می‌کنیم.
 * خود آی‌پی‌آی نیز باید همین کنترل را انجام دهد.
 */
if (!isGroupClass) {
  const destination = schedules.filter(
    (item) =>
      item.id !== editingSchedule.id &&
      Number(item.dayOfWeek) === Number(editDayOfWeek) &&
      item.startTime === editStartTime &&
      item.endTime === editEndTime
  );

  const limit = isPrivateClass ? 1 : 5;

  if (destination.length >= limit) {
    toast.error(
      isPrivateClass
        ? "این نوبت خصوصی قبلاً یک شاگرد دارد."
        : "این نوبت نیمه‌خصوصی تکمیل است. حداکثر ۵ شاگرد."
    );
    return;
  }
}

try {
  setSavingEdit(true);

  const body = {
    dayOfWeek: Number(editDayOfWeek),
    startTime: editStartTime,
    endTime: editEndTime,
  };

  if (!isGroupClass) {
    body.memberId = Number(editMemberId);
    body.studentId = Number(editMemberId);
  }

  const res = await fetch(
    `/api/classes/${classId}/schedules/${editingSchedule.id}`,
    {
      method: "PATCH",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify(body),
    }
  );

  const data = await res.json();

  if (!res.ok) {
    throw new Error(
      data.error || "خطا در ویرایش نوبت"
    );
  }

  toast.success("نوبت با موفقیت ویرایش شد.");

  setEditingSchedule(null);

  await loadSchedules();
} catch (err) {
  toast.error(
    err.message || "خطا در ویرایش نوبت"
  );
} finally {
  setSavingEdit(false);
}


}

async function handleDeleteSchedule(schedule) {
  const confirmMessage = isSemiPrivateClass
    ? "آیا از حذف این شاگرد از این نوبت اطمینان دارید؟"
    : isPrivateClass
    ? "آیا از حذف این نوبت خصوصی اطمینان دارید؟"
    : "آیا از حذف این برنامه زمانی اطمینان دارید؟";

  if (!confirm(confirmMessage)) {
    return;
  }

  try {
    const res = await fetch(
      `/api/classes/${classId}/schedules/${schedule.id}`,
      {
        method: "DELETE",
      }
    );

    const data = await res.json();

    if (!res.ok) {
      throw new Error(
        data.error ||
          (isSemiPrivateClass
            ? "خطا در حذف شاگرد از نوبت"
            : "خطا در حذف برنامه زمانی")
      );
    }

    if (isSemiPrivateClass) {
      toast.success("شاگرد با موفقیت از این نوبت حذف شد.");
    } else if (isPrivateClass) {
      toast.success("نوبت خصوصی با موفقیت حذف شد.");
    } else {
      setMessage("برنامه زمانی با موفقیت حذف شد.");
    }

    await loadSchedules();
  } catch (err) {
    if (isSemiPrivateClass) {
      toast.error(
        err.message || "خطا در حذف شاگرد از نوبت"
      );
    } else {
      setError(
        err.message || "خطا در حذف برنامه زمانی"
      );
    }
  }
}



async function handleRemoveMember(enrollmentId) {
if (
!confirm(
"آیا از حذف این شاگرد از کلاس اطمینان دارید؟"
)
) {
return;
}


try {
  const res = await fetch(
    `/api/enrollments/${enrollmentId}`,
    {
      method: "DELETE",
    }
  );

  const data = await res.json();

  if (!res.ok) {
    throw new Error(
      data.error ||
        data.reason ||
        "خطا در حذف شاگرد از کلاس"
    );
  }

  setMessage("شاگرد با موفقیت از کلاس حذف شد.");

  await Promise.all([
    loadData(),
    loadSchedules(),
  ]);
} catch (err) {
  setError(err.message);
}


}

if (loading) {
return ( <main dir="rtl" className="container mx-auto max-w-5xl p-6"> <div className="flex min-h-[300px] items-center justify-center rounded-xl border border-neutral-100 bg-white p-8 shadow-sm"> <p className="font-medium text-neutral-500">
در حال بارگذاری اطلاعات کلاس... </p> </div> </main>
);
}

if (!classData) {
return ( <main dir="rtl" className="container mx-auto max-w-5xl p-6"> <div className="rounded-xl border border-danger-200 bg-danger-50 p-6 text-center"> <h2 className="mb-2 text-lg font-bold text-danger-700">
کلاس مورد نظر یافت نشد </h2>


      <p className="mb-4 text-sm text-danger-600">
        {error || "اطلاعاتی برای این کلاس ثبت نشده است."}
      </p>

      <Link
        href="/classes"
        className="inline-block rounded-lg bg-info-600 px-4 py-2 text-sm font-medium text-white"
      >
        بازگشت به کلاس‌ها
      </Link>
    </div>
  </main>
);


}

return ( <main
   dir="rtl"
   className="container mx-auto max-w-5xl space-y-6 p-6"
 >


  {/* Header */}
  <div className="rounded-xl border border-neutral-100 bg-white p-6 shadow-sm">
    <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">

      <div>
        <div className="mb-2 flex flex-wrap items-center gap-2">

          <span className="rounded-full bg-info-100 px-3 py-0.5 text-xs font-semibold text-info-700">
            اطلاعات کلاس
          </span>

          <span
            className={`rounded-full px-3 py-0.5 text-xs font-semibold ${
              isClassActive
                ? "bg-success-100 text-success-700"
                : "bg-neutral-200 text-neutral-600"
            }`}
          >
            {isClassActive ? "فعال" : "آرشیو شده"}
          </span>

          <span className="rounded-full bg-primary-100 px-3 py-0.5 text-xs font-semibold text-primary-800">
            {isPrivateClass
              ? "خصوصی"
              : isSemiPrivateClass
              ? "نیمه‌خصوصی"
              : "گروهی"}
          </span>

        </div>

        <h1 className="text-2xl font-bold text-neutral-900">
          {classData.title}
        </h1>

        <p className="mt-1 text-sm text-neutral-600">
          مربی:{" "}
          <span className="font-semibold text-neutral-800">
            {classData.coach
              ? getMemberName(classData.coach)
              : classData.teacher
              ? getMemberName(classData.teacher)
              : "تعیین نشده"}
          </span>
        </p>
      </div>

      <Link
        href="/classes"
        className="inline-flex items-center justify-center rounded-lg border border-neutral-300 bg-white px-4 py-2 text-sm font-medium text-neutral-700 shadow-sm transition hover:bg-neutral-50"
      >
        بازگشت به کلاس‌ها
      </Link>
    </div>
  </div>

  {message && (
    <div className="rounded-xl border border-success-200 bg-success-50 p-4 text-sm font-medium text-success-800">
      {message}
    </div>
  )}

  {error && (
    <div className="rounded-xl border border-danger-200 bg-danger-50 p-4 text-sm font-medium text-danger-800">
      {error}
    </div>
  )}

  {/* Enrollment */}
  <div className="rounded-xl border border-neutral-100 bg-white p-6 shadow-sm">

    <h2 className="mb-1 text-lg font-bold text-neutral-800">
      ثبت‌نام شاگرد در کلاس
    </h2>

    <p className="mb-4 text-sm text-neutral-500">
      ابتدا شاگرد را به کلاس اضافه کنید؛ سپس برای او نوبت تعیین کنید.
    </p>

    <form
      onSubmit={handleEnroll}
      className="flex flex-col gap-3 sm:flex-row"
    >
      <select
        disabled={!isClassActive}
        value={selectedMemberId}
        onChange={(e) =>
          setSelectedMemberId(e.target.value)
        }
        className="flex-1 rounded-lg border border-neutral-300 bg-white p-2.5 text-sm"
      >
        <option value="">
          -- انتخاب شاگرد --
        </option>

        {availableMembers.map((member) => (
          <option key={member.id} value={member.id}>
            {getMemberName(member)}
            {member.phone ? ` (${member.phone})` : ""}
          </option>
        ))}
      </select>

      <button
        type="submit"
        disabled={
          !isClassActive ||
          submitting ||
          !selectedMemberId
        }
        className="rounded-lg bg-info-600 px-5 py-2.5 text-sm font-medium text-white disabled:opacity-50"
      >
        {submitting
          ? "در حال ثبت..."
          : "افزودن به کلاس"}
      </button>
    </form>
  </div>

  {/* Enrolled members */}
  <div className="rounded-xl border border-neutral-100 bg-white p-6 shadow-sm">

    <h2 className="mb-4 text-lg font-bold text-neutral-800">
      شاگردان کلاس
    </h2>

    {enrolledStudents.length === 0 ? (
      <p className="text-sm text-neutral-500">
        هنوز شاگردی در این کلاس ثبت نشده است.
      </p>
    ) : (
      <div className="space-y-3">
        {enrolledStudents.map((enrollment) => {
          const member =
            enrollment.member ||
            enrollment.student;

          return (
            <div
              key={enrollment.id}
              className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="font-bold text-neutral-800">
                  {getMemberName(member)}
                </div>

                {member?.phone && (
                  <div className="mt-1 text-xs text-neutral-500">
                    {member.phone}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() =>
                  handleRemoveMember(enrollment.id)
                }
                className="rounded-lg border border-danger-200 px-4 py-2 text-xs font-bold text-danger-700 hover:bg-danger-50"
              >
                حذف از کلاس
              </button>
            </div>
          );
        })}
      </div>
    )}
  </div>

  {/* Schedule management */}
  <div className="rounded-xl border border-neutral-100 bg-white p-6 shadow-sm">

    <div className="mb-5">
      <h2 className="text-lg font-bold text-neutral-800">
        {isGroupClass
          ? "برنامه هفتگی کلاس"
          : "نوبت‌های کلاس"}
      </h2>

      {isGroupClass ? (
        <p className="mt-1 text-sm leading-6 text-neutral-500">
          برنامه هفتگی مشترک کلاس را تعریف کنید.
        </p>
      ) : isPrivateClass ? (
        <p className="mt-1 text-sm leading-6 text-neutral-500">
          هر نوبت خصوصی فقط یک شاگرد دارد.
        </p>
      ) : (
        <p className="mt-1 text-sm leading-6 text-neutral-500">
          هر نوبت نیمه‌خصوصی می‌تواند از ۱ تا حداکثر ۵ شاگرد داشته باشد.
          شاگرد دوم و سوم و چهارم و پنجم می‌توانند به همان نوبت اضافه شوند.
        </p>
      )}
    </div>

    <form
      onSubmit={handleAddSchedule}
      className="mb-6 grid gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-4 md:grid-cols-4"
    >

      <select
        value={dayOfWeek}
        onChange={(e) => setDayOfWeek(e.target.value)}
        disabled={!isClassActive}
        className="rounded-lg border border-neutral-300 bg-white p-2.5 text-sm"
      >
        <option value="">
          انتخاب روز
        </option>

        {DAYS.map((day) => (
          <option key={day.value} value={day.value}>
            {day.label}
          </option>
        ))}
      </select>

      <input
        type="time"
        value={startTime}
        onChange={(e) => setStartTime(e.target.value)}
        disabled={!isClassActive}
        className="rounded-lg border border-neutral-300 bg-white p-2.5 text-sm"
      />

      <input
        type="time"
        value={endTime}
        onChange={(e) => setEndTime(e.target.value)}
        disabled={!isClassActive}
        className="rounded-lg border border-neutral-300 bg-white p-2.5 text-sm"
      />

      {!isGroupClass ? (
        <select
          value={scheduleMemberId}
          onChange={(e) =>
            setScheduleMemberId(e.target.value)
          }
          disabled={!isClassActive}
          className="rounded-lg border border-neutral-300 bg-white p-2.5 text-sm"
        >
          <option value="">
            انتخاب شاگرد
          </option>

          {enrolledStudents.map((enrollment) => {
            const member =
              enrollment.member ||
              enrollment.student;

            return (
              <option
                key={enrollment.id}
                value={
                  enrollment.memberId ??
                  enrollment.studentId ??
                  member?.id
                }
              >
                {getMemberName(member)}
              </option>
            );
          })}
        </select>
      ) : (
        <button
          type="submit"
          disabled={
            !isClassActive ||
            scheduleSubmitting
          }
          className="rounded-lg bg-info-600 px-4 py-2.5 text-sm font-bold text-white disabled:opacity-50"
        >
          {scheduleSubmitting
            ? "در حال ثبت..."
            : "افزودن برنامه"}
        </button>
      )}

      {!isGroupClass && (
        <button
          type="submit"
          disabled={
            !isClassActive ||
            scheduleSubmitting ||
            !scheduleMemberId
          }
          className="rounded-lg bg-info-600 px-4 py-2.5 text-sm font-bold text-white md:col-span-4"
        >
          {scheduleSubmitting
            ? "در حال ثبت..."
            : isSemiPrivateClass
            ? "افزودن شاگرد به این نوبت"
            : "ثبت نوبت خصوصی"}
        </button>
      )}
    </form>

    {/* GROUP */}
    {isGroupClass && (
      <div className="space-y-3">
        {schedules.length === 0 ? (
          <p className="text-sm text-neutral-500">
            هنوز برنامه‌ای برای این کلاس ثبت نشده است.
          </p>
        ) : (
          schedules.map((schedule) => (
            <div
              key={schedule.id}
              className="flex flex-col gap-3 rounded-xl border border-neutral-200 p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div>
                <div className="font-bold text-neutral-800">
                  {getDayName(schedule.dayOfWeek)}
                </div>

                <div className="mt-1 text-sm text-neutral-500">
                  {schedule.startTime} تا {schedule.endTime}
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() =>
                    openEdit(schedule)
                  }
                  className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-bold"
                >
                  ویرایش
                </button>

                <button
                  type="button"
                  onClick={() =>
                    handleDeleteSchedule(schedule)
                  }
                  className="rounded-lg border border-danger-200 px-3 py-2 text-xs font-bold text-danger-700"
                >
                  حذف
                </button>
              </div>
            </div>
          ))
        )}
      </div>
    )}

    {/* PRIVATE */}
    {isPrivateClass && (
      <div className="space-y-3">
        {schedules.length === 0 ? (
          <p className="text-sm text-neutral-500">
            هنوز نوبت خصوصی ثبت نشده است.
          </p>
        ) : (
          schedules.map((schedule) => (
            <div
              key={schedule.id}
              className="rounded-xl border border-neutral-200 p-4"
            >
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

                <div>
                  <div className="font-bold text-neutral-800">
                    {getDayName(schedule.dayOfWeek)}
                    {" — "}
                    {schedule.startTime}
                    {" تا "}
                    {schedule.endTime}
                  </div>

                  <div className="mt-1 text-sm text-neutral-500">
                    شاگرد:{" "}
                    {getMemberName(
                      schedule.member ||
                        schedule.enrollment?.member
                    )}
                  </div>
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      openEdit(schedule)
                    }
                    className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-bold"
                  >
                    ویرایش
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      handleDeleteSchedule(schedule)
                    }
                    className="rounded-lg border border-danger-200 px-3 py-2 text-xs font-bold text-danger-700"
                  >
                    حذف
                  </button>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    )}



{/* SEMI PRIVATE */}
{isSemiPrivateClass && (
  <div className="space-y-4">

    {semiPrivateSlots.length === 0 ? (
      <div className="rounded-2xl border-2 border-dashed border-neutral-300 bg-neutral-50 p-6 text-center">
        <p className="font-bold text-neutral-700">
          هنوز نوبت نیمه‌خصوصی ساخته نشده است.
        </p>

        <p className="mt-2 text-sm leading-6 text-neutral-500">
          ابتدا روز، ساعت و شاگرد اول را انتخاب کنید.
          سپس شاگردان بعدی را می‌توانید به همین نوبت اضافه کنید.
        </p>
      </div>
    ) : (
      semiPrivateSlots.map((slot) => {
        const count = slot.members.length;
        const full = count >= SEMI_PRIVATE_SLOT_CAPACITY;

        const slotMemberIds = new Set(
          slot.members.map(
            (schedule) =>
              Number(
                schedule.memberId ??
                  schedule.enrollment?.memberId ??
                  schedule.member?.id
              )
          )
        );

        const availableForThisSlot = enrolledStudents.filter(
          (enrollment) => {
            const member =
              enrollment.member ||
              enrollment.student;

            const memberId = Number(
              enrollment.memberId ??
                enrollment.studentId ??
                member?.id
            );

            return (
              memberId &&
              !slotMemberIds.has(memberId)
            );
          }
        );

        return (
          <div
            key={slot.key}
            className="rounded-2xl border-2 border-neutral-200 bg-white p-5 shadow-sm"
          >

            {/* Slot Header */}
            <div className="mb-5 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">

              <div>
                <div className="text-base font-black text-neutral-900">
                  {getDayName(slot.dayOfWeek)}
                  {" — "}
                  {slot.startTime}
                  {" تا "}
                  {slot.endTime}
                </div>

                <div className="mt-2 flex items-center gap-2">
                  <span className="text-sm text-neutral-500">
                    ظرفیت:
                  </span>

                  <span
                    className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-black ${
                      full
                        ? "bg-danger-100 text-danger-800"
                        : "bg-success-100 text-success-800"
                    }`}
                  >
                    {count} از ۵
                  </span>

                  {!full && (
                    <span className="text-xs font-medium text-neutral-500">
                      {5 - count} جای خالی
                    </span>
                  )}
                </div>
              </div>

              <div
                className={`inline-flex w-fit items-center rounded-lg px-3 py-2 text-xs font-bold ${
                  full
                    ? "bg-danger-50 text-danger-700"
                    : "bg-success-50 text-success-700"
                }`}
              >
                {full
                  ? "ظرفیت تکمیل است"
                  : "امکان افزودن شاگرد"}
              </div>
            </div>

            {/* Current Members */}
            <div className="space-y-2">
              <div className="mb-2 text-sm font-bold text-neutral-700">
                شاگردان این نوبت
              </div>

              {slot.members.map((schedule, index) => {
  const memberId = Number(
    schedule.memberId ??
      schedule.studentId ??
      schedule.enrollment?.memberId ??
      schedule.enrollment?.studentId ??
      schedule.member?.id ??
      schedule.student?.id
  );

  const enrollment = enrolledStudents.find(
    (item) =>
      Number(
        item.memberId ??
          item.studentId ??
          item.member?.id ??
          item.student?.id
      ) === memberId
  );

  const member =
    schedule.member ||
    schedule.student ||
    schedule.enrollment?.member ||
    schedule.enrollment?.student ||
    enrollment?.member ||
    enrollment?.student;


                return (
                  <div
                    key={schedule.id}
                    className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <span className="flex h-8 w-8 items-center justify-center rounded-full bg-info-100 text-xs font-black text-info-700">
                        {index + 1}
                      </span>

                      <div>
                        <div className="text-sm font-bold text-neutral-800">
                          {getMemberName(member)}
                        </div>

                        {member?.phone && (
                          <div className="mt-1 text-xs text-neutral-500">
                            {member.phone}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          openEdit(schedule)
                        }
                        className="rounded-lg border border-neutral-300 bg-white px-3 py-2 text-xs font-bold text-neutral-700 shadow-sm transition hover:bg-neutral-100"
                      >
                        ویرایش
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          handleDeleteSchedule(schedule)
                        }
                        className="rounded-lg border border-danger-300 bg-white px-3 py-2 text-xs font-bold text-danger-700 shadow-sm transition hover:bg-danger-50"
                      >
                        حذف
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ADD MEMBER TO SAME SLOT */}
            {!full && (
              <div className="mt-5 rounded-xl border-2 border-info-200 bg-info-50 p-4">

                <div className="mb-3">
                  <div className="text-sm font-black text-info-900">
                    افزودن شاگرد به همین نوبت
                  </div>

                  <div className="mt-1 text-xs leading-5 text-info-700">
                    شاگرد جدید به همین روز و ساعت اضافه می‌شود.
                    نیازی به ساخت نوبت جدید نیست.
                  </div>
                </div>

                <div className="flex flex-col gap-3 md:flex-row">

                  {/* Member Select */}
                  <select
                    id={`semi-private-member-${slot.key}`}
                    defaultValue=""
                    disabled={
                      !isClassActive ||
                      scheduleSubmitting ||
                      availableForThisSlot.length === 0
                    }
                    className="flex-1 rounded-lg border-2 border-neutral-300 bg-white px-3 py-3 text-sm font-medium text-neutral-800 shadow-sm outline-none transition focus:border-info-500 focus:ring-2 focus:ring-info-100 disabled:cursor-not-allowed disabled:bg-neutral-100"
                  >
                    <option value="">
                      {availableForThisSlot.length === 0
                        ? "شاگرد دیگری برای افزودن وجود ندارد"
                        : "انتخاب شاگرد برای افزودن"}
                    </option>

                    {availableForThisSlot.map(
                      (enrollment) => {
                        const member =
                          enrollment.member ||
                          enrollment.student;

                        const memberId =
                          enrollment.memberId ??
                          enrollment.studentId ??
                          member?.id;

                        return (
                          <option
                            key={enrollment.id}
                            value={memberId}
                          >
                            {getMemberName(member)}
                            {member?.phone
                              ? ` — ${member.phone}`
                              : ""}
                          </option>
                        );
                      }
                    )}
                  </select>

                  {/* REAL BUTTON */}
                  <button
                    type="button"
                    disabled={
                      !isClassActive ||
                      scheduleSubmitting ||
                      availableForThisSlot.length === 0
                    }
                    onClick={async () => {
                      const select = document.getElementById(
                        `semi-private-member-${slot.key}`
                      );

                      const memberId =
                        select?.value;

                      if (!memberId) {
                        toast.error(
                          "ابتدا شاگرد مورد نظر را انتخاب کنید."
                        );
                        return;
                      }

                      try {
                        setScheduleSubmitting(true);
                        setError("");
                        setMessage("");

                        const res = await fetch(
                          `/api/classes/${classId}/schedules`,
                          {
                            method: "POST",
                            headers: {
                              "Content-Type":
                                "application/json",
                            },
                            body: JSON.stringify({
                              dayOfWeek:
                                slot.dayOfWeek,
                              startTime:
                                slot.startTime,
                              endTime:
                                slot.endTime,
                              memberId:
                                Number(memberId),
                              studentId:
                                Number(memberId),
                            }),
                          }
                        );

                        const data =
                          await res.json();

                        if (!res.ok) {
                          throw new Error(
                            data.error ||
                              "خطا در افزودن شاگرد به نوبت"
                          );
                        }

                        toast.success(
                          "شاگرد با موفقیت به همین نوبت اضافه شد."
                        );

                        await loadSchedules();
                      } catch (err) {
                        toast.error(
                          err.message ||
                            "خطا در افزودن شاگرد"
                        );
                      } finally {
                        setScheduleSubmitting(false);
                      }
                    }}
                    className="inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-lg border-2 border-info-700 bg-info-600 px-6 py-3 text-sm font-black text-white shadow-md transition hover:bg-info-700 hover:shadow-lg focus:outline-none focus:ring-4 focus:ring-info-200 disabled:cursor-not-allowed disabled:border-neutral-300 disabled:bg-neutral-300 disabled:text-neutral-500 disabled:shadow-none"
                  >
                    <span className="text-lg leading-none">
                      +
                    </span>

                    {scheduleSubmitting
                      ? "در حال افزودن..."
                      : "افزودن شاگرد به همین نوبت"}
                  </button>
                </div>

                <div className="mt-3 flex items-center justify-between border-t border-info-200 pt-3">
                  <span className="text-xs font-bold text-neutral-600">
                    ظرفیت این نوبت
                  </span>

                  <span className="rounded-md bg-white px-3 py-1.5 text-xs font-black text-neutral-800 shadow-sm">
                    {count} از ۵
                  </span>
                </div>
              </div>
            )}

            {/* FULL */}
            {full && (
              <div className="mt-5 rounded-xl border-2 border-danger-200 bg-danger-50 p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-black text-danger-800">
                      ظرفیت این نوبت تکمیل شده است
                    </div>

                    <div className="mt-1 text-xs text-danger-700">
                      این نوبت ۵ شاگرد دارد و شاگرد ششم
                      نمی‌تواند به آن اضافه شود.
                    </div>
                  </div>

                  <div className="shrink-0 rounded-lg bg-white px-4 py-2 text-sm font-black text-danger-700 shadow-sm">
                    ۵ از ۵
                  </div>
                </div>
              </div>
            )}

          </div>
        );
      })
    )}
  </div>
)}



  </div>

  {/* Edit modal */}
  {editingSchedule && (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">

      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">

        <div className="mb-5 flex items-center justify-between">
          <h3 className="text-lg font-black text-neutral-800">
            ویرایش برنامه زمانی
          </h3>

          <button
            type="button"
            onClick={() =>
              setEditingSchedule(null)
            }
            className="rounded-lg px-3 py-2 text-neutral-500 hover:bg-neutral-100"
          >
            ×
          </button>
        </div>

        <form
          onSubmit={handleSaveEdit}
          className="space-y-4"
        >

          <select
            value={editDayOfWeek}
            onChange={(e) =>
              setEditDayOfWeek(e.target.value)
            }
            className="w-full rounded-lg border border-neutral-300 bg-white p-3 text-sm"
          >
            <option value="">
              انتخاب روز
            </option>

            {DAYS.map((day) => (
              <option
                key={day.value}
                value={day.value}
              >
                {day.label}
              </option>
            ))}
          </select>

          <div className="grid grid-cols-2 gap-3">
            <input
              type="time"
              value={editStartTime}
              onChange={(e) =>
                setEditStartTime(e.target.value)
              }
              className="rounded-lg border border-neutral-300 p-3 text-sm"
            />

            <input
              type="time"
              value={editEndTime}
              onChange={(e) =>
                setEditEndTime(e.target.value)
              }
              className="rounded-lg border border-neutral-300 p-3 text-sm"
            />
          </div>

          {!isGroupClass && (
            <select
              value={editMemberId}
              onChange={(e) =>
                setEditMemberId(e.target.value)
              }
              className="w-full rounded-lg border border-neutral-300 bg-white p-3 text-sm"
            >
              <option value="">
                انتخاب شاگرد
              </option>

              {enrolledStudents.map((enrollment) => {
                const member =
                  enrollment.member ||
                  enrollment.student;

                const memberId =
                  enrollment.memberId ??
                  enrollment.studentId ??
                  member?.id;

                return (
                  <option
                    key={enrollment.id}
                    value={memberId}
                  >
                    {getMemberName(member)}
                  </option>
                );
              })}
            </select>
          )}

          <div className="flex gap-3 pt-2">

            <button
              type="button"
              onClick={() =>
                setEditingSchedule(null)
              }
              className="flex-1 rounded-lg border border-neutral-200 px-4 py-3 text-sm font-bold"
            >
              انصراف
            </button>

            <button
              type="submit"
              disabled={savingEdit}
              className="flex-1 rounded-lg bg-info-600 px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
            >
              {savingEdit
                ? "در حال ذخیره..."
                : "ذخیره تغییرات"}
            </button>

          </div>
        </form>
      </div>
    </div>
  )}
</main>


);
}
