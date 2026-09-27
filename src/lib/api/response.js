import { NextResponse } from "next/server";

// ======================================================
// پاسخ‌های یکسان برای API Route ها
//
// هدف: همه‌ی route های مربوط به کلاس‌ها (و در آینده بقیه‌ی
// بخش‌ها) یک شکل واحد برای خطا و موفقیت برگردانند، و منطق
// تفسیر خطاهای Prisma (P2002, P2003, P2025, ...) فقط یک‌بار
// نوشته شود، نه در هر route جداگانه.
// ======================================================

export function apiError(message, status = 400, extra) {
  return NextResponse.json({ error: message, ...(extra || {}) }, { status });
}

export function apiSuccess(data, status = 200) {
  return NextResponse.json(data, { status });
}

// نگاشت کدهای رایج خطای Prisma به پیام و status مناسب فارسی.
// در صورت نیاز به پیام اختصاصی‌تر برای یک مورد خاص، همچنان می‌توان
// قبل از رسیدن به handleApiError آن را جداگانه بررسی و return کرد.
const PRISMA_ERROR_MESSAGES = {
  P2002: { message: "این اطلاعات تکراری است.", status: 409 },
  P2003: { message: "ارتباط با رکورد مرتبط معتبر نیست.", status: 400 },
  P2025: { message: "رکورد مرتبط پیدا نشد.", status: 404 },
};

/**
 * خطای غیرمنتظره (معمولاً از catch) را لاگ می‌کند و یک پاسخ JSON
 * مناسب برمی‌گرداند. اگر خطا یکی از خطاهای شناخته‌شده‌ی Prisma باشد
 * پیام دقیق‌تری نشان داده می‌شود؛ در غیر این صورت fallbackMessage.
 *
 * جزئیات فنی خطا (error.message) فقط در محیط development در پاسخ
 * قرار می‌گیرد تا در production اطلاعات داخلی سیستم لو نرود.
 */
export function handleApiError(error, fallbackMessage, logContext) {
  console.error(logContext || "API error:", {
    code: error?.code,
    message: error?.message,
    meta: error?.meta,
    stack: error?.stack,
  });

  const known = error?.code ? PRISMA_ERROR_MESSAGES[error.code] : null;

  if (known) {
    return apiError(known.message, known.status);
  }

  return apiError(fallbackMessage, 500, {
    details:
      process.env.NODE_ENV === "development" ? error?.message : undefined,
  });
}
