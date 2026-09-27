// ======================================================
// اعتبارسنجی فیلدهای کلاس + منطق «آیا کلاس دوره شهریه فعال دارد»
//
// این توابع بین app/api/classes/route.js (ساخت کلاس) و
// app/api/classes/[id]/route.js (ویرایش/فعال‌سازی کلاس) مشترک‌اند
// تا قوانین اعتبارسنجی در دو جا به‌صورت جدا و ناهماهنگ نوشته نشوند.
// ======================================================

export function normalizeDigits(value) {
  return String(value ?? "")
    .trim()
    .replace(/[۰-۹]/g, (digit) => "۰۱۲۳۴۵۶۷۸۹".indexOf(digit))
    .replace(/[٠-٩]/g, (digit) => "٠١٢٣٤٥٦٧٨٩".indexOf(digit));
}

export function parsePositiveInt(value) {
  const normalized = normalizeDigits(value);
  const number = Number(normalized);

  if (!Number.isInteger(number) || number <= 0) {
    return null;
  }

  return number;
}

export function normalizeClassType(type) {
  const value = String(type ?? "").trim().toUpperCase();

  if (value === "PRIVATE" || value === "SEMI_PRIVATE" || value === "GROUP") {
    return value;
  }

  return null;
}

export function normalizeTitle(title) {
  return String(title ?? "").trim();
}

export function parseTuitionAmount(value) {
  const number = Number(normalizeDigits(value));

  if (!Number.isFinite(number) || number <= 0) {
    return null;
  }

  return number;
}

/**
 * از بین شناسه‌های کلاسِ داده‌شده، آن‌هایی که همین الان یک
 * TuitionPeriod فعال و استفاده‌نشده دارند را برمی‌گرداند.
 * (یعنی کلاس‌هایی که نباید غیرفعال شوند.)
 */
export async function getActiveTuitionClassIds(prisma, classIds) {
  if (!classIds.length) return new Set();

  const now = new Date();

  const activeTuitionPeriods = await prisma.tuitionPeriod.findMany({
    where: {
      classId: { in: classIds },
      isActive: true,
      startDate: { lte: now },
      endDate: { gte: now },
    },
    select: {
      classId: true,
      usedSessions: true,
      totalSessions: true,
    },
  });

  return new Set(
    activeTuitionPeriods
      .filter(
        (period) =>
          period.classId != null &&
          Number(period.usedSessions || 0) < Number(period.totalSessions || 0)
      )
      .map((period) => period.classId)
  );
}

export function enrichClassesWithTuitionFlags(classes, activeTuitionClassIds) {
  return classes.map((item) => ({
    ...item,
    hasActiveTuition: activeTuitionClassIds.has(item.id),
    canDeactivate: !activeTuitionClassIds.has(item.id),
  }));
}
