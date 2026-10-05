// src/app/api/members/[id]/attendance/route.js
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import {
  VALID_STATUSES,
  SESSION_STATUSES,
  RULE_MESSAGES,
  AttendanceRuleError,
  getGregorianDateRange,
  getProjectDayOfWeek,
  isFutureDate,
  resolveSchedule,
  findTuitionForDate,
  consumeSession,
} from "@/lib/attendanceRules";

function getId(params) {
  const id = Number(params?.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function fail(code, message, status = 400) {
  return NextResponse.json({ error: message, code }, { status });
}

// مربی از روی user.id → coachId تعیین می‌شود (نه username داخل JWT).
async function getOwnCoachId(user) {
  if (user?.role !== "COACH") return { ownCoachId: null };

  const row = await prisma.user.findUnique({
    where: { id: Number(user.id) },
    select: { coachId: true },
  });
  if (!row?.coachId) {
    return { error: fail("COACH_NOT_LINKED", "حساب کاربری به پرونده مربی متصل نشده است.", 404) };
  }
  return { ownCoachId: row.coachId };
}

export async function GET(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
  if (__auth.response) return __auth.response;

  try {
    const resolvedParams = await params;
    const memberId = getId(resolvedParams);
    if (!memberId) return fail("INVALID_MEMBER", "شناسه شاگرد نامعتبر است.");

    // مربی فقط ثبت‌نام و حضور و غیابِ کلاس‌های خودش را می‌بیند (قبلاً همه‌ی کلاس‌ها را می‌دید).
    const own = await getOwnCoachId(__auth.user);
    if (own.error) return own.error;
    const classScope = own.ownCoachId ? { class: { coachId: own.ownCoachId } } : {};

    const [enrollments, attendances] = await Promise.all([
      prisma.enrollment.findMany({
        where: { memberId, isActive: true, ...classScope },
        include: { class: { select: { id: true, title: true, type: true } } },
      }),
      prisma.attendance.findMany({
        where: { memberId, ...classScope },
        orderBy: { date: "desc" },
        include: { class: { select: { id: true, title: true } } },
      }),
    ]);

    return NextResponse.json({
      enrollments: enrollments.map((e) => ({ id: e.id, classId: e.classId, class: e.class })),
      attendances,
    });
  } catch (error) {
    console.error("GET /api/members/[id]/attendance error:", error);
    return fail("SERVER_ERROR", "خطا در دریافت اطلاعات حضور.", 500);
  }
}

export async function POST(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
  if (__auth.response) return __auth.response;

  const own = await getOwnCoachId(__auth.user);
  if (own.error) return own.error;

  try {
    const resolvedParams = await params;
    const memberId = getId(resolvedParams);
    if (!memberId) return fail("INVALID_MEMBER", "شناسه شاگرد نامعتبر است.");

    const body = await request.json();
    const classId = Number(body.classId);
    const status = String(body.status || "").trim();
    const note = body.note ? String(body.note).trim() : null;

    if (!Number.isInteger(classId) || classId <= 0) return fail("INVALID_CLASS", "شناسه کلاس نامعتبر است.");
    if (!VALID_STATUSES.includes(status)) return fail("INVALID_STATUS", "وضعیت حضور نامعتبر است.");

    const range = getGregorianDateRange(body.date);
    if (!range) return fail("INVALID_DATE", "تاریخ نامعتبر است.");
    if (isFutureDate(range)) return fail("FUTURE_DATE", RULE_MESSAGES.FUTURE_DATE);

    const dayOfWeek = getProjectDayOfWeek(range);

    const classData = await prisma.class.findUnique({
      where: { id: classId },
      select: { id: true, type: true, coachId: true, isActive: true },
    });
    if (!classData) return fail("CLASS_NOT_FOUND", "کلاس پیدا نشد.", 404);

    // مربی فقط برای کلاس‌های خودش می‌تواند ثبت کند (مثل /api/attendances)
    if (own.ownCoachId && classData.coachId !== own.ownCoachId) {
      return fail("FORBIDDEN", "این کلاس در دسترس این مربی نیست.", 403);
    }
    if (!classData.isActive) {
      return fail("CLASS_ARCHIVED", "این کلاس آرشیو شده و امکان ثبت حضور و غیاب جدید برای آن وجود ندارد.", 409);
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: { memberId_classId: { memberId, classId } },
    });
    if (!enrollment || !enrollment.isActive) {
      return fail("NOT_ENROLLED", "شاگرد در این کلاس ثبت‌نام فعالی ندارد.");
    }

    // برای PRIVATE و SEMI_PRIVATE از memberSchedule استفاده می‌شود، برای GROUP از classSchedule
    const { schedule, scheduleType } = await resolveSchedule(prisma, {
      classType: classData.type,
      classId,
      memberId,
      dayOfWeek,
      scheduleId: body.scheduleId,
    });
    if (!schedule) return fail("NO_SCHEDULE", RULE_MESSAGES.NO_SCHEDULE);

    const scheduleRef =
      scheduleType === "CLASS" ? { classScheduleId: schedule.id } : { memberScheduleId: schedule.id };

    // کل عملیات در یک تراکنش: بررسی تکراری، بررسی شهریه، ساخت رکورد، کسر جلسه
    const result = await prisma.$transaction(async (tx) => {
      const existing = await tx.attendance.findFirst({
        where: {
          memberId,
          classId,
          date: { gte: range.start, lte: range.end },
          ...scheduleRef,
        },
        select: { id: true },
      });
      if (existing) {
        throw new AttendanceRuleError("ALREADY_RECORDED", RULE_MESSAGES.ALREADY_RECORDED, 409);
      }

      let period = null;
      if (SESSION_STATUSES.includes(status)) {
        const found = await findTuitionForDate(tx, { memberId, classId, range });
        if (found.status === "NO_PERIOD") {
          throw new AttendanceRuleError("NO_TUITION", RULE_MESSAGES.NO_TUITION, 400);
        }
        if (found.status === "EXHAUSTED") {
          throw new AttendanceRuleError("TUITION_EXHAUSTED", RULE_MESSAGES.TUITION_EXHAUSTED, 409);
        }
        period = found.period;
      }

      const attendance = await tx.attendance.create({
        data: {
          memberId,
          classId,
          date: range.start,
          status,
          note,
          ...(period ? { tuitionPeriodId: period.id } : {}),
          ...scheduleRef,
        },
      });

      const updatedPeriod = period ? await consumeSession(tx, period) : null;
      return { attendance, updatedPeriod };
    });

    return NextResponse.json({
      success: true,
      attendance: result.attendance,
      ...(result.updatedPeriod
        ? {
            usedSessions: result.updatedPeriod.usedSessions,
            remainingSessions: result.updatedPeriod.totalSessions - result.updatedPeriod.usedSessions,
          }
        : {}),
    });
  } catch (error) {
    if (error instanceof AttendanceRuleError) {
      return fail(error.code, error.message, error.status);
    }
    console.error("POST /api/members/[id]/attendance error:", error);
    return fail("SERVER_ERROR", "خطا در ثبت حضور و غیاب.", 500);
  }
}
