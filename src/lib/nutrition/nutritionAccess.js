import prisma from "@/lib/prisma";

/**
 * بررسی مالکیت برنامه غذایی.
 * ADMIN به همه چیز دسترسی دارد؛ COACH فقط به برنامه‌های خودش.
 */
export async function canAccessNutritionTemplate(auth, coachId) {
  const role = auth?.user?.role || auth?.session?.user?.role;
  if (role === "ADMIN") return true;
  if (role !== "COACH") return false;

  const coach = await prisma.coach.findFirst({
    where: { user: { username: auth.user?.username || auth.session?.user?.username } },
    select: { id: true },
  });

  return Boolean(coach && coach.id === coachId);
}
