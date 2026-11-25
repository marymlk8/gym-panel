import { NextResponse } from "next/server";
import moment from "moment-jalaali";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
 import { auth } from "@/lib/auth/auth";
import { reconcileSessionOnStatusChange } from "@/lib/attendanceSession";
import { noBlockingInstallmentWhere } from "@/lib/installments";

moment.loadPersian({ dialect: "persian-modern", usePersianDigits: false });

const TEHRAN_OFFSET = "+03:30";
const VALID_STATUSES = ["PRESENT", "ABSENT", "EXCUSED", "CANCELLED"];
const SESSION_STATUSES = ["PRESENT", "ABSENT"];

function getTehranMoment(jalaliDate) {
  if (!jalaliDate) return null;
  const date = moment(jalaliDate, "jYYYY/jMM/jDD", true).startOf("day");
  return date.isValid() ? date : null;
}

function getGregorianDateRange(jalaliDate) {
  const date = getTehranMoment(jalaliDate);
  if (!date) return null;
  const ymd = date.format("YYYY-MM-DD");
  return {
    start: new Date(`${ymd}T00:00:00${TEHRAN_OFFSET}`),
    end: new Date(`${ymd}T23:59:59.999${TEHRAN_OFFSET}`),
  };
}

function getProjectDayOfWeek(jalaliDate) {
  const date = getTehranMoment(jalaliDate);
  return date ? (date.day() + 1) % 7 : null;
}

function fullName(person) {
  return `${person?.firstname || ""} ${person?.lastname || ""}`.trim() || "بدون نام";
}

export async function GET(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
  if (__auth.response) return __auth.response;
  const session = await auth();
  let ownCoachId = null;
  if (session?.user?.role === "COACH") {
    const coach = await prisma.coach.findFirst({ where: { user: { username: session.user.username } }, select: { id: true } });
    if (!coach) return NextResponse.json({ error: "حساب کاربری به پرونده مربی متصل نشده است." }, { status: 404 });
    ownCoachId = coach.id;
  }

  try {
    const { searchParams } = new URL(request.url);
    const classIdParam = searchParams.get("classId");
    const date = searchParams.get("date");

    if (!classIdParam) {
      if (!date) {
        const classes = await prisma.class.findMany({
          where: ownCoachId ? { coachId: ownCoachId } : undefined,
          orderBy: { title: "asc" },
          include: {
            coach: { select: { id: true, firstname: true, lastname: true } },
            _count: { select: { enrollments: true } },
          },
        });

        return NextResponse.json({
          classes: classes.map((item) => ({
            id: item.id,
            title: item.title,
            type: item.type,
            coach: item.coach,
            memberCount: item._count.enrollments,
          })),
        });
      }

      const dateMoment = getTehranMoment(date);
      if (!dateMoment) {
        return NextResponse.json({ error: "تاریخ نامعتبر است." }, { status: 400 });
      }

      const dayOfWeek = getProjectDayOfWeek(date);
      const [groupSchedules, privateSchedules] = await Promise.all([
        prisma.classSchedule.findMany({
          where: { dayOfWeek, class: { type: "GROUP", ...(ownCoachId ? { coachId: ownCoachId } : {}) } },
          include: {
            class: {
              include: {
                coach: { select: { id: true, firstname: true, lastname: true } },
                _count: { select: { enrollments: true } },
              },
            },
          },
          orderBy: { startTime: "asc" },
        }),
        prisma.memberSchedule.findMany({
          where: { dayOfWeek, class: { type: { in: ["PRIVATE", "SEMI_PRIVATE"] }, ...(ownCoachId ? { coachId: ownCoachId } : {}) } },
          include: {
            class: {
              include: {
                coach: { select: { id: true, firstname: true, lastname: true } },
                _count: { select: { enrollments: true } },
              },
            },
            member: { select: { id: true, firstname: true, lastname: true, nationalCode: true, phone: true, profileImage: true } },
          },
          orderBy: { startTime: "asc" },
        }),
      ]);

      const classesMap = new Map();
      for (const item of groupSchedules) {
        if (!classesMap.has(item.class.id)) {
          classesMap.set(item.class.id, {
            id: item.class.id,
            title: item.class.title,
            type: item.class.type,
            coach: item.class.coach,
            memberCount: item.class._count.enrollments,
            startTime: item.startTime,
            endTime: item.endTime,
          });
        }
      }
      for (const item of privateSchedules) {
        if (!classesMap.has(item.class.id)) {
          classesMap.set(item.class.id, {
            id: item.class.id,
            title: item.class.title,
            type: item.class.type,
            coach: item.class.coach,
            memberCount: item.class._count.enrollments,
            startTime: item.startTime,
            endTime: item.endTime,
          });
        }
      }

      return NextResponse.json({
        classes: Array.from(classesMap.values()).sort((a, b) =>
          String(a.startTime).localeCompare(String(b.startTime))
        ),
      });
    }

    const classId = Number(classIdParam);
    if (!Number.isInteger(classId) || classId <= 0) {
      return NextResponse.json({ error: "شناسه کلاس نامعتبر است." }, { status: 400 });
    }
    if (!date) {
      return NextResponse.json({ error: "تاریخ الزامی است." }, { status: 400 });
    }

    const dateRange = getGregorianDateRange(date);
    if (!dateRange) {
      return NextResponse.json({ error: "تاریخ شمسی نامعتبر است." }, { status: 400 });
    }

    const dayOfWeek = getProjectDayOfWeek(date);
    const classData = await prisma.class.findUnique({
      where: { id: classId },
      include: {
        coach: { select: { id: true, firstname: true, lastname: true } },
        enrollments: {
          orderBy: { member: { lastname: "asc" } },
          include: {
            member: { select: { id: true, firstname: true, lastname: true, nationalCode: true, phone: true, profileImage: true } },
          },
        },
      },
    });

    if (!classData) {
      return NextResponse.json({ error: "کلاس پیدا نشد." }, { status: 404 });
    }
    if (ownCoachId && classData.coach?.id !== ownCoachId) {
      return NextResponse.json({ error: "این کلاس در دسترس این مربی نیست." }, { status: 403 });
    }

    const [schedules, attendances] = await Promise.all([
      classData.type !== "GROUP"
        ? prisma.memberSchedule.findMany({
            where: { classId, dayOfWeek },
            orderBy: { startTime: "asc" },
            select: {
              id: true,
              memberId: true,
              startTime: true,
              endTime: true,
            },
          })
        : prisma.classSchedule.findMany({
            where: { classId, dayOfWeek },
            orderBy: { startTime: "asc" },
            select: { id: true, startTime: true, endTime: true },
          }),
      prisma.attendance.findMany({
        where: { classId, date: { gte: dateRange.start, lte: dateRange.end } },
        orderBy: { id: "asc" },
        select: {
          id: true,
          memberId: true,
          classScheduleId: true,
          memberScheduleId: true,
          status: true,
          note: true,
          editCount: true,
        },
      }),
    ]);

    const attendanceMap = new Map();
    for (const attendance of attendances) {
      const scheduleId = attendance.classScheduleId ?? attendance.memberScheduleId;
      if (scheduleId == null) continue;
      const scheduleType = attendance.classScheduleId != null ? "CLASS" : "MEMBER";
      attendanceMap.set(`${scheduleType}:${scheduleId}:${attendance.memberId}`, attendance);
    }

    const memberIds = classData.enrollments.map((e) => e.memberId);
    const tuitionPeriods = memberIds.length
      ? await prisma.tuitionPeriod.findMany({
          where: {
            memberId: { in: memberIds },
            classId,
            isActive: true,
            startDate: { lte: dateRange.end },
            endDate: { gte: dateRange.start },
            // قسط معوقِ از مهلت گذشته حضور را می‌بندد
            ...noBlockingInstallmentWhere(),
          },
          orderBy: { startDate: "desc" },
        })
      : [];

    const tuitionMap = new Map();
    for (const period of tuitionPeriods) {
      if (!tuitionMap.has(period.memberId)) tuitionMap.set(period.memberId, period);
    }

    const members = classData.enrollments.map((enrollment) => {
      const member = enrollment.member;
      const memberSchedules = classData.type !== "GROUP"
        ? schedules.filter((schedule) => schedule.memberId === member.id)
        : schedules;

      const memberAttendances = memberSchedules.map((schedule) => {
        const scheduleType = classData.type !== "GROUP" ? "MEMBER" : "CLASS";
        const attendance = attendanceMap.get(`${scheduleType}:${schedule.id}:${member.id}`) || null;
        return {
          scheduleId: schedule.id,
          scheduleType,
          startTime: schedule.startTime,
          endTime: schedule.endTime,
            attendance: attendance
      ? {
          id: attendance.id,
          status: attendance.status,
          note: attendance.note || "",
          editCount: attendance.editCount ?? 0,        // ← جدید
          canEdit: (attendance.editCount ?? 0) < 1,      // ← جدید
        }
      : null,
  };
      });

      const period = tuitionMap.get(member.id) || null;
      return {
        id: member.id,
        firstname: member.firstname,
        lastname: member.lastname,
        nationalCode: member.nationalCode,
        phone: member.phone,
        attendances: memberAttendances,
        tuitionPeriod: period
          ? {
              id: period.id,
              totalSessions: period.totalSessions,
              usedSessions: period.usedSessions,
              remainingSessions: period.totalSessions - period.usedSessions,
            }
          : null,
      };
    });

    return NextResponse.json({
      class: {
        id: classData.id,
        title: classData.title,
        type: classData.type,
        coach: classData.coach,
      },
      date,
      gregorianDate: dateRange.start.toISOString(),
      dayOfWeek,
      members,
    });
  } catch (error) {
    console.error("GET /api/attendances error:", error);
    return NextResponse.json({ error: "خطا در دریافت اطلاعات حضور و غیاب." }, { status: 500 });
  }
}

export async function POST(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
  if (__auth.response) return __auth.response;
  const session = await auth();
  let ownCoachId = null;
  if (session?.user?.role === "COACH") {
    const coach = await prisma.coach.findFirst({ where: { user: { username: session.user.username } }, select: { id: true } });
    if (!coach) return NextResponse.json({ error: "حساب کاربری به پرونده مربی متصل نشده است." }, { status: 404 });
    ownCoachId = coach.id;
  }

  try {
    const body = await request.json();

    const classId = Number(body.classId);
    const date = body.date;
    const records = Array.isArray(body.records) ? body.records : [];

    // جلوگیری از ارسال آرایه بسیار بزرگ و مصرف غیرعادی منابع سرور
    if (records.length > 500) {
      return NextResponse.json(
        {
          error:
            "تعداد رکوردهای حضور و غیاب در هر درخواست نمی‌تواند بیشتر از 500 باشد.",
        },
        { status: 400 }
      );
    }

    if (!Number.isInteger(classId) || classId <= 0) {
      return NextResponse.json(
        { error: "شناسه کلاس نامعتبر است." },
        { status: 400 }
      );
    }

    if (!date) {
      return NextResponse.json(
        { error: "تاریخ الزامی است." },
        { status: 400 }
      );
    }

    const dateRange = getGregorianDateRange(date);

    if (!dateRange) {
      return NextResponse.json(
        { error: "تاریخ شمسی نامعتبر است." },
        { status: 400 }
      );
    }

    const dayOfWeek = getProjectDayOfWeek(date);

    const classData = await prisma.class.findUnique({
      where: { id: classId },
      select: {
        id: true,
        coachId: true,
        type: true,
        isActive: true,
        enrollments: {
          select: {
            memberId: true,
          },
        },
      },
    });

    if (!classData) {
      return NextResponse.json(
        { error: "کلاس پیدا نشد." },
        { status: 404 }
      );
    }

    if (ownCoachId && classData.coachId !== ownCoachId) {
      return NextResponse.json(
        { error: "این کلاس در دسترس این مربی نیست." },
        { status: 403 }
      );
    }

    if (!classData.isActive) {
      return NextResponse.json(
        { error: "این کلاس آرشیو شده و امکان ثبت حضور و غیاب جدید برای آن وجود ندارد." },
        { status: 409 }
      );
    }

    const enrolledMemberIds = new Set(
      classData.enrollments.map((e) => e.memberId)
    );

    const results = [];

    for (const record of records) {
      const memberId = Number(record.memberId);
      const status = String(record.status || "").trim();
      const note = String(record.note || "").trim();

      const classScheduleId = Number(record.classScheduleId || 0);
      const memberScheduleId = Number(record.memberScheduleId || 0);

      if (
        !Number.isInteger(memberId) ||
        !enrolledMemberIds.has(memberId)
      ) {
        continue;
      }

      if (!VALID_STATUSES.includes(status)) {
        continue;
      }

      let schedule = null;
      let scheduleType = null;

      // PRIVATE / SEMI_PRIVATE
      if (classData.type !== "GROUP") {
        if (!memberScheduleId) {
          results.push({
            memberId,
            skipped: true,
            reason: "SCHEDULE_REQUIRED",
          });
          continue;
        }

        schedule = await prisma.memberSchedule.findFirst({
          where: {
            id: memberScheduleId,
            classId,
            memberId,
            dayOfWeek,
          },
          select: {
            id: true,
            startTime: true,
            endTime: true,
          },
        });

        scheduleType = "MEMBER";
      }

      // GROUP
      else {
        if (!classScheduleId) {
          results.push({
            memberId,
            skipped: true,
            reason: "SCHEDULE_REQUIRED",
          });
          continue;
        }

        schedule = await prisma.classSchedule.findFirst({
          where: {
            id: classScheduleId,
            classId,
            dayOfWeek,
          },
          select: {
            id: true,
            startTime: true,
            endTime: true,
          },
        });

        scheduleType = "CLASS";
      }

      if (!schedule) {
        results.push({
          memberId,
          skipped: true,
          reason: "INVALID_SCHEDULE",
        });
        continue;
      }

      const scheduleWhere =
        scheduleType === "CLASS"
          ? { classScheduleId: schedule.id }
          : { memberScheduleId: schedule.id };

      // ---------------------------------------------------------
      // Check whether attendance was already registered
      // ---------------------------------------------------------

      const existingAttendance = await prisma.attendance.findFirst({
        where: {
          memberId,
          classId,
          date: {
            gte: dateRange.start,
            lte: dateRange.end,
          },
          ...scheduleWhere,
        },
        orderBy: {
          id: "desc",
        },
      });

      // Attendance is immutable on the main attendance page.
      if (existingAttendance) {
  // اگر قبلاً یک بار ویرایش شده باشد، دیگر اجازه ویرایش مجدد داده نمی‌شود
  if ((existingAttendance.editCount ?? 0) >= 1) {
    results.push({
      memberId,
      attendanceId: existingAttendance.id,
      action: "skipped",
      status: existingAttendance.status,
      reason: "EDIT_ALREADY_USED",
    });
    continue;
  }

  // اگر چیزی واقعاً تغییر نکرده، نیازی به ویرایش نیست
  if (existingAttendance.status === status && (existingAttendance.note || "") === note) {
    results.push({
      memberId,
      attendanceId: existingAttendance.id,
      action: "unchanged",
      status: existingAttendance.status,
    });
    continue;
  }

  try {
    const updated = await prisma.$transaction(async (tx) => {
      const reconcile = await reconcileSessionOnStatusChange({
        tx,
        memberId,
        classId,
        attendanceDate: dateRange.start,
        oldStatus: existingAttendance.status,
        newStatus: status,
      });

      if (!reconcile.ok) {
        const err = new Error(reconcile.error || reconcile.reason);
        err.reason = reconcile.reason;
        throw err;
      }

      return tx.attendance.update({
        where: { id: existingAttendance.id },
        data: {
          status,
          note: note || null,
          editCount: { increment: 1 },
          editedAt: new Date(),
          tuitionPeriodId: reconcile.tuitionPeriod
            ? reconcile.tuitionPeriod.id
            : existingAttendance.tuitionPeriodId,
        },
      });
    });

    results.push({
      memberId,
      attendanceId: updated.id,
      action: "updated",
      status: updated.status,
    });
   } catch (err) {
    console.error("Attendance edit error:", err);

    results.push({
      memberId,
      attendanceId: existingAttendance.id,
      skipped: true,
      reason: err.reason || "EDIT_FAILED",
    });
  }

  continue;
}

      // ---------------------------------------------------------
      // PRESENT / ABSENT
      // These consume one tuition session.
      // ---------------------------------------------------------

      if (SESSION_STATUSES.includes(status)) {
        const activePeriod = await prisma.tuitionPeriod.findFirst({
          where: {
            memberId,
            classId,
            isActive: true,
            startDate: {
              lte: dateRange.end,
            },
            endDate: {
              gte: dateRange.start,
            },
            // قسط معوقِ از مهلت گذشته حضور را می‌بندد
            ...noBlockingInstallmentWhere(),
          },
          orderBy: {
            startDate: "desc",
          },
        });

        if (!activePeriod) {
          results.push({
            memberId,
            skipped: true,
            reason: "NO_ACTIVE_TUITION",
          });

          continue;
        }

        if (activePeriod.usedSessions >= activePeriod.totalSessions) {
          results.push({
            memberId,
            skipped: true,
            reason: "TUITION_EXHAUSTED",
          });

          continue;
        }

        const usedDailySessions = await prisma.attendance.count({
          where: {
            memberId,
            classId,
            date: {
              gte: dateRange.start,
              lte: dateRange.end,
            },
            status: {
              in: SESSION_STATUSES,
            },
          },
        });

        const allowedSessions =
          classData.type !== "GROUP"
            ? await prisma.memberSchedule.count({
                where: {
                  memberId,
                  classId,
                  dayOfWeek,
                },
              })
            : await prisma.classSchedule.count({
                where: {
                  classId,
                  dayOfWeek,
                },
              });

        if (usedDailySessions >= allowedSessions) {
          results.push({
            memberId,
            skipped: true,
            reason: "DAILY_ATTENDANCE_COMPLETED",
          });

          continue;
        }

        const result = await prisma.$transaction(async (tx) => {
          const attendance = await tx.attendance.create({
            data: {
              memberId,
              classId,
              tuitionPeriodId: activePeriod.id,
              date: dateRange.start,
              status,
              note: note || null,
              ...(scheduleType === "CLASS"
                ? { classScheduleId: schedule.id }
                : { memberScheduleId: schedule.id }),
            },
          });

          const updatedPeriod = await tx.tuitionPeriod.update({
            where: {
              id: activePeriod.id,
            },
            data: {
              usedSessions: {
                increment: 1,
              },
              isActive:
                activePeriod.usedSessions + 1 <
                activePeriod.totalSessions,
            },
          });

          return {
            attendance,
            tuitionPeriod: updatedPeriod,
          };
        });

        results.push({
          memberId,
          attendanceId: result.attendance.id,
          action: "created",
          status,
          usedSessions: result.tuitionPeriod.usedSessions,
          remainingSessions:
            result.tuitionPeriod.totalSessions -
            result.tuitionPeriod.usedSessions,
        });

        continue;
      }

      // ---------------------------------------------------------
      // EXCUSED
      // Does NOT consume tuition.
      // ---------------------------------------------------------

      if (status === "EXCUSED") {
        const attendance = await prisma.attendance.create({
          data: {
            memberId,
            classId,
            date: dateRange.start,
            status: "EXCUSED",
            note: note || null,
            ...(scheduleType === "CLASS"
              ? { classScheduleId: schedule.id }
              : { memberScheduleId: schedule.id }),
          },
        });

        results.push({
          memberId,
          attendanceId: attendance.id,
          action: "created",
          status: "EXCUSED",
        });

        continue;
      }

      // ---------------------------------------------------------
      // CANCELLED
      // Does NOT consume tuition.
      // ---------------------------------------------------------

      if (status === "CANCELLED") {
        const attendance = await prisma.attendance.create({
          data: {
            memberId,
            classId,
            date: dateRange.start,
            status: "CANCELLED",
            note: note || null,
            ...(scheduleType === "CLASS"
              ? { classScheduleId: schedule.id }
              : { memberScheduleId: schedule.id }),
          },
        });

        results.push({
          memberId,
          attendanceId: attendance.id,
          action: "created",
          status: "CANCELLED",
        });

        continue;
      }
    }

    const hasCreated = results.some(
      (item) => item.action === "created"
    );

    const hasAlreadyRecorded = results.some(
      (item) => item.action === "unchanged"
    );

    return NextResponse.json({
      success: true,
      results,
      message: hasCreated
        ? "حضور و غیاب با موفقیت ثبت شد."
        : hasAlreadyRecorded
          ? "این جلسه قبلاً ثبت شده است."
          : "اطلاعاتی برای ثبت وجود نداشت.",
    });
  } catch (error) {
    console.error("POST /api/attendances error:", error);

    return NextResponse.json(
      { error: "خطا در ثبت حضور و غیاب." },
      { status: 500 }
    );
  }
}
