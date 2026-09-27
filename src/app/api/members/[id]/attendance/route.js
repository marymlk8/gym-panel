// src/app/api/members/[id]/attendance/route.js
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

const TEHRAN_OFFSET = "+03:30";
const VALID_STATUSES = ["PRESENT", "ABSENT", "EXCUSED", "CANCELLED"];
const SESSION_STATUSES = ["PRESENT", "ABSENT"];

function getGregorianDateRange(dateInput) {
  // date ورودی این فرم‌ها همیشه YYYY-MM-DD یا ISO میلادیه، نه شمسی
  const ymd = String(dateInput).slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(ymd)) return null;
  return {
    start: new Date(`${ymd}T00:00:00${TEHRAN_OFFSET}`),
    end: new Date(`${ymd}T23:59:59.999${TEHRAN_OFFSET}`),
  };
}

function getProjectDayOfWeek(date) {
  // شنبه=0 ... جمعه=6 (مطابق groupEnrollment.js)
  const shifted = new Date(date.getTime() + 3.5 * 60 * 60 * 1000);
  return (shifted.getUTCDay() + 1) % 7;
}

function getId(params) {
  const id = Number(params?.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

export async function GET(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
  if (__auth.response) return __auth.response;

  try {
    const resolvedParams = await params;
    const memberId = getId(resolvedParams);
    if (!memberId) {
      return NextResponse.json({ error: "شناسه شاگرد نامعتبر است." }, { status: 400 });
    }

    const [enrollments, attendances] = await Promise.all([
      prisma.enrollment.findMany({
        where: { memberId, isActive: true },
        include: { class: { select: { id: true, title: true, type: true } } },
      }),
      prisma.attendance.findMany({
        where: { memberId },
        orderBy: { date: "desc" },
        include: { class: { select: { id: true, title: true } } },
      }),
    ]);

    return NextResponse.json({
      enrollments: enrollments.map((e) => ({
        id: e.id,
        classId: e.classId,
        class: e.class,
      })),
      attendances,
    });
  } catch (error) {
    console.error("GET /api/members/[id]/attendance error:", error);
    return NextResponse.json({ error: "خطا در دریافت اطلاعات حضور." }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
  if (__auth.response) return __auth.response;

  try {
    const resolvedParams = await params;
    const memberId = getId(resolvedParams);
    if (!memberId) {
      return NextResponse.json({ error: "شناسه شاگرد نامعتبر است." }, { status: 400 });
    }

    const body = await request.json();
    const classId = Number(body.classId);
    const status = String(body.status || "").trim();
    const note = body.note ? String(body.note).trim() : null;

    if (!Number.isInteger(classId) || classId <= 0) {
      return NextResponse.json({ error: "شناسه کلاس نامعتبر است." }, { status: 400 });
    }
    if (!VALID_STATUSES.includes(status)) {
      return NextResponse.json({ error: "وضعیت حضور نامعتبر است." }, { status: 400 });
    }

    const dateRange = getGregorianDateRange(body.date);
    if (!dateRange) {
      return NextResponse.json({ error: "تاریخ نامعتبر است." }, { status: 400 });
    }
    const dayOfWeek = getProjectDayOfWeek(dateRange.start);

    // شاگرد باید واقعاً در این کلاس ثبت‌نام فعال داشته باشد
    const enrollment = await prisma.enrollment.findUnique({
  where: { memberId_classId: { memberId, classId } },
});
if (!enrollment || !enrollment.isActive) {
  return NextResponse.json({ error: "شاگرد در این کلاس ثبت‌نام فعالی ندارد." }, { status: 400 });
}

    const classData = await prisma.class.findUnique({ where: { id: classId } });
    if (!classData) {
      return NextResponse.json({ error: "کلاس پیدا نشد." }, { status: 404 });
    }

    // پیدا کردن شیفت (schedule) همین روز از هفته برای این کلاس/شاگرد
    let schedule = null;
    let scheduleType = null;

    if (body.scheduleId) {
      if (classData.type === "PRIVATE") {
        schedule = await prisma.memberSchedule.findFirst({
          where: { id: Number(body.scheduleId), classId, memberId, dayOfWeek },
        });
        scheduleType = "MEMBER";
      } else {
        schedule = await prisma.classSchedule.findFirst({
          where: { id: Number(body.scheduleId), classId, dayOfWeek },
        });
        scheduleType = "CLASS";
      }
    } else {
      // بدون scheduleId مشخص: اولین شیفت همین روز را بردار
      if (classData.type === "PRIVATE") {
        schedule = await prisma.memberSchedule.findFirst({
          where: { classId, memberId, dayOfWeek },
          orderBy: { startTime: "asc" },
        });
        scheduleType = "MEMBER";
      } else {
        schedule = await prisma.classSchedule.findFirst({
          where: { classId, dayOfWeek },
          orderBy: { startTime: "asc" },
        });
        scheduleType = "CLASS";
      }
    }

    if (!schedule) {
      return NextResponse.json({ error: "برای این تاریخ، جلسه‌ای در برنامه‌ی این کلاس ثبت نشده است." }, { status: 400 });
    }

    const scheduleWhere =
      scheduleType === "CLASS" ? { classScheduleId: schedule.id } : { memberScheduleId: schedule.id };

    const existing = await prisma.attendance.findFirst({
      where: { memberId, classId, date: { gte: dateRange.start, lte: dateRange.end }, ...scheduleWhere },
    });
    if (existing) {
      return NextResponse.json({ error: "حضور این جلسه قبلاً ثبت شده است." }, { status: 409 });
    }

    if (SESSION_STATUSES.includes(status)) {
      const activePeriod = await prisma.tuitionPeriod.findFirst({
        where: {
          memberId, classId, isActive: true,
          startDate: { lte: dateRange.end },
          endDate: { gte: dateRange.start },
        },
        orderBy: { startDate: "desc" },
      });

      if (!activePeriod) {
        return NextResponse.json({ error: "دوره شهریه فعالی برای این تاریخ پیدا نشد." }, { status: 400 });
      }
      if (activePeriod.usedSessions >= activePeriod.totalSessions) {
        return NextResponse.json({ error: "ظرفیت دوره شهریه تمام شده است." }, { status: 400 });
      }

      const result = await prisma.$transaction(async (tx) => {
        const attendance = await tx.attendance.create({
          data: {
            memberId, classId, tuitionPeriodId: activePeriod.id,
            date: dateRange.start, status, note,
            ...(scheduleType === "CLASS" ? { classScheduleId: schedule.id } : { memberScheduleId: schedule.id }),
          },
        });
        const updatedPeriod = await tx.tuitionPeriod.update({
          where: { id: activePeriod.id },
          data: {
            usedSessions: { increment: 1 },
            isActive: activePeriod.usedSessions + 1 < activePeriod.totalSessions,
          },
        });
        return { attendance, updatedPeriod };
      });

      return NextResponse.json({ success: true, attendance: result.attendance });
    }

    // EXCUSED / CANCELLED — بدون مصرف شهریه
    const attendance = await prisma.attendance.create({
      data: {
        memberId, classId, date: dateRange.start, status, note,
        ...(scheduleType === "CLASS" ? { classScheduleId: schedule.id } : { memberScheduleId: schedule.id }),
      },
    });

    return NextResponse.json({ success: true, attendance });
  } catch (error) {
    console.error("POST /api/members/[id]/attendance error:", error);
    return NextResponse.json({ error: "خطا در ثبت حضور و غیاب." }, { status: 500 });
  }
}
