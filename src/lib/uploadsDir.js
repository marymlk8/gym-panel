// مسیر ذخیره‌ی آپلودها: بیرون از public تا مستقیم و بدون لاگین سرو نشود.
// فقط از طریق /api/images/** (با احراز هویت) خوانده می‌شود.
//
// UPLOAD_DIR را می‌شود در .env تغییر داد (مثلاً یک دیسک جدا). پیش‌فرض: <پروژه>/storage/uploads
import path from "node:path";

export function getUploadsRoot() {
  const custom = String(process.env.UPLOAD_DIR || "").trim();
  return custom ? path.resolve(custom) : path.join(process.cwd(), "storage", "uploads");
}

// مسیر قدیمی؛ فقط برای خواندنِ فایل‌هایی که هنوز منتقل نشده‌اند.
// بعد از انتقال (mv public/uploads storage/uploads) می‌شود حذفش کرد.
export function getLegacyUploadsRoot() {
  return path.join(process.cwd(), "public", "uploads");
}
