"use client";

import { useCallback, useEffect, useMemo, useState, use } from "react";
import Link from "next/link";
import { toast } from "@/components/ui/ToastProvider";
import {
  GraduationCap,
  ArrowRight,
  UserCheck,
  UserPlus,
  Clock,
  Calendar,
  Users,
  User,
  Trash2,
  Edit2,
  Plus,
  X,
  AlertCircle,
  CheckCircle2,
  Phone,
  Layers
} from "lucide-react";
import {
  PRIVATE_SLOT_CAPACITY,
  SEMI_PRIVATE_SLOT_CAPACITY,
} from "@/lib/classConstants";
import { toPersianDigits } from "@/lib/formatters";
import ScheduleOverlapPreview from "@/components/classes/ScheduleOverlapPreview";
import {
  Card,
  SectionHeader,
  Button,
  Badge,
  Alert,
  EmptyState
} from "@/components/ui";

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

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      setError("");

      const [classRes, membersRes] = await Promise.all([
        fetch(`/api/classes/${classId}`, {
          cache: "no-store",
        }),
        fetch("/api/members?mode=options", {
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

  const loadSchedules = useCallback(async () => {
    try {
      const res = await fetch(`/api/classes/${classId}/schedules`, {
        cache: "no-store",
      });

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

  const enrolledStudents = useMemo(
    () => classData?.enrollments || [],
    [classData?.enrollments]
  );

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
      return String(a.startTime).localeCompare(String(b.startTime));
    });
  }, [schedules, isSemiPrivateClass]);

  async function handleEnroll(event) {
    event.preventDefault();

    if (!isClassActive) {
      setError("این کلاس آرشیو شده و امکان ثبت‌نام شاگرد جدید وجود ندارد.");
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
        throw new Error(data.error || "خطا در افزودن شاگرد به کلاس");
      }

      toast.success("شاگرد با موفقیت به کلاس افزوده شد.");
      setSelectedMemberId("");
      await loadData();
    } catch (err) {
      setError(err.message);
      toast.error(err.message || "خطا در ثبت‌نام");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleAddSchedule(event) {
    event.preventDefault();

    if (!isClassActive) {
      setError("این کلاس آرشیو شده و امکان تغییر برنامه زمانی آن وجود ندارد.");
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
          `این نوبت نیمه‌خصوصی تکمیل است. حداکثر ${toPersianDigits(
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
        setError("این نوبت خصوصی قبلاً برای یک شاگرد رزرو شده است.");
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

      const res = await fetch(`/api/classes/${classId}/schedules`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "خطا در ثبت نوبت");
      }

      toast.success("نوبت زمانی با موفقیت ثبت شد.");
      setDayOfWeek("");
      setStartTime("");
      setEndTime("");
      setScheduleMemberId("");

      await loadSchedules();
    } catch (err) {
      setError(err.message);
      toast.error(err.message || "خطا در ثبت نوبت");
    } finally {
      setScheduleSubmitting(false);
    }
  }

  function openEdit(schedule) {
    setEditingSchedule(schedule);
    setEditDayOfWeek(Number(schedule.dayOfWeek));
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
      toast.error("این کلاس آرشیو شده و امکان تغییر برنامه زمانی آن وجود ندارد.");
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
        throw new Error(data.error || "خطا در ویرایش نوبت");
      }

      toast.success("نوبت با موفقیت ویرایش شد.");
      setEditingSchedule(null);
      await loadSchedules();
    } catch (err) {
      toast.error(err.message || "خطا در ویرایش نوبت");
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

      toast.success("نوبت با موفقیت حذف شد.");
      await loadSchedules();
    } catch (err) {
      toast.error(err.message || "خطا در حذف برنامه زمانی");
    }
  }

  async function handleRemoveMember(enrollmentId) {
    if (!confirm("آیا از حذف این شاگرد از کلاس اطمینان دارید؟")) {
      return;
    }

    try {
      const res = await fetch(`/api/enrollments/${enrollmentId}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || data.reason || "خطا در حذف شاگرد از کلاس");
      }

      toast.success("شاگرد با موفقیت از کلاس حذف شد.");
      await Promise.all([loadData(), loadSchedules()]);
    } catch (err) {
      toast.error(err.message || "خطا در حذف شاگرد");
    }
  }

  if (loading) {
    return (
      <main dir="rtl" className="min-h-screen bg-background p-6">
        <div className="mx-auto max-w-5xl">
          <Card className="flex min-h-[300px] items-center justify-center p-8 animate-pulse text-text-muted text-sm font-medium">
            در حال بارگذاری اطلاعات کلاس...
          </Card>
        </div>
      </main>
    );
  }

  if (!classData) {
    return (
      <main dir="rtl" className="min-h-screen bg-background p-6">
        <div className="mx-auto max-w-5xl">
          <EmptyState
            icon={<AlertCircle size={32} className="text-red-500" />}
            title="کلاس مورد نظر یافت نشد"
            description={error || "اطلاعاتی برای این شناسه کلاس ثبت نشده است."}
            action={
              <Button href="/classes" variant="primary">
                بازگشت به کلاس‌ها
              </Button>
            }
          />
        </div>
      </main>
    );
  }

  const coachDisplayName = classData.coach
    ? getMemberName(classData.coach)
    : classData.teacher
    ? getMemberName(classData.teacher)
    : "تعیین نشده";

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-5xl space-y-6">
        {/* ۱. هدر اصلی صفحه و کارت خلاصه اطلاعات */}
        <Card className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <Badge variant={isClassActive ? "success" : "neutral"}>
                  {isClassActive ? "کلاس فعال" : "آرشیو شده"}
                </Badge>
                <Badge variant="primary">
                  {isPrivateClass
                    ? "خصوصی (۱ نفره)"
                    : isSemiPrivateClass
                    ? "نیمه‌خصوصی (تا ۵ نفر)"
                    : "گروهی"}
                </Badge>
              </div>

              <h1 className="text-2xl font-black text-foreground">
                {classData.title}
              </h1>

              <div className="mt-2 flex flex-wrap items-center gap-4 text-xs text-text-muted">
                <span className="flex items-center gap-1.5 font-medium">
                  <User size={14} className="text-primary-800" />
                  مربی مسئول: <strong className="text-foreground">{coachDisplayName}</strong>
                </span>
                <span className="flex items-center gap-1.5 font-medium">
                  <Users size={14} className="text-primary-800" />
                  تعداد شاگردان: <strong className="text-foreground">{toPersianDigits(enrolledStudents.length)} نفر</strong>
                </span>
              </div>
            </div>

            <Button
              href="/classes"
              variant="outline"
              icon={<ArrowRight size={16} />}
              className="w-fit"
            >
              بازگشت به فهرست
            </Button>
          </div>
        </Card>

        {/* نمایش پیام خطا یا موفقیت */}
        {error && (
          <Alert variant="danger" className="text-xs">
            {error}
          </Alert>
        )}
        {message && (
          <Alert variant="success" className="text-xs">
            {message}
          </Alert>
        )}

        {/* ۲. بخش افزودن و ثبت‌نام شاگرد به این کلاس */}
        <Card className="p-5 sm:p-6">
          <SectionHeader
            icon={<UserPlus size={18} />}
            eyebrow="ENROLLMENT"
            title="ثبت‌نام شاگرد جدید در این کلاس"
            description="ابتدا شاگرد را به فهرست اعضای کلاس بیفزایید، سپس نوبت زمانی او را تعیین فرمایید."
            className="mb-4"
          />

          <form
            onSubmit={handleEnroll}
            className="flex flex-col gap-3 sm:flex-row"
          >
            <select
              disabled={!isClassActive}
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              className="h-11 flex-1 rounded-xl border border-border bg-surface px-3 text-sm text-foreground outline-none transition focus:border-primary-500 focus:ring-2 focus:ring-primary-50 disabled:opacity-50"
            >
              <option value="">-- انتخاب شاگرد از فهرست اعضای باشگاه --</option>
              {availableMembers.map((member) => (
                <option key={member.id} value={member.id}>
                  {getMemberName(member)}
                  {member.phone ? ` (${toPersianDigits(member.phone)})` : ""}
                </option>
              ))}
            </select>

            <Button
              type="submit"
              disabled={!isClassActive || submitting || !selectedMemberId}
              icon={<UserCheck size={16} />}
            >
              {submitting ? "در حال ثبت..." : "افزودن به کلاس"}
            </Button>
          </form>
        </Card>

        {/* ۳. لیست شاگردان عضو این کلاس */}
        <Card className="p-5 sm:p-6">
          <div className="mb-4 flex items-center justify-between border-b border-border/60 pb-3">
            <div>
              <h2 className="text-base font-bold text-foreground">
                شاگردان عضو این کلاس
              </h2>
              <p className="text-xs text-text-muted">
                شاگردانی که برای این کلاس ثبت‌نام شده‌اند
              </p>
            </div>
            <span className="rounded-lg bg-surface-muted px-2.5 py-1 text-xs font-bold text-foreground">
              {toPersianDigits(enrolledStudents.length)} شاگرد
            </span>
          </div>

          {enrolledStudents.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border/80 p-6 text-center text-xs text-text-muted">
              هنوز هیچ شاگردی در این کلاس ثبت‌نام نشده است. از کادر بالا شاگرد جدید را اضافه کنید.
            </div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {enrolledStudents.map((enrollment) => {
                const member = enrollment.member || enrollment.student;

                return (
                  <div
                    key={enrollment.id}
                    className="flex items-center justify-between rounded-xl border border-border/70 bg-surface p-3 transition hover:border-border"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-xs font-bold text-primary-900">
                        <User size={16} />
                      </div>
                      <div>
                        <div className="font-bold text-sm text-foreground">
                          {getMemberName(member)}
                        </div>
                        {member?.phone && (
                          <div className="flex items-center gap-1 text-[11px] text-text-muted">
                            <Phone size={11} />
                            <span>{toPersianDigits(member.phone)}</span>
                          </div>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRemoveMember(enrollment.id)}
                      className="rounded-lg border border-red-200 bg-red-50/50 p-2 text-red-600 transition hover:bg-red-100"
                      title="حذف از کلاس"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </Card>

        {/* ۴. مدیریت زمان‌بندی و نوبت‌های کلاس */}
        <Card className="p-5 sm:p-6">
          <SectionHeader
            icon={<Clock size={18} />}
            eyebrow="SCHEDULES"
            title={isGroupClass ? "برنامه هفتگی کلاس" : "نوبت‌ها و تایم‌اسلات‌های کلاس"}
            description={
              isGroupClass
                ? "روزها و ساعات برگزاری مشترک کلاس را تعریف کنید."
                : isPrivateClass
                ? "هر نوبت خصوصی اختصاصاً برای یک شاگرد رزرو می‌شود."
                : "هر نوبت نیمه‌خصوصی تا ۵ شاگرد ظرفیت دارد. می‌توانید شاگردان را به یک نوبت مشخص تخصیص دهید."
            }
            className="mb-5"
          />

          {/* فرم ایجاد نوبت جدید */}
          <form
            onSubmit={handleAddSchedule}
            className="mb-6 grid gap-3 rounded-2xl border border-border/80 bg-surface-muted/40 p-4 md:grid-cols-4"
          >
            <div>
              <label className="mb-1 block text-xs font-semibold text-text-muted">
                روز هفته
              </label>
              <select
                value={dayOfWeek}
                onChange={(e) => setDayOfWeek(e.target.value)}
                disabled={!isClassActive}
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none transition focus:border-primary-500"
              >
                <option value="">انتخاب روز</option>
                {DAYS.map((day) => (
                  <option key={day.value} value={day.value}>
                    {day.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-text-muted">
                ساعت شروع
              </label>
              <input
                type="time"
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                disabled={!isClassActive}
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none transition focus:border-primary-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-text-muted">
                ساعت پایان
              </label>
              <input
                type="time"
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                disabled={!isClassActive}
                className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none transition focus:border-primary-500"
              />
            </div>

            {!isGroupClass ? (
              <div>
                <label className="mb-1 block text-xs font-semibold text-text-muted">
                  شاگرد مربوطه
                </label>
                <select
                  value={scheduleMemberId}
                  onChange={(e) => setScheduleMemberId(e.target.value)}
                  disabled={!isClassActive}
                  className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none transition focus:border-primary-500"
                >
                  <option value="">انتخاب شاگرد</option>
                  {enrolledStudents.map((enrollment) => {
                    const member = enrollment.member || enrollment.student;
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
              </div>
            ) : null}

            <div className="md:col-span-4">
              <ScheduleOverlapPreview
                classId={classId}
                dayOfWeek={dayOfWeek}
                startTime={startTime}
                endTime={endTime}
              />
            </div>

            {isGroupClass && (
              <div className="md:col-span-4">
                <Button
                  type="submit"
                  disabled={!isClassActive || scheduleSubmitting}
                >
                  {scheduleSubmitting ? "در حال ثبت..." : "ثبت برنامه"}
                </Button>
              </div>
            )}

            {!isGroupClass && (
              <div className="md:col-span-4 mt-2">
                <Button
                  type="submit"
                  disabled={!isClassActive || scheduleSubmitting || !scheduleMemberId}
                  icon={<Plus size={16} />}
                >
                  {scheduleSubmitting
                    ? "در حال ثبت..."
                    : isSemiPrivateClass
                    ? "افزودن نوبت نیمه‌خصوصی"
                    : "ثبت نوبت خصوصی"}
                </Button>
              </div>
            )}
          </form>

          {/* الف: نمایش کلاس‌های گروهی (GROUP) */}
          {isGroupClass && (
            <div className="space-y-3">
              {schedules.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-text-muted">
                  هنوز برنامه هفتگی برای این کلاس تعریف نشده است.
                </div>
              ) : (
                schedules.map((schedule) => (
                  <div
                    key={schedule.id}
                    className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-900">
                        <Calendar size={16} />
                      </div>
                      <div>
                        <div className="font-bold text-sm text-foreground">
                          {getDayName(schedule.dayOfWeek)}
                        </div>
                        <div className="text-xs text-text-muted">
                          ساعت {toPersianDigits(schedule.startTime)} تا {toPersianDigits(schedule.endTime)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(schedule)}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary-300"
                      >
                        <Edit2 size={13} />
                        <span>ویرایش</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteSchedule(schedule)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/60 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                      >
                        <Trash2 size={13} />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ب: نمایش نوبت‌های خصوصی (PRIVATE) */}
          {isPrivateClass && (
            <div className="space-y-3">
              {schedules.length === 0 ? (
                <div className="rounded-xl border border-dashed border-border p-6 text-center text-xs text-text-muted">
                  هنوز نوبت خصوصی ثبت نشده است.
                </div>
              ) : (
                schedules.map((schedule) => (
                  <div
                    key={schedule.id}
                    className="flex flex-col gap-3 rounded-xl border border-border bg-surface p-4 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-900">
                        <User size={16} />
                      </div>
                      <div>
                        <div className="font-bold text-sm text-foreground">
                          {getDayName(schedule.dayOfWeek)} — {toPersianDigits(schedule.startTime)} تا {toPersianDigits(schedule.endTime)}
                        </div>
                        <div className="mt-0.5 text-xs text-text-muted">
                          شاگرد: <strong className="text-foreground">{getMemberName(schedule.member || schedule.enrollment?.member)}</strong>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEdit(schedule)}
                        className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-3 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary-300"
                      >
                        <Edit2 size={13} />
                        <span>ویرایش</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => handleDeleteSchedule(schedule)}
                        className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50/60 px-3 py-1.5 text-xs font-semibold text-red-700 transition hover:bg-red-100"
                      >
                        <Trash2 size={13} />
                        <span>حذف</span>
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* ج: نمایش نوبت‌های نیمه‌خصوصی (SEMI_PRIVATE) */}
          {isSemiPrivateClass && (
            <div className="space-y-4">
              {semiPrivateSlots.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-border bg-surface-muted/30 p-8 text-center">
                  <Layers size={32} className="mx-auto text-primary-800 mb-2 opacity-80" />
                  <p className="font-bold text-foreground text-sm">
                    هنوز نوبت نیمه‌خصوصی تعریف نشده است.
                  </p>
                  <p className="mt-1 text-xs text-text-muted max-w-md mx-auto">
                    ابتدا روز، ساعت و اولین شاگرد را از کادر بالا ثبت کنید تا نوبت شکل بگیرد. پس از آن می‌توانید شاگردان بعدی (تا سقف ۵ نفر) را مستقیماً به آن نوبت اضافه کنید.
                  </p>
                </div>
              ) : (
                semiPrivateSlots.map((slot) => {
                  const count = slot.members.length;
                  const full = count >= SEMI_PRIVATE_SLOT_CAPACITY;

                  const slotMemberIds = new Set(
                    slot.members.map((schedule) =>
                      Number(
                        schedule.memberId ??
                          schedule.enrollment?.memberId ??
                          schedule.member?.id
                      )
                    )
                  );

                  const availableForThisSlot = enrolledStudents.filter(
                    (enrollment) => {
                      const member = enrollment.member || enrollment.student;
                      const memberId = Number(
                        enrollment.memberId ??
                          enrollment.studentId ??
                          member?.id
                      );
                      return memberId && !slotMemberIds.has(memberId);
                    }
                  );

                  return (
                    <div
                      key={slot.key}
                      className="rounded-2xl border border-border bg-surface p-5 shadow-xs transition hover:border-primary-200"
                    >
                      {/* هدر تایم‌اسلات */}
                      <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border/50 pb-3">
                        <div className="flex items-center gap-2.5">
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary-100 text-primary-900 font-bold text-xs">
                            <Clock size={16} />
                          </div>
                          <div>
                            <div className="text-sm font-bold text-foreground">
                              {getDayName(slot.dayOfWeek)} — {toPersianDigits(slot.startTime)} تا {toPersianDigits(slot.endTime)}
                            </div>
                            <div className="text-[11px] text-text-muted">
                              ظرفیت نوبت: {toPersianDigits(count)} از {toPersianDigits(SEMI_PRIVATE_SLOT_CAPACITY)} شاگرد
                            </div>
                          </div>
                        </div>

                        <Badge variant={full ? "danger" : "success"}>
                          {full ? "ظرفیت تکمیل" : `${toPersianDigits(SEMI_PRIVATE_SLOT_CAPACITY - count)} جای خالی`}
                        </Badge>
                      </div>

                      {/* شاگردان عضو این نوبت */}
                      <div className="space-y-2">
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
                              className="flex items-center justify-between rounded-xl border border-border/60 bg-surface-muted/40 p-2.5 px-3"
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-primary-200/60 text-xs font-black text-primary-900">
                                  {toPersianDigits(index + 1)}
                                </span>
                                <div>
                                  <span className="font-bold text-xs text-foreground">
                                    {getMemberName(member)}
                                  </span>
                                  {member?.phone && (
                                    <span className="mr-2 text-[11px] text-text-muted">
                                      ({toPersianDigits(member.phone)})
                                    </span>
                                  )}
                                </div>
                              </div>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEdit(schedule)}
                                  className="rounded-lg border border-border bg-white px-2 py-1 text-[11px] font-semibold text-text-muted hover:text-foreground"
                                >
                                  ویرایش
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteSchedule(schedule)}
                                  className="rounded-lg border border-red-200 bg-red-50/60 px-2 py-1 text-[11px] font-semibold text-red-600 hover:bg-red-100"
                                >
                                  حذف
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* فرم افزودن شاگرد بعدی به همین نوبت (در صورت داشتن جای خالی) */}
                      {!full && (
                        <div className="mt-4 rounded-xl border border-primary-200/70 bg-primary-50/40 p-3">
                          <div className="mb-2 text-xs font-bold text-primary-950">
                            افزودن شاگرد به همین ساعت و روز:
                          </div>

                          <div className="flex flex-col gap-2 sm:flex-row">
                            <select
                              id={`semi-private-member-${slot.key}`}
                              defaultValue=""
                              disabled={
                                !isClassActive ||
                                scheduleSubmitting ||
                                availableForThisSlot.length === 0
                              }
                              className="h-9 flex-1 rounded-lg border border-border bg-surface px-3 text-xs text-foreground outline-none transition focus:border-primary-500 disabled:opacity-50"
                            >
                              <option value="">
                                {availableForThisSlot.length === 0
                                  ? "شاگرد دیگری از این کلاس باقی نمانده"
                                  : "انتخاب شاگرد..."}
                              </option>
                              {availableForThisSlot.map((enrollment) => {
                                const member = enrollment.member || enrollment.student;
                                const memberId =
                                  enrollment.memberId ??
                                  enrollment.studentId ??
                                  member?.id;

                                return (
                                  <option key={enrollment.id} value={memberId}>
                                    {getMemberName(member)}
                                  </option>
                                );
                              })}
                            </select>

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
                                const memberId = select?.value;

                                if (!memberId) {
                                  toast.error("ابتدا شاگرد مورد نظر را انتخاب کنید.");
                                  return;
                                }

                                try {
                                  setScheduleSubmitting(true);
                                  const res = await fetch(
                                    `/api/classes/${classId}/schedules`,
                                    {
                                      method: "POST",
                                      headers: {
                                        "Content-Type": "application/json",
                                      },
                                      body: JSON.stringify({
                                        dayOfWeek: slot.dayOfWeek,
                                        startTime: slot.startTime,
                                        endTime: slot.endTime,
                                        memberId: Number(memberId),
                                        studentId: Number(memberId),
                                      }),
                                    }
                                  );

                                  const data = await res.json();
                                  if (!res.ok) {
                                    throw new Error(
                                      data.error || "خطا در افزودن شاگرد به نوبت"
                                    );
                                  }

                                  toast.success("شاگرد با موفقیت به این نوبت اضافه شد.");
                                  await loadSchedules();
                                } catch (err) {
                                  toast.error(err.message || "خطا در افزودن شاگرد");
                                } finally {
                                  setScheduleSubmitting(false);
                                }
                              }}
                              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-primary-800 px-4 text-xs font-bold text-white transition hover:bg-primary-900 disabled:opacity-40"
                            >
                              <Plus size={14} />
                              <span>{scheduleSubmitting ? "در حال ثبت..." : "افزودن به این نوبت"}</span>
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          )}
        </Card>

        {/* ۵. مودال ویرایش نوبت */}
        {editingSchedule && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-xs p-4">
            <Card className="w-full max-w-md p-6 bg-surface border border-border shadow-xl">
              <div className="mb-4 flex items-center justify-between border-b border-border/60 pb-3">
                <h3 className="text-base font-bold text-foreground">
                  ویرایش برنامه زمانی
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingSchedule(null)}
                  className="rounded-lg p-1 text-text-muted hover:text-foreground"
                >
                  <X size={18} />
                </button>
              </div>

              <form onSubmit={handleSaveEdit} className="space-y-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-text-muted">
                    روز برگزاری
                  </label>
                  <select
                    value={editDayOfWeek}
                    onChange={(e) => setEditDayOfWeek(e.target.value)}
                    className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none focus:border-primary-500"
                  >
                    <option value="">انتخاب روز</option>
                    {DAYS.map((day) => (
                      <option key={day.value} value={day.value}>
                        {day.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-text-muted">
                      ساعت شروع
                    </label>
                    <input
                      type="time"
                      value={editStartTime}
                      onChange={(e) => setEditStartTime(e.target.value)}
                      className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none focus:border-primary-500"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-semibold text-text-muted">
                      ساعت پایان
                    </label>
                    <input
                      type="time"
                      value={editEndTime}
                      onChange={(e) => setEditEndTime(e.target.value)}
                      className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none focus:border-primary-500"
                    />
                  </div>
                </div>

                <ScheduleOverlapPreview
                  classId={classId}
                  dayOfWeek={editDayOfWeek}
                  startTime={editStartTime}
                  endTime={editEndTime}
                  excludeType={isGroupClass ? "CLASS" : "MEMBER"}
                  excludeId={editingSchedule.id}
                />

                {!isGroupClass && (
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-text-muted">
                      شاگرد نوبت
                    </label>
                    <select
                      value={editMemberId}
                      onChange={(e) => setEditMemberId(e.target.value)}
                      className="h-10 w-full rounded-xl border border-border bg-surface px-3 text-xs text-foreground outline-none focus:border-primary-500"
                    >
                      <option value="">انتخاب شاگرد</option>
                      {enrolledStudents.map((enrollment) => {
                        const member = enrollment.member || enrollment.student;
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
                  </div>
                )}

                <div className="flex items-center gap-3 pt-3">
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setEditingSchedule(null)}
                    className="flex-1"
                  >
                    انصراف
                  </Button>

                  <Button
                    type="submit"
                    disabled={savingEdit}
                    className="flex-1"
                  >
                    {savingEdit ? "در حال ذخیره..." : "ذخیره تغییرات"}
                  </Button>
                </div>
              </form>
            </Card>
          </div>
        )}
      </div>
    </main>
  );
}
