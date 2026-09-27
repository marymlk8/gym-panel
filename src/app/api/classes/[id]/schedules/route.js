import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import {
  parseId,
  normalizeTime,
  isValidTime,
  hasTimeOverlap,
  hasCoachWideConflict,
} from "@/lib/classSchedule";
import { SEMI_PRIVATE_SLOT_CAPACITY } from "@/lib/classConstants";

const SCHEDULE_INCLUDE = {
  member: true,
  class: true,
  enrollment: {
    include: { member: true, class: true },
  },
};

// تعداد تلاش مجدد وقتی تراکنش به‌خاطر درخواست هم‌زمان دیگری با
// خطای serialization شکست می‌خورد (کد P2034 در Prisma/Postgres).
const MAX_TRANSACTION_RETRIES = 3;

async function runSerializable(fn) {
  let lastError;

  for (let attempt = 0; attempt < MAX_TRANSACTION_RETRIES; attempt += 1) {
    try {
      return await prisma.$transaction(fn, {
        isolationLevel: "Serializable",
      });
    } catch (error) {
      lastError = error;
      if (error?.code !== "P2034") throw error;
      // P2034: تراکنش دیگری هم‌زمان همین داده را تغییر داد؛ دوباره تلاش می‌کنیم.
    }
  }

  throw lastError;
}

// ======================================================
// GET
//
// GROUP        → ClassSchedule
// PRIVATE      → MemberSchedule
// SEMI_PRIVATE → MemberSchedule
// ======================================================

export async function GET(req, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { id } = await params;
    const classId = parseId(id);

    if (!classId) {
      return apiError("شناسه کلاس نامعتبر است", 400);
    }

    const classData = await prisma.class.findUnique({
      where: { id: classId },
      select: { id: true, type: true, isActive: true },
    });

    if (!classData) {
      return apiError("کلاس مورد نظر پیدا نشد", 404);
    }

    if (classData.type === "GROUP") {
      const schedules = await prisma.classSchedule.findMany({
        where: { classId },
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      });

      return apiSuccess(schedules);
    }

    // PRIVATE + SEMI_PRIVATE → برنامه متعلق به شاگرد است.
    const schedules = await prisma.memberSchedule.findMany({
      where: { classId },
      include: SCHEDULE_INCLUDE,
      orderBy: [
        { dayOfWeek: "asc" },
        { startTime: "asc" },
        { endTime: "asc" },
        { memberId: "asc" },
      ],
    });

    return apiSuccess(schedules);
  } catch (error) {
    return handleApiError(
      error,
      "خطا در دریافت برنامه‌ها",
      "GET schedules error:"
    );
  }
}

// ======================================================
// POST
//
// GROUP        → ClassSchedule
// PRIVATE      → MemberSchedule، هر Slot فقط یک شاگرد
// SEMI_PRIVATE → MemberSchedule، هر Slot حداکثر
//                SEMI_PRIVATE_SLOT_CAPACITY شاگرد
//
// بررسی تداخل/ظرفیت + ساخت رکورد داخل یک تراکنش Serializable
// انجام می‌شود تا دو درخواست هم‌زمان نتوانند هر دو از بررسی رد
// شوند و یک Slot را دوبار (یا بیش از ظرفیت) رزرو کنند.
// ======================================================

export async function POST(req, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { id } = await params;
    const classId = parseId(id);

    if (!classId) {
      return apiError("شناسه کلاس نامعتبر است", 400);
    }

    const classData = await prisma.class.findUnique({
      where: { id: classId },
      select: { id: true, type: true, isActive: true, coachId: true },
    });

    if (!classData) {
      return apiError("کلاس مورد نظر پیدا نشد", 404);
    }

    if (!classData.isActive) {
      return apiError(
        "این کلاس آرشیو شده و امکان ایجاد برنامه زمانی جدید ندارد.",
        409
      );
    }

    const body = await req.json();

    const dayOfWeek = Number(body.dayOfWeek);
    const startTime = normalizeTime(body.startTime);
    const endTime = normalizeTime(body.endTime);

    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      return apiError("روز هفته نامعتبر است", 400);
    }

    if (!startTime || !endTime) {
      return apiError("ساعت شروع و پایان الزامی است", 400);
    }

    if (!isValidTime(startTime) || !isValidTime(endTime)) {
      return apiError("فرمت ساعت باید به صورت HH:mm باشد", 400);
    }

    if (startTime >= endTime) {
      return apiError("ساعت پایان باید بعد از ساعت شروع باشد", 400);
    }

    // ==================================================
    // GROUP
    // ==================================================
    if (classData.type === "GROUP") {
      const schedule = await runSerializable(async (tx) => {
        const coachConflict = await hasCoachWideConflict(tx, {
          coachId: classData.coachId,
          dayOfWeek,
          startTime,
          endTime,
          excludeClassId: classId,
        });

        if (coachConflict) {
          throw apiErrorSignal(
            "این بازه زمانی با برنامه دیگری از همین مربی تداخل دارد",
            409
          );
        }

        const existingSchedules = await tx.classSchedule.findMany({
          where: { classId, dayOfWeek },
          select: { id: true, startTime: true, endTime: true },
        });

        if (hasTimeOverlap(startTime, endTime, existingSchedules)) {
          throw apiErrorSignal(
            "این بازه زمانی با برنامه دیگری از همین کلاس تداخل دارد",
            409
          );
        }

        return tx.classSchedule.create({
          data: { classId, dayOfWeek, startTime, endTime },
        });
      });

      return apiSuccess(schedule, 201);
    }

    // ==================================================
    // PRIVATE
    // ==================================================
    if (classData.type === "PRIVATE") {
      const memberId = parseId(body.memberId);

      if (!memberId) {
        return apiError("شاگرد را انتخاب کنید", 400);
      }

      const enrollment = await prisma.enrollment.findFirst({
        where: { classId, memberId, isActive: true },
      });

      if (!enrollment) {
        return apiError(
          "این شاگرد در حال حاضر در این کلاس ثبت‌نام فعال ندارد",
          400
        );
      }

      const schedule = await runSerializable(async (tx) => {
        const coachConflict = await hasCoachWideConflict(tx, {
          coachId: classData.coachId,
          dayOfWeek,
          startTime,
          endTime,
          excludeClassId: classId,
        });

        if (coachConflict) {
          throw apiErrorSignal(
            "این بازه زمانی با برنامه دیگری از همین مربی تداخل دارد",
            409
          );
        }

        const existingSchedules = await tx.memberSchedule.findMany({
          where: { classId, dayOfWeek },
          select: { id: true, memberId: true, startTime: true, endTime: true },
        });

        // یک بازه زمانی در Private فقط برای یک شاگرد مجاز است.
        if (hasTimeOverlap(startTime, endTime, existingSchedules)) {
          throw apiErrorSignal(
            "این بازه زمانی در این کلاس قبلاً برای شاگرد دیگری رزرو شده است",
            409
          );
        }

        const duplicate = await tx.memberSchedule.findFirst({
          where: { enrollmentId: enrollment.id, dayOfWeek, startTime, endTime },
        });

        if (duplicate) {
          throw apiErrorSignal(
            "این برنامه قبلاً برای این شاگرد ثبت شده است",
            409
          );
        }

        return tx.memberSchedule.create({
          data: {
            enrollmentId: enrollment.id,
            memberId,
            classId,
            dayOfWeek,
            startTime,
            endTime,
          },
          include: SCHEDULE_INCLUDE,
        });
      });

      return apiSuccess(schedule, 201);
    }

    // ==================================================
    // SEMI_PRIVATE
    //
    // Slot = classId + dayOfWeek + startTime + endTime
    // هر Slot: ۱ تا SEMI_PRIVATE_SLOT_CAPACITY شاگرد
    // ==================================================
    if (classData.type === "SEMI_PRIVATE") {
      const memberId = parseId(body.memberId);

      if (!memberId) {
        return apiError("شاگرد را انتخاب کنید", 400);
      }

      const enrollment = await prisma.enrollment.findFirst({
        where: { classId, memberId, isActive: true },
      });

      if (!enrollment) {
        return apiError(
          "این شاگرد در حال حاضر در این کلاس ثبت‌نام فعال ندارد",
          400
        );
      }

      const schedule = await runSerializable(async (tx) => {
        const coachConflict = await hasCoachWideConflict(tx, {
          coachId: classData.coachId,
          dayOfWeek,
          startTime,
          endTime,
          excludeClassId: classId,
        });

        if (coachConflict) {
          throw apiErrorSignal(
            "این بازه زمانی با برنامه دیگری از همین مربی تداخل دارد",
            409
          );
        }

        const sameSlot = await tx.memberSchedule.findMany({
          where: { classId, dayOfWeek, startTime, endTime },
          select: { id: true, memberId: true, enrollmentId: true },
        });

        // هر شاگرد فقط یک بار در همان Slot
        const alreadyInSlot = sameSlot.some(
          (schedule) => Number(schedule.memberId) === Number(memberId)
        );

        if (alreadyInSlot) {
          throw apiErrorSignal(
            "این شاگرد قبلاً در همین اسلات قرار گرفته است",
            409
          );
        }

        // ظرفیت Slot
        if (sameSlot.length >= SEMI_PRIVATE_SLOT_CAPACITY) {
          throw apiErrorSignal(
            `ظرفیت این اسلات نیمه‌خصوصی تکمیل است. حداکثر ${SEMI_PRIVATE_SLOT_CAPACITY} شاگرد می‌توانند در این زمان قرار بگیرند.`,
            409
          );
        }

        // شاگرد نباید همزمان در Slot دیگری از همین کلاس باشد.
        const memberSchedules = await tx.memberSchedule.findMany({
          where: { classId, memberId, dayOfWeek },
          select: { id: true, startTime: true, endTime: true },
        });

        if (hasTimeOverlap(startTime, endTime, memberSchedules)) {
          throw apiErrorSignal(
            "این شاگرد در این روز در یک بازه زمانی متداخل دیگر قرار دارد",
            409
          );
        }

        return tx.memberSchedule.create({
          data: {
            enrollmentId: enrollment.id,
            memberId,
            classId,
            dayOfWeek,
            startTime,
            endTime,
          },
          include: SCHEDULE_INCLUDE,
        });
      });

      return apiSuccess(schedule, 201);
    }

    return apiError("نوع کلاس نامعتبر است", 400);
  } catch (error) {
    if (error?.__isApiErrorSignal) {
      return apiError(error.message, error.status);
    }

    return handleApiError(error, "خطا در ثبت برنامه", "POST schedules error:");
  }
}

// یک خطای معمولی JS که پیام/status مناسب API را همراه خودش نگه
// می‌دارد، تا بتوان از داخل یک تراکنش prisma.$transaction (که فقط
// throw را بیرون می‌دهد، نه return زودهنگام) به پاسخ HTTP درست
// رسید.
function apiErrorSignal(message, status) {
  const error = new Error(message);
  error.__isApiErrorSignal = true;
  error.status = status;
  return error;
}
