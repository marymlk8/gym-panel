import { NextResponse } from "next/server";
import moment from "moment-jalaali";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { auth } from "@/lib/auth/auth";

moment.loadPersian({ dialect: "persian-modern", usePersianDigits: false });

const TEHRAN_OFFSET = "+03:30";

function getTehranDayRange(date) {
  const start = moment(date).startOf("day");
  const ymd = start.format("YYYY-MM-DD");

  return {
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

function isToday(date) {
  return date.isSame(moment(), "day");
}

function sessionHasStarted(date, startTime) {
  if (!isToday(date)) return true;

  const nowMinutes = moment().hour() * 60 + moment().minute();
  return nowMinutes >= getTimeInMinutes(startTime);
}

function getFirstDate(classData, scheduleCreatedAt) {
  const classStart = classData.startDate
    ? moment(classData.startDate).startOf("day")
    : null;
  const scheduleStart = scheduleCreatedAt
    ? moment(scheduleCreatedAt).startOf("day")
    : null;

  if (classStart && classStart.isValid()) return classStart;
  if (scheduleStart && scheduleStart.isValid()) return scheduleStart;
  return moment().startOf("day");
}

function getExpectedDates(firstDate, dayOfWeek) {
  const today = moment().startOf("day");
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
      return NextResponse.json(
        { error: "حساب کاربری به پرونده مربی متصل نشده است." },
        { status: 404 }
      );
    }

    ownCoachId = coach.id;
  }

  try {
    const classes = await prisma.class.findMany({
      where: {
        isActive: true,
        ...(ownCoachId ? { coachId: ownCoachId } : {}),
      },
      include: {
        coach: { select: { id: true, firstname: true, lastname: true } },
        enrollments: {
          where: { isActive: true },
          include: {
            member: {
              select: {
                id: true,
                firstname: true,
                lastname: true,
              },
            },
          },
        },
        schedules: {
          orderBy: { startTime: "asc" },
        },
        memberSchedules: {
          include: {
            member: {
              select: {
                id: true,
                firstname: true,
                lastname: true,
              },
            },
          },
          orderBy: { startTime: "asc" },
        },
      },
      orderBy: { title: "asc" },
    });

    const pendingMap = new Map();

    for (const classData of classes) {
      const schedules =
        classData.type === "GROUP"
          ? classData.schedules
          : classData.memberSchedules;

      for (const schedule of schedules) {
        const firstDate = getFirstDate(classData, schedule.createdAt);
        const expectedDates = getExpectedDates(firstDate, schedule.dayOfWeek);

        const scheduleMemberIds =
          classData.type === "GROUP"
            ? classData.enrollments.map((item) => item.memberId)
            : [schedule.memberId];

        const uniqueMemberIds = [...new Set(scheduleMemberIds)];
        if (!uniqueMemberIds.length) continue;

        for (const date of expectedDates) {
          if (!sessionHasStarted(date, schedule.startTime)) continue;

          const dateRange = getTehranDayRange(date);

          const attendances = await prisma.attendance.findMany({
            where: {
              classId: classData.id,
              date: {
                gte: dateRange.start,
                lte: dateRange.end,
              },
              ...(classData.type === "GROUP"
                ? { classScheduleId: schedule.id }
                : { memberScheduleId: schedule.id }),
              memberId: { in: uniqueMemberIds },
            },
            select: { memberId: true },
          });

          const recordedIds = new Set(attendances.map((item) => item.memberId));
          const missingMembers = classData.enrollments
            .filter((enrollment) => uniqueMemberIds.includes(enrollment.memberId))
            .filter((enrollment) => !recordedIds.has(enrollment.memberId))
            .map((enrollment) => ({
              id: enrollment.member.id,
              name: fullName(enrollment.member),
            }));

          if (!missingMembers.length) continue;

          const key = `${classData.id}:${schedule.id}:${date.format("YYYY-MM-DD")}`;

          pendingMap.set(key, {
            scheduleKey: key,
            classId: classData.id,
            classTitle: classData.title,
            classType: classData.type,
            date: date.format("YYYY-MM-DD"),
            dateLabel: date.format("jYYYY/jMM/jDD"),
            startTime: schedule.startTime,
            endTime: schedule.endTime,
            coachName: fullName(classData.coach),
            members: missingMembers,
          });
        }
      }
    }

    const pending = [...pendingMap.values()].sort((a, b) => {
      const dateCompare = String(a.date).localeCompare(String(b.date));
      if (dateCompare !== 0) return -dateCompare;
      return String(a.startTime).localeCompare(String(b.startTime));
    });

    return NextResponse.json({
      success: true,
      count: pending.length,
      pending,
    });
  } catch (error) {
    console.error("GET /api/attendances/pending error:", error);

    return NextResponse.json(
      { error: "خطا در دریافت هشدارهای حضور و غیاب." },
      { status: 500 }
    );
  }
}
