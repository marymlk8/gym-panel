// GET /api/classes/schedule-overview
//
// همه‌ی نوبت‌های کلاس‌های «فعال» باشگاه، برای ساخت خلاصه‌ی وضعیت برنامه.
// تجمیع (آمار روز/بازه) سمت کلاینت با lib/scheduleOverview.js انجام می‌شود.
// فقط شناسه‌ی شاگردان برمی‌گردد (برای شمارش یکتا)؛ نام و تلفن نمی‌آید.
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { apiSuccess, handleApiError } from "@/lib/api/response";

const CLASS_SELECT = {
  id: true,
  title: true,
  type: true,
  coachId: true,
  coach: { select: { firstname: true, lastname: true } },
};

function classFields(cls) {
  return {
    classId: cls.id,
    classTitle: cls.title,
    classType: cls.type,
    coachId: cls.coachId,
    coachName: cls.coach ? `${cls.coach.firstname} ${cls.coach.lastname}`.trim() : "",
  };
}

export async function GET() {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;

  try {
    const [groupSchedules, groupEnrollments, memberSchedules] = await Promise.all([
      prisma.classSchedule.findMany({
        where: { class: { isActive: true } },
        select: { id: true, dayOfWeek: true, startTime: true, endTime: true, class: { select: CLASS_SELECT } },
      }),
      // کلاس گروهی: همه‌ی ثبت‌نام‌های فعالِ کلاس در هر نوبتش حاضرند.
      prisma.enrollment.findMany({
        where: { isActive: true, class: { isActive: true, type: "GROUP" } },
        select: { classId: true, memberId: true },
      }),
      // خصوصی/نیمه‌خصوصی: هر شاگرد نوبت خودش را دارد.
      prisma.memberSchedule.findMany({
        where: { class: { isActive: true }, enrollment: { isActive: true } },
        select: { memberId: true, dayOfWeek: true, startTime: true, endTime: true, class: { select: CLASS_SELECT } },
      }),
    ]);

    const groupMembers = new Map(); // classId -> memberId[]
    for (const e of groupEnrollments) {
      const list = groupMembers.get(e.classId) || [];
      list.push(e.memberId);
      groupMembers.set(e.classId, list);
    }

    const slots = groupSchedules.map((row) => ({
      key: `G${row.id}`,
      ...classFields(row.class),
      dayOfWeek: row.dayOfWeek,
      startTime: row.startTime,
      endTime: row.endTime,
      memberIds: groupMembers.get(row.class.id) || [],
    }));

    // چند شاگردِ نیمه‌خصوصی در یک نوبت = یک نوبت
    const memberSlots = new Map();
    for (const row of memberSchedules) {
      const key = `M${row.class.id}|${row.dayOfWeek}|${row.startTime}|${row.endTime}`;
      let slot = memberSlots.get(key);
      if (!slot) {
        slot = {
          key,
          ...classFields(row.class),
          dayOfWeek: row.dayOfWeek,
          startTime: row.startTime,
          endTime: row.endTime,
          memberIds: [],
        };
        memberSlots.set(key, slot);
      }
      slot.memberIds.push(row.memberId);
    }

    return apiSuccess({ slots: [...slots, ...memberSlots.values()] });
  } catch (error) {
    return handleApiError(error, "خطا در دریافت وضعیت برنامه باشگاه.", "GET schedule-overview error:");
  }
}
