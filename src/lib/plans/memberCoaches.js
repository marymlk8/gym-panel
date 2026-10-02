import prisma from "@/lib/prisma";

/**
 * شناسه‌ی مربیانِ یک شاگرد: مربیِ کلاس‌هایی که شاگرد در آن‌ها ثبت‌نام فعال دارد.
 * (یک شاگرد ممکن است یک یا چند مربی داشته باشد.)
 */
export async function getMemberCoachIds(memberId) {
  const id = Number(memberId);
  if (!Number.isInteger(id) || id <= 0) return [];

  const enrollments = await prisma.enrollment.findMany({
    where: { memberId: id, isActive: true },
    select: { class: { select: { coachId: true } } },
  });

  return [
    ...new Set(
      enrollments.map((e) => e.class?.coachId).filter(Boolean)
    ),
  ];
}
