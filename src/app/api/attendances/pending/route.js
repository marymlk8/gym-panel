// src/app/api/attendances/pending/route.js
import { NextResponse } from "next/server";
import moment from "moment-jalaali";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { auth } from "@/lib/auth/auth";
import { TEHRAN_OFFSET, evaluateTuition } from "@/lib/attendanceRules";
import { attendablePeriodWhere } from "@/lib/tuitionPeriods";

moment.loadPersian({ dialect: "persian-modern", usePersianDigits: false });

// هشدار فقط جلسات این تعداد روز اخیر را بررسی می‌کند (هم سرعت، هم مرتبط ماندن هشدارها).
// اگر می‌خواهید کل سابقه بررسی شود عدد را بزرگ‌تر کنید.
const LOOKBACK_DAYS = 90;

function getToday() {
  return moment().utcOffset(TEHRAN_OFFSET);
}

function getDayRange(date) {
  const ymd = date.format("YYYY-MM-DD");
  return {
    ymd,
    start: new Date(`${ymd}T00:00:00${TEHRAN_OFFSET}`),
    end: new Date(`${ymd}T23:59:59.999${TEHRAN_OFFSET}`),
  };
}

function getProjectDayOfWeek(date) {
  return (date.day() + 1) % 7;
}

function getTimeInMinutes(time) {
  if (!time) return 0;
  const [hour, minute] = String(time).split(":").map(Number);
  return (hour || 0) * 60 + (minute || 0);
}

function fullName(person) {
  return `${person?.firstname || ""} ${person?.lastname || ""}`.trim() || "بدون نام";
}

function getTehranDate(date) {
  const value = moment(date).utcOffset(TEHRAN_OFFSET);
  return value.isValid() ? value.startOf("day") : null;
}

function getFirstDate(classData, schedule) {
  const classStart = classData.startDate ? getTehranDate(classData.startDate) : null;
  const scheduleCreated = schedule.createdAt ? getTehranDate(schedule.createdAt) : null;

  if (classStart && scheduleCreated) return moment.max(classStart, scheduleCreated);
  return classStart || scheduleCreated || getToday().startOf("day");
}

function getExpectedDates(firstDate, dayOfWeek, today) {
  const dates = [];
  if (firstDate.isAfter(today, "day")) return dates;

  const first = firstDate.clone();
  const offset = (dayOfWeek - getProjectDayOfWeek(first) + 7) % 7;
  first.add(offset, "days");

  for (const cursor = first.clone(); !cursor.isAfter(today, "day"); cursor.add(7, "days")) {
    dates.push(cursor.clone());
  }
  return dates;
}

function sessionHasEnded(date, endTime, today) {
  if (date.isBefore(today, "day")) return true;
  if (date.isAfter(today, "day")) return false;
  const nowMinutes = today.hours() * 60 + today.minutes();
  return nowMinutes >= getTimeInMinutes(endTime);
}

export async function GET() {
  const __auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
  if (__auth.response) return __auth.response;

  const session = await auth();
  let ownCoachId = null;

  if (session?.user?.role === "COACH") {
    const coach = await prisma.coach.findFirst({
      where: { user: { username: session.user.username } },
      select: { id: true },
    });
    if (!coach) {
      return NextResponse.json({ error: "حساب کاربری به پرونده مربی متصل نشده است." }, { status: 404 });
    }
    ownCoachId = coach.id;
  }

  try {
    const today = getToday();
    const todayStart = today.clone().startOf("day");
    const windowStart = todayStart.clone().subtract(LOOKBACK_DAYS, "days");

    const classes = await prisma.class.findMany({
      where: { isActive: true, ...(ownCoachId ? { coachId: ownCoachId } : {}) },
      include: {
        coach: { select: { id: true, firstname: true, lastname: true } },
        enrollments: {
          include: { member: { select: { id: true, firstname: true, lastname: true } } },
        },
        schedules: { orderBy: { startTime: "asc" } },
        memberSchedules: {
          include: { member: { select: { id: true, firstname: true, lastname: true } } },
          orderBy: { startTime: "asc" },
        },
      },
      orderBy: { title: "asc" },
    });

    const pending = [];

    for (const classData of classes) {
      const isGroup = classData.type === "GROUP";
      const schedules = isGroup ? classData.schedules : classData.memberSchedules;

      /* 1) همه‌ی جلسات برگزارشده‌ی مورد انتظار را در حافظه بساز */
      const sessions = [];

      for (const schedule of schedules) {
        if (!isGroup && !schedule.member) continue;

        const firstDate = moment.max(getFirstDate(classData, schedule), windowStart);
        const expectedDates = getExpectedDates(firstDate, schedule.dayOfWeek, todayStart);

        for (const date of expectedDates) {
          if (!sessionHasEnded(date, schedule.endTime, today)) continue;

          const members = isGroup
            ? classData.enrollments
                .filter((item) => item.member && getTehranDate(item.createdAt)?.isSameOrBefore(date, "day"))
                .map((item) => ({ id: item.member.id, name: fullName(item.member) }))
            : schedule.member && getTehranDate(schedule.createdAt)?.isSameOrBefore(date, "day")
              ? [{ id: schedule.member.id, name: fullName(schedule.member) }]
              : [];

          if (members.length) sessions.push({ schedule, date, members });
        }
      }

      if (!sessions.length) continue;

      /* 2) به‌جای یک کوئری برای هر جلسه، برای کل کلاس فقط دو کوئری */
      const memberIds = [...new Set(sessions.flatMap((s) => s.members.map((m) => m.id)))];
      const rangeStart = getDayRange(moment.min(sessions.map((s) => s.date))).start;
      const rangeEnd = getDayRange(moment.max(sessions.map((s) => s.date))).end;

      const [attendances, periods] = await Promise.all([
        prisma.attendance.findMany({
          where: {
            classId: classData.id,
            memberId: { in: memberIds },
            date: { gte: rangeStart, lte: rangeEnd },
          },
          select: { memberId: true, date: true, classScheduleId: true, memberScheduleId: true },
        }),
        prisma.tuitionPeriod.findMany({
          where: {
            classId: classData.id,
            memberId: { in: memberIds },
            startDate: { lte: rangeEnd },
            endDate: { gte: rangeStart },
            ...attendablePeriodWhere(),
          },
          select: { memberId: true, startDate: true, endDate: true, usedSessions: true, totalSessions: true },
        }),
      ]);

      const recorded = new Set(
        attendances.map((a) => {
          const ref = a.classScheduleId != null ? `C${a.classScheduleId}` : `M${a.memberScheduleId}`;
          const ymd = moment(a.date).utcOffset(TEHRAN_OFFSET).format("YYYY-MM-DD");
          return `${ref}:${a.memberId}:${ymd}`;
        })
      );

      const periodsByMember = new Map();
      for (const period of periods) {
        if (!periodsByMember.has(period.memberId)) periodsByMember.set(period.memberId, []);
        periodsByMember.get(period.memberId).push(period);
      }

      /* 3) فقط شاگردانی که واقعاً ثبت نشده‌اند + وضعیت شهریه‌شان طبق قانون مشترک */
      for (const { schedule, date, members } of sessions) {
        const range = getDayRange(date);
        const refKey = isGroup ? `C${schedule.id}` : `M${schedule.id}`;

        const missingMembers = members
          .filter((m) => !recorded.has(`${refKey}:${m.id}:${range.ymd}`))
          .map((m) => ({
            ...m,
            // OK | NO_PERIOD | EXHAUSTED — همان قانونی که API ثبت استفاده می‌کند
            tuitionStatus: evaluateTuition(periodsByMember.get(m.id) || [], range).status,
          }));

        if (!missingMembers.length) continue;

        pending.push({
          scheduleKey: `${classData.id}:${schedule.id}:${range.ymd}`,
          scheduleId: schedule.id,
          scheduleType: isGroup ? "CLASS" : "MEMBER",
          classId: classData.id,
          classTitle: classData.title,
          classType: classData.type,
          date: range.ymd,
          dateLabel: date.format("jYYYY/jMM/jDD"),
          startTime: schedule.startTime,
          endTime: schedule.endTime,
          coachName: fullName(classData.coach),
          members: missingMembers,
        });
      }
    }

    pending.sort((a, b) => {
      const dateCompare = String(b.date).localeCompare(String(a.date));
      if (dateCompare !== 0) return dateCompare;
      return String(a.startTime).localeCompare(String(b.startTime));
    });

    return NextResponse.json({ success: true, count: pending.length, pending });
  } catch (error) {
    console.error("GET /api/attendances/pending error:", error);
    return NextResponse.json({ error: "خطا در دریافت هشدارهای حضور و غیاب." }, { status: 500 });
  }
}
