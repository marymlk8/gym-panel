"use client";

import Link from "next/link";
import { User, Users, UserCheck, ChevronLeft, Clock } from "lucide-react";

const toPersianDigits = (str) => String(str ?? "").replace(/[0-9]/g, (d) => "۰۱۲۳۴۵۶۷۸۹"[d]);
const formatFaTime = (timeStr) => (!timeStr ? "—" : toPersianDigits(timeStr));
const fa = (v) => Number(v || 0).toLocaleString("fa-IR");
const fullName = (p) => (!p ? "" : p.name || [p.firstname, p.lastname].filter(Boolean).join(" "));

// محاسبه وضعیت بر اساس ساعت فعلی سیستم
function getScheduleStatus(startTime, endTime) {
  if (!startTime) return { label: "شروع نشده", state: "UPCOMING" };

  const now = new Date();
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const parseMinutes = (tStr) => {
    if (!tStr) return null;
    const parts = tStr.split(":").map(Number);
    return (parts[0] || 0) * 60 + (parts[1] || 0);
  };

  const startMin = parseMinutes(startTime);
  const endMin = parseMinutes(endTime) || (startMin ? startMin + 60 : null);

  if (startMin !== null && currentMinutes < startMin) {
    return { label: "شروع نشده", state: "UPCOMING" };
  }
  if (startMin !== null && endMin !== null && currentMinutes >= startMin && currentMinutes <= endMin) {
    return { label: "در حال برگزاری", state: "ACTIVE" };
  }
  return { label: "پایان یافته", state: "FINISHED" };
}

const CLASS_TYPE_CONFIG = {
  PRIVATE: {
    label: "خصوصی",
    badgeClass: "bg-amber-500/10 text-amber-500 border-amber-500/20",
  },
  SEMI_PRIVATE: {
    label: "نیمه‌خصوصی",
    badgeClass: "bg-orange-500/10 text-orange-500 border-orange-500/20",
  },
  GROUP: {
    label: "گروهی",
    badgeClass: "bg-sky-500/10 text-sky-500 border-sky-500/20",
  },
};

export default function TodayScheduleCard({ schedule = {} }) {
  const rawType = schedule.classType || schedule.type || "GROUP";
  const typeConfig = CLASS_TYPE_CONFIG[rawType] || CLASS_TYPE_CONFIG.GROUP;
  const isPrivate = rawType === "PRIVATE";

  const title = schedule.classTitle ?? schedule.class?.title ?? "بدون عنوان";
  const coach = fullName(schedule.coach) || schedule.coachName || "مربی نامشخص";

  const studentName = schedule.memberName || fullName(schedule.member) || schedule.studentName;
  const studentCount = schedule.memberCount ?? schedule.studentCount;

  const status = getScheduleStatus(schedule.startTime, schedule.endTime);
console.log("TodayScheduleCard schedule:", schedule);
console.log("classType:", schedule.classType);
console.log("type:", schedule.type);
  return (
    <Link
      href={schedule.classId ? `/classes/${schedule.classId}` : "#"}
      className="group flex items-center justify-between gap-4 px-4 py-3 border-b border-[var(--border-soft)] last:border-0 hover:bg-[var(--surface-muted)]/60 transition-colors"
      dir="rtl"
    >
      {/* بخش راست: ساعت + عنوان کلاس + نشان نوع کلاس */}
      <div className="flex items-center gap-3 shrink-0 min-w-[200px]">
        {/* باکس ساعت با متغیرهای تم */}
        <div className="flex flex-col items-center justify-center rounded-xl bg-[var(--surface-muted)] px-2.5 py-1.5 min-w-[68px] border border-[var(--border-soft)] group-hover:border-[var(--primary-border)] transition-colors">
          <span className="text-[12px] font-black text-[var(--foreground)] tracking-tight">
            {formatFaTime(schedule.startTime)}
          </span>
          {schedule.endTime && (
            <span className="text-[10px] text-[var(--text-muted)] font-medium -mt-0.5">
              تا {formatFaTime(schedule.endTime)}
            </span>
          )}
        </div>

        {/* عنوان و بج نوع کلاس */}
        <div className="flex flex-col gap-0.5">
          <div className="flex items-center gap-1.5">
            <span className="text-[13px] font-bold text-[var(--foreground)] group-hover:text-[var(--primary)] transition-colors">
              {title}
            </span>
          </div>
          <div>
            <span className={`inline-block text-[10px] font-bold px-1.5 py-0.5 rounded-md border ${typeConfig.badgeClass}`}>
              {typeConfig.label}
            </span>
          </div>
        </div>
      </div>

      {/* بخش وسط: اطلاعات شاگرد و مربی */}
      <div className="flex items-center gap-5 text-[12px] text-[var(--text-muted)] flex-1 justify-center">
        {/* شاگرد */}
        <div className="flex items-center gap-1.5">
          {isPrivate ? (
            <>
              <User size={13} className="text-amber-500 shrink-0" />
              <span>
                شاگرد: <strong className="font-bold text-[var(--foreground)]">{studentName || "ثبت‌نشده"}</strong>
              </span>
            </>
          ) : (
            <>
              <Users size={13} className="text-sky-500 shrink-0" />
              <span>
                ظرفیت: <strong className="font-bold text-[var(--foreground)]">{fa(studentCount)} شاگرد</strong>
              </span>
            </>
          )}
        </div>

        <span className="h-3 w-px bg-[var(--border-soft)]" />

        {/* مربی */}
        <div className="flex items-center gap-1.5">
          <UserCheck size={13} className="text-[var(--text-muted)] shrink-0" />
          <span>
            مربی: <span className="font-bold text-[var(--foreground)]">{coach}</span>
          </span>
        </div>
      </div>

      {/* بخش چپ: وضعیت کلاس + فلش هدایت */}
      <div className="flex items-center gap-2 shrink-0">
        {status.state === "ACTIVE" && (
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-500 border border-emerald-500/20">
            <span className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            در حال برگزاری
          </span>
        )}

        {status.state === "UPCOMING" && (
          <span className="inline-flex items-center gap-1 rounded-full bg-[var(--surface-muted)] px-2.5 py-1 text-[11px] font-bold text-[var(--text-muted)] border border-[var(--border-soft)]">
            <Clock size={11} className="text-[var(--text-muted)]" />
            شروع نشده
          </span>
        )}

        {status.state === "FINISHED" && (
          <span className="inline-flex items-center rounded-full bg-[var(--surface-muted)]/50 px-2.5 py-0.5 text-[11px] font-medium text-[var(--text-muted)] opacity-60 border border-[var(--border-soft)]">
            پایان یافته
          </span>
        )}

        <ChevronLeft
          size={16}
          className="text-[var(--text-muted)] group-hover:text-[var(--primary)] group-hover:-translate-x-0.5 transition-all mr-0.5"
        />
      </div>
    </Link>
  );
}
