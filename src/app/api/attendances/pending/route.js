import { NextResponse } from "next/server";
import moment from "moment-jalaali";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { auth } from "@/lib/auth/auth";

moment.loadPersian({ dialect: "persian-modern", usePersianDigits: false });

const TEHRAN_OFFSET = "+03:30";

function getToday() {
  return moment().utcOffset(TEHRAN_OFFSET);
}

function getDayRange(date) {
  const ymd = date.format("YYYY-MM-DD");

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

function getTehranDate(date) {
  const value = moment(date).utcOffset(TEHRAN_OFFSET);
  return value.isValid() ? value.startOf("day") : null;
}

function getFirstDate(classData, schedule) {
  const classStart = classData.startDate
    ? getTehranDate(classData.startDate)
    : null;
  const scheduleCreated = schedule.createdAt
    ? getTehranDate(schedule.createdAt)
    : null;

  if (classStart && scheduleCreated) {
    return moment.max(classStart, scheduleCreated);
  }

  return classStart || scheduleCreated || getToday().startOf("day");
}

function getExpectedDates(firstDate, dayOfWeek, today) {
  const dates = [];

  if (firstDate.isAfter(today, "day")) return dates;

  const first = firstDate.clone();
  const offset = (dayOfWeek - getProjectDayOfWeek(first) + 7) % 7;
  first.add(offset, "days");

  for (
    const cursor = first.clone();
    !cursor.isAfter(today, "day");
    cursor.add(7, "days")
  ) {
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
      return NextResponse.json(
        { error: "حساب کاربری به پرونده مربی متصل نشده است." },
        { status: 404 }
      );
    }

    ownCoachId = coach.id;
  }

  try {
    const today = getToday();

    const classes = await prisma.class.findMany({
      where: {
        isActive: true,
        ...(ownCoachId ? { coachId: ownCoachId } : {}),
      },
      include: {
        coach: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
          },
        },
        enrollments: {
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

    const pending = [];

    for (const classData of classes) {
      const schedules =
        classData.type === "GROUP"
          ? classData.schedules
          : classData.memberSchedules;

      for (const schedule of schedules) {
        if (!schedule.member && classData.type !== "GROUP") continue;

        const firstDate = getFirstDate(classData, schedule);
        const expectedDates = getExpectedDates(
          firstDate,
          schedule.dayOfWeek,
          today.startOf("day")
        );

        for (const date of expectedDates) {
          if (!sessionHasEnded(date, schedule.endTime, today)) continue;

          const members =
            classData.type === "GROUP"
              ? classData.enrollments
                  .filter(
                    (item) =>
                      item.member &&
                      getTehranDate(item.createdAt)?.isSameOrBefore(date, "day")
                  )
                  .map((item) => ({
                    id: item.member.id,
                    name: fullName(item.member),
                  }))
              : schedule.member &&
                  getTehranDate(schedule.createdAt)?.isSameOrBefore(date, "day")
                ? [
                    {
                      id: schedule.member.id,
                      name: fullName(schedule.member),
                    },
                  ]
                : [];

          if (!members.length) continue;

          const dateRange = getDayRange(date);

          const attendances = await prisma.attendance.findMany({
            where: {
              classId: classData.id,
              date: {
                gte: dateRange.start,
                lte: dateRange.end,
              },
              memberId: { in: members.map((member) => member.id) },
              ...(classData.type === "GROUP"
                ? { classScheduleId: schedule.id }
                : { memberScheduleId: schedule.id }),
            },
            select: {
              memberId: true,
            },
          });

          const recordedIds = new Set(
            attendances.map((attendance) => attendance.memberId)
          );

          const missingMembers = members.filter(
            (member) => !recordedIds.has(member.id)
          );

          if (!missingMembers.length) continue;

          pending.push({
            scheduleKey: `${classData.id}:${schedule.id}:${date.format("YYYY-MM-DD")}`,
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

    pending.sort((a, b) => {
      const dateCompare = String(b.date).localeCompare(String(a.date));
      if (dateCompare !== 0) return dateCompare;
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
