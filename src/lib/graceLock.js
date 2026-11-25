// src/lib/graceLock.js
// قفل دوطرفه‌ی «تمدید مهلت دوره» و «مهلت پرداخت» (دو چیز جدا که نباید با هم روی یک شاگرد/کلاس استفاده شوند):
//
//   تمدید مهلت دوره  → شهریه پرداخت شده؛ تاریخ پایانِ همان دوره‌ی پرداخت‌شده جلو می‌رود
//   مهلت پرداخت      → شهریه‌ی جدید هنوز پرداخت نشده؛ دوره‌ی بدون tuitionId با graceUntil
//
// هر دو عملیات قانون «حداکثر یک دوره‌ی فعال» را با غیرفعال‌کردن بقیه اجرا می‌کنند؛
// اگر هر دو روی یک کلاس استفاده شوند، دومی اولی را بی‌صدا می‌بندد و حضورها به دوره‌ی اشتباه می‌روند.
//
// قاعده: تا وقتی «مهلت پرداخت»ِ پرداخت‌نشده‌ای که بعد از دوره‌ی پرداخت‌شده ساخته شده وجود دارد،
// آن دوره‌ی پرداخت‌شده قابل تمدید نیست. (سمت مقابل، یعنی اعطای مهلت وقتی دوره‌ی پرداخت‌شده‌ی زنده هست،
// از قبل در /api/tuition-grace با «paidLive» بسته است.)
//
// این فایل نسخه‌ی خالص (برای UI) همان شرطی است که API تمدید دوره با پرسش پایگاه داده اجرا می‌کند.

export const GRACE_BLOCKS_PERIOD_EXTENSION_MESSAGE =
  "برای این شاگرد در این کلاس «مهلت پرداخت» (شهریه‌ی پرداخت‌نشده) ثبت شده است؛ تا تسویه یا پایان آن، مهلت دوره‌ی قبلی قابل تمدید نیست. اگر زمان بیشتری لازم است، «تمدید مهلت پرداخت» را بزنید.";

/**
 * @param periods  همه‌ی دوره‌های همین شاگرد (پرداخت‌شده + مهلت‌دار)
 * @param period   دوره‌ی پرداخت‌شده‌ای که می‌خواهیم تمدید کنیم
 * @returns دوره‌ی مهلت‌دارِ جانشین، یا null
 */
export function findSupersedingGrace(periods, period) {
  if (!Array.isArray(periods) || !period) return null;
  const startedAt = new Date(period.startDate || 0).getTime();

  return (
    periods.find(
      (p) =>
        p &&
        p.id !== period.id &&
        Number(p.classId) === Number(period.classId) &&
        (p.tuitionId === null || p.tuitionId === undefined) &&
        p.graceUntil !== null &&
        p.graceUntil !== undefined &&
        new Date(p.startDate || 0).getTime() > startedAt
    ) || null
  );
}
