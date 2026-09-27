"use client";

import Link from "next/link";
import { ExternalLink, UserRound, Users } from "lucide-react";

function faNumber(value) {
  return Number(value || 0).toLocaleString("fa-IR");
}

function fullName(person) {
  if (!person) return "";
  if (person.name) return person.name;
  return [person.firstname, person.lastname].filter(Boolean).join(" ");
}

export default function TodayScheduleCard({ schedule = {} }) {
  const isPrivate = schedule.classType === "PRIVATE" || schedule.type === "PRIVATE";
  const classId = schedule.classId ?? schedule.class?.id;
  const classTitle = schedule.classTitle ?? schedule.class?.title ?? "کلاس بدون عنوان";
  const coachName = fullName(schedule.coach) || schedule.coachName || "بدون مربی";
  const memberName = fullName(schedule.member) || schedule.memberName || "—";
  const href = classId ? `/classes/${classId}` : "/classes";

  return (
    <Link
      href={href}
      className={`group block rounded-2xl border border-neutral-200/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md ${
        isPrivate ? "hover:border-accent-200" : "hover:border-primary-200"
      }`}
    >
      <div className="flex items-start gap-3">
        <div
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
            isPrivate
              ? "bg-accent-50 text-accent-600"
              : "bg-primary-50 text-primary-600"
          }`}
        >
          {isPrivate ? <UserRound size={17} /> : <Users size={17} />}
        </div>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3
              className={`truncate text-sm font-black text-neutral-900 ${
                isPrivate ? "group-hover:text-accent-600" : "group-hover:text-primary-600"
              }`}
            >
              {classTitle}
            </h3>
            <span
              className={`rounded-full px-2 py-0.5 text-[9px] font-black ${
                isPrivate
                  ? "bg-accent-50 text-accent-600"
                  : "bg-primary-50 text-primary-600"
              }`}
            >
              {isPrivate ? "خصوصی" : "گروهی"}
            </span>
          </div>
          <div className="mt-1.5 text-[11px] font-medium text-neutral-400">مربی: {coachName}</div>
          {isPrivate ? (
            <div className="mt-3 rounded-xl border border-accent-200 bg-accent-50/70 px-3 py-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-black text-neutral-700">{memberName}</span>
                <span className="text-[11px] font-black text-neutral-600" dir="ltr">{schedule.startTime || "—"} تا {schedule.endTime || "—"}</span>
              </div>
            </div>
          ) : (
            <div className="mt-2 text-[11px] font-bold text-neutral-400">{faNumber(schedule.memberCount ?? schedule.studentCount)} شاگرد</div>
          )}
        </div>
        <ExternalLink
          size={14}
          className={`mt-1 shrink-0 text-neutral-300 transition ${
            isPrivate ? "group-hover:text-accent-600" : "group-hover:text-primary-600"
          }`}
        />
      </div>
    </Link>
  );
}
