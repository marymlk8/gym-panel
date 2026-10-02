// تنظیمات سراسری باشگاه (یک رکورد با id = 1): سهم باشگاه از شهریه‌ی کلاس و از برنامه‌ها.
import { toNum } from "@/lib/tuitionShare";

export const CLUB_SETTING_ID = 1;

export function serializeClubSetting(row) {
  return {
    classShareType: row?.classShareType ?? null,
    classShareValue: toNum(row?.classShareValue),
    planShareType: row?.planShareType ?? null,
    planShareValue: toNum(row?.planShareValue),
    updatedAt: row?.updatedAt ?? null,
  };
}

/** @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} db */
export async function getClubSetting(db) {
  const row = await db.clubSetting.findUnique({ where: { id: CLUB_SETTING_ID } });
  return serializeClubSetting(row);
}
