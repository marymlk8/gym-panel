// GET /api/classes/schedule-overlaps
//   ?classId=&dayOfWeek=&startTime=&endTime=[&excludeType=CLASS|MEMBER&excludeId=]
//
// پیش‌نمایش برنامه‌های هم‌زمان در کل باشگاه برای فرم ثبت/ویرایش Schedule.
// فقط اطلاع می‌دهد؛ هیچ‌چیزی را مسدود نمی‌کند و تصمیم با مدیر است.
// کلاس‌های آرشیوشده نمایش داده نمی‌شوند.
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import { parseId, normalizeTime, isValidTime } from "@/lib/classSchedule";

const CLASS_SELECT = {
  id: true,
  title: true,
  type: true,
  coachId: true,
  coach: { select: { id: true, firstname: true, lastname: true } },
};

export async function GET(request) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);

    const classId = parseId(searchParams.get("classId"));
    if (!classId) return apiError("شناسه کلاس نامعتبر است.", 400);

    const dayOfWeek = Number(searchParams.get("dayOfWeek"));
    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
      return apiError("روز هفته نامعتبر است.", 400);
    }

    const startTime = normalizeTime(searchParams.get("startTime"));
    const endTime = normalizeTime(searchParams.get("endTime"));
    if (!isValidTime(startTime) || !isValidTime(endTime) || startTime >= endTime) {
      return apiError("بازه زمانی نامعتبر است.", 400);
    }

    // مربی از روی کلاس خوانده می‌شود، نه از کلاینت.
    const current = await prisma.class.findUnique({
      where: { id: classId },
      select: { coachId: true },
    });
    if (!current) return apiError("کلاس پیدا نشد.", 404);

    // هنگام ویرایش، خودِ برنامه‌ی در حال ویرایش با خودش مقایسه نشود.
    const excludeType = searchParams.get("excludeType");
    const excludeId = parseId(searchParams.get("excludeId"));
    const exclude = (type) =>
      excludeType === type && excludeId ? { id: { not: excludeId } } : {};

    // همپوشانی: شروع < پایانِ دیگری  و  پایان > شروعِ دیگری (ساعت‌ها HH:mm هستند)
    const overlap = {
      dayOfWeek,
      startTime: { lt: endTime },
      endTime: { gt: startTime },
      class: { isActive: true },
    };

    const [groupRows, memberRows] = await Promise.all([
      prisma.classSchedule.findMany({
        where: { ...overlap, ...exclude("CLASS") },
        select: { id: true, classId: true, startTime: true, endTime: true, class: { select: CLASS_SELECT } },
      }),
      prisma.memberSchedule.findMany({
        where: { ...overlap, ...exclude("MEMBER") },
        select: { id: true, classId: true, startTime: true, endTime: true, class: { select: CLASS_SELECT } },
      }),
    ]);

    // نیمه‌خصوصی: چند شاگرد در یک نوبت = یک ردیف
    const seen = new Set();
    const schedules = [];
    for (const row of [...groupRows, ...memberRows]) {
      const key = `${row.classId}|${row.startTime}|${row.endTime}`;
      if (seen.has(key)) continue;
      seen.add(key);

      const coach = row.class.coach;
      schedules.push({
        key,
        classId: row.classId,
        classTitle: row.class.title,
        classType: row.class.type,
        coachId: row.class.coachId,
        coachName: coach ? `${coach.firstname} ${coach.lastname}`.trim() : "",
        startTime: row.startTime,
        endTime: row.endTime,
        sameCoach: row.class.coachId === current.coachId,
        sameClass: row.classId === classId,
      });
    }

    schedules.sort(
      (a, b) =>
        a.startTime.localeCompare(b.startTime) || a.endTime.localeCompare(b.endTime)
    );

    return apiSuccess({ schedules });
  } catch (error) {
    return handleApiError(error, "خطا در بررسی برنامه‌های هم‌زمان.", "GET schedule-overlaps error:");
  }
}
