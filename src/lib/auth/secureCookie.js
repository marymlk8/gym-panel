// آیا کوکی‌های نشست باید با پیشوند __Secure- ساخته شوند؟
//
// قبلاً proxy.js فقط به NODE_ENV نگاه می‌کرد، ولی next-auth v4 بر اساس پروتکل
// NEXTAUTH_URL تصمیم می‌گیرد. روی سرور داخلی با HTTP ساده، این دو ناهماهنگ بودند
// و کاربر مدام به /login برمی‌گشت.
//
// ترتیب تصمیم:
//  1. AUTH_SECURE_COOKIES = "true" | "false"  (override دستی)
//  2. پروتکل NEXTAUTH_URL / AUTH_URL (https:// → secure)
//  3. در غیر این صورت: غیر secure (مثل رفتار پیش‌فرض next-auth v4)
//
// روی HTTPS حتماً NEXTAUTH_URL را https بگذارید.
export function shouldUseSecureCookies() {
  const override = String(process.env.AUTH_SECURE_COOKIES || "").trim().toLowerCase();
  if (override === "true") return true;
  if (override === "false") return false;

  const url = process.env.NEXTAUTH_URL || process.env.AUTH_URL || "";
  return url.startsWith("https://");
}
