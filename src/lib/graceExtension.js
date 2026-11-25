// src/lib/graceExtension.js
// قواعد «تمدید مهلت پرداخت» (نه «تمدید مهلت دوره»): منطق خالص، بدون پایگاه داده.
// هم GET (نمایش وضعیت در UI) و هم POST (اعمال) از همین‌جا می‌خوانند تا هیچ‌وقت ناهمگون نشوند.
//
// تفاوت دو مفهوم:
//  - مهلت پرداخت: شاگرد هنوز شهریه‌ی جدید را نداده؛ باشگاه فرصت پرداخت می‌دهد (دوره‌ی بدون tuitionId با graceUntil).
//  - مهلت دوره: شهریه پرداخت شده و فقط تاریخ پایانِ همان دوره جلو می‌رود (/api/tuition-periods/[id]/extend).

import { addDays } from "@/lib/tuitionPeriods";

// چند بار «بعد از اعطای اولیه» می‌شود مهلت را تمدید کرد.
//   0    → تمدید غیرفعال
//   عدد  → حداکثر همین‌قدر تمدید برای هر دوره
//   null → بدون محدودیت
// (قبلاً سقف کل اعطاها ۱ بود، یعنی خودِ اعطای اول سقف را پر می‌کرد و تمدید هرگز ممکن نبود.)
export const MAX_GRACE_EXTENSIONS_PER_PERIOD = 1;

/**
 * @param grace          دوره‌ی مهلت‌دار { isActive, graceUntil, usedSessions }
 * @param previousCount  تعداد ردیف‌های TuitionPeriodGrace این دوره (اعطای اولیه + تمدیدها)
 * @param totalSessions  جلسات تعریف‌شده‌ی کلاس
 */
export function graceExtensionState({
  grace,
  previousCount,
  now = new Date(),
  totalSessions,
  maxExtensions = MAX_GRACE_EXTENSIONS_PER_PERIOD,
}) {
  const active = Boolean(grace?.isActive) && new Date(grace.graceUntil) > now;
  const extensionsUsed = Math.max(0, Number(previousCount || 0) - 1);
  const extensionsLeft = maxExtensions === null ? null : Math.max(0, maxExtensions - extensionsUsed);

  let reason = null;
  if (maxExtensions === 0) reason = "تمدید مهلت پرداخت فعال نیست.";
  else if (extensionsLeft === 0) reason = "سقف تمدید مهلت پرداخت برای این دوره تمام شده است؛ لطفاً شهریه را ثبت کنید.";
  else if (Number(grace?.usedSessions || 0) >= Number(totalSessions || 0) && Number(totalSessions) > 0)
    reason = "همه‌ی جلسات این دوره در مهلت قبلی مصرف شده است؛ لطفاً شهریه را ثبت کنید.";

  return { active, extensionsUsed, extensionsLeft, canExtend: reason === null, reason };
}

/**
 * تاریخ جدید پایان مهلت:
 *  - مهلتِ هنوز فعال: به انتهای مهلت فعلی اضافه می‌شود (شاگرد روزهای باقی‌مانده را از دست نمی‌دهد)
 *  - مهلتِ تمام‌شده: از همین الان
 */
export function nextGraceUntil({ currentGraceUntil, active, now = new Date(), days }) {
  const base = active ? new Date(currentGraceUntil) : now;
  return addDays(base, days);
}
