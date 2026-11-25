import prisma from "@/lib/prisma";
import { auth } from "@/lib/auth";
import moment from "moment-jalaali";


/**
 * نشست استاد را با دیتابیس تطبیق می‌دهد: حساب باید هنوز فعال باشد و همان استاد بماند.
 * (توکن نشست تا انقضا معتبر می‌ماند؛ بدون این چک، استادِ غیرفعال‌شده هنوز وارد می‌ماند.)
 * خروجی: { session, teacherId } یا null
 */
export async function getActiveTeacherSession() {
  const session = await auth();
  const user = session?.user;
  if (!user || user.role !== "TEACHER" || !user.teacherId) return null;

  const userId = Number(user.id);
  const teacherId = Number(user.teacherId);
  if (!Number.isInteger(userId) || userId <= 0) return null;
  if (!Number.isInteger(teacherId) || teacherId <= 0) return null;

  const current = await prisma.user.findUnique({
    where: { id: userId },
    select: { isActive: true, role: true, teacherId: true },
  });

  if (!current?.isActive || current.role !== "TEACHER" || current.teacherId !== teacherId) {
    return null;
  }

  return { session, teacherId };
}

/**
 * محاسبه بازه زمانی بر اساس تقویم شمسی
 */
function getDateRange(range = "thisMonth") {
  const now = moment();
  let startDate = null;
  let endDate = null;

  switch (range) {
    case "thisMonth":
      startDate = moment().startOf("jMonth").toDate();
      endDate = moment().endOf("jMonth").toDate();
      break;
    case "lastMonth":
      startDate = moment().subtract(1, "jMonth").startOf("jMonth").toDate();
      endDate = moment().subtract(1, "jMonth").endOf("jMonth").toDate();
      break;
    case "last3Months":
      startDate = moment().subtract(3, "jMonth").startOf("day").toDate();
      break;
    case "all":
    default:
      startDate = null;
      endDate = null;
      break;
  }

  return { startDate, endDate };
}

export async function getTeacherContext(options = {}) {
  const range = options?.range || "thisMonth";
  const { startDate, endDate } = getDateRange(range);

  const active = await getActiveTeacherSession();
  if (!active) return null;
  const teacherId = active.teacherId;

  const teacher = await prisma.teacher.findUnique({
    where: { id: teacherId },
    include: {
      classes: {
        orderBy: { id: "desc" },
        include: {
          enrollments: { include: { student: true } },
          schedules: true,
          _count: { select: { enrollments: true } },
        },
      },
    },
  });

  if (!teacher) return null;

  const classIds = teacher.classes.map((c) => c.id);
  const studentIds = Array.from(
    new Set(teacher.classes.flatMap((c) => c.enrollments.map((e) => e.studentId)))
  );

  // شرط فیلتر تاریخ برای جداول سنگین
  const attendanceDateFilter = {};
  const evalDateFilter = {};
  const tuitionDateFilter = { teacherId, deletedAt: null };

  if (startDate) {
    attendanceDateFilter.gte = startDate;
    evalDateFilter.gte = startDate;
    tuitionDateFilter.paidAt = { gte: startDate };
  }
  if (endDate) {
    attendanceDateFilter.lte = endDate;
    evalDateFilter.lte = endDate;
    if (tuitionDateFilter.paidAt) {
      tuitionDateFilter.paidAt.lte = endDate;
    } else {
      tuitionDateFilter.paidAt = { lte: endDate };
    }
  }

  const [periods, schedules, attendances, evaluations, tuitions] = await Promise.all([
    prisma.tuitionPeriod.findMany({
      where: { classId: { in: classIds }, studentId: { in: studentIds } },
      orderBy: { startDate: "desc" },
    }),
    prisma.studentSchedule.findMany({
      where: { classId: { in: classIds } },
      include: { student: true, class: true, enrollment: true },
      orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
    }),
    prisma.attendance.findMany({
      where: {
        classId: { in: classIds },
        status: { in: ["PRESENT", "ABSENT", "EXCUSED"] },
        ...(startDate || endDate ? { date: attendanceDateFilter } : {}),
      },
      select: { id: true, studentId: true, classId: true, date: true, status: true, tuitionPeriodId: true },
      orderBy: { date: "desc" },
    }),
    prisma.studentEvaluation.findMany({
      where: {
        classId: { in: classIds },
        ...(startDate || endDate ? { createdAt: evalDateFilter } : {}),
      },
      select: {
        id: true,
        attendanceId: true,
        studentId: true,
        classId: true,
        tuitionPeriodId: true,
        grade: true,
        note: true,
        createdAt: true,
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.tuition.findMany({
      where: tuitionDateFilter,
      include: { student: true, class: true },
      orderBy: { paidAt: "desc" },
    }),
  ]);

  const latest = new Map();
  for (const p of periods) {
    const k = `${p.studentId}:${p.classId}`;
    if (!latest.has(k)) latest.set(k, p);
  }

  const evalByAttendance = new Map();
  for (const ev of evaluations) {
    if (ev.attendanceId) evalByAttendance.set(ev.attendanceId, ev);
  }

  const enrichedClasses = teacher.classes.map((cls) => ({
    ...cls,
    enrollments: cls.enrollments.map((enr) => {
      const p = latest.get(`${enr.studentId}:${cls.id}`);
      const relevant = p ? attendances.filter((a) => a.tuitionPeriodId === p.id && a.studentId === enr.studentId) : [];
      const evaluable = relevant.filter((a) => a.status === "PRESENT" || a.status === "ABSENT");
      const evals = relevant.map((a) => evalByAttendance.get(a.id)).filter(Boolean);
      const remainingSessions = p ? Math.max(Number(p.totalSessions) - Number(p.usedSessions), 0) : null;
      const lastGrade = evals[0]?.grade || null;

      return {
        ...enr,
        student: {
          ...enr.student,
          tuitionPeriod: p ? { ...p, remainingSessions } : null,
          evaluationCount: evals.length,
          evaluationTotal: evaluable.length,
          missingEvaluationCount: evaluable.filter((a) => !evalByAttendance.has(a.id)).length,
          lastGrade,
        },
      };
    }),
  }));

  return {
    session: active.session,
    teacher,
    classes: enrichedClasses,
    schedules,
    periods,
    attendances,
    evaluations,
    tuitions,
    currentRange: range,
  };
}

export async function getTeacherStudentDetail(studentId, options = {}) {
  const range = options?.range || "all";
  const { startDate, endDate } = getDateRange(range);

  const active = await getActiveTeacherSession();
  if (!active) return null;
  const teacherId = active.teacherId;
  const sid = Number(studentId);
  if (!Number.isInteger(sid)) return null;

  const enrollments = await prisma.enrollment.findMany({
    where: { studentId: sid, class: { teacherId } },
    include: {
      class: { include: { schedules: true } },
      student: true,
    },
  });

  if (enrollments.length === 0) return null;

  const student = enrollments[0].student;
  const classes = enrollments.map((e) => e.class);
  const classIds = classes.map((c) => c.id);

  const attendanceDateFilter = {};
  const evalDateFilter = {};
  const tuitionDateFilter = { studentId: sid, teacherId, deletedAt: null };

  if (startDate) {
    attendanceDateFilter.gte = startDate;
    evalDateFilter.gte = startDate;
    tuitionDateFilter.paidAt = { gte: startDate };
  }
  if (endDate) {
    attendanceDateFilter.lte = endDate;
    evalDateFilter.lte = endDate;
    if (tuitionDateFilter.paidAt) {
      tuitionDateFilter.paidAt.lte = endDate;
    } else {
      tuitionDateFilter.paidAt = { lte: endDate };
    }
  }

  const [periods, attendances, evaluations, tuitions] = await Promise.all([
    prisma.tuitionPeriod.findMany({
      where: { studentId: sid, classId: { in: classIds } },
      orderBy: { startDate: "desc" },
    }),
    prisma.attendance.findMany({
      where: {
        studentId: sid,
        classId: { in: classIds },
        status: { in: ["PRESENT", "ABSENT", "EXCUSED"] },
        ...(startDate || endDate ? { date: attendanceDateFilter } : {}),
      },
      orderBy: { date: "desc" },
    }),
    prisma.studentEvaluation.findMany({
      where: {
        studentId: sid,
        classId: { in: classIds },
        ...(startDate || endDate ? { createdAt: evalDateFilter } : {}),
      },
      orderBy: { createdAt: "desc" },
    }),
    prisma.tuition.findMany({
      where: tuitionDateFilter,
      orderBy: { paidAt: "desc" },
    }),
  ]);

  return { student, classes, periods, attendances, evaluations, tuitions, currentRange: range };
}

export function gradeLabel(g) {
  const m = {
    A_PLUS: "A+",
    A: "A",
    B_PLUS: "B+",
    B: "B",
    C_PLUS: "C+",
    C: "C",
    D: "D",
  };
  return m[g] || g || "—";
}
