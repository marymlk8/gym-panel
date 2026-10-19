import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { getAuthSecret } from "@/lib/auth/secret";
import { shouldUseSecureCookies } from "@/lib/auth/secureCookie";

// صفحات عمومی
const PUBLIC_PATHS = ["/login"];

// فقط ADMIN
const ADMIN_ONLY_PAGES = ["/reports", "/settings", "/discount-codes", "/finance"];

// ADMIN + RECEPTION
const STAFF_PAGES = [
  "/members",
  "/coaches",
  "/classes",
  "/attendances",
  "/payments",
  "/schedules",
  "/tuition",
  "/plan-sales",
];

// پنل اختصاصی مربی
const COACH_HOME = "/coach";

// صفحه‌های مشترکی که ویرایشگرها/فرم‌های مربی به آن‌ها لینک می‌دهند.
// امنیت واقعی این‌ها در APIهاست (مربی فقط قالب/شاگرد خودش را می‌بیند و تغییر می‌دهد).
//
// نکته‌ی امنیتی: صفحه‌های زیر داده را مستقیم از prisma می‌خوانند، پس خودشان
// (MemberShell / صفحه‌ی برنامه‌ی شاگرد / تغذیه‌ی شاگرد) برای نقش COACH مالکیت را چک می‌کنند.
const COACH_SHARED_PAGES = [
  // لیست و ساخت برنامه‌ی تمرینی + جزئیات/ویرایش/چاپ/اختصاص
  /^\/workout-plans(\/new|\/\d+(\/(edit|print|assign))?)?\/?$/,
  // برنامه‌ی تمرینیِ اختصاص‌یافته به یک شاگرد (id = شناسه‌ی MemberWorkoutPlan)
  /^\/workout-plans\/member\/\d+\/?$/,
  /^\/nutrition-plans(\/new|\/\d+(\/(edit|print|assign))?)?\/?$/,
  // برنامه‌ی غذاییِ اختصاص‌یافته به شاگرد (نمایش/ویرایش/چاپ)
  /^\/members\/\d+\/nutrition(\/(edit|print))?\/?$/,
];

/**
 * تنها APIهایی که نقش COACH اجازه دارد صدا بزند.
 * هر چیزی خارج از این لیست برای مربی 403 می‌شود (لایه‌ی اول دفاع؛
 * لایه‌ی دوم چک مالکیت داخل خود route هاست).
 */
const COACH_API_PREFIXES = [
  "/api/auth", // (matcher هم کنار می‌گذارد، برای اطمینان)
  "/api/coach", // پنل مربی + برنامه‌های تمرینی/غذایی خودش
  "/api/upload/coach",
  "/api/attendances",
  "/api/assessments",
  "/api/schedules",
  "/api/exercises",
  "/api/nutrition-foods",
  "/api/nutrition-plans",
  "/api/workout-plans",
  "/api/body-measurements",
  "/api/members/", // فقط زیرمسیرهای attendance / evaluations (پایین‌تر چک می‌شود)
  "/api/images",
];

// از زیرمسیرهای /api/members/ فقط این‌ها برای مربی باز است
// (هر کدام داخل خودش مالکیتِ مربی روی شاگرد را چک می‌کند)
const COACH_MEMBER_API =
  /^\/api\/members\/\d+\/(attendance|evaluations|energy-balance|plan-review|nutrition-target|body-measurements\/energy)(\/|$)/;

function matchesPage(pathname, list) {
  return list.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
  );
}

function coachApiAllowed(pathname) {
  if (pathname.startsWith("/api/members/")) {
    return COACH_MEMBER_API.test(pathname);
  }
  return COACH_API_PREFIXES.some(
    (p) => pathname === p || pathname.startsWith(`${p}/`)
  );
}

function redirectTo(req, pathname) {
  return NextResponse.redirect(new URL(pathname, req.url));
}

export default async function proxy(req) {
  const { pathname } = req.nextUrl;

  // 1. Login عمومی است.
  if (matchesPage(pathname, PUBLIC_PATHS)) {
    return NextResponse.next();
  }

  // 2. احراز هویت JWT.
  const token = await getToken({
    req,
    secret: getAuthSecret(),
    secureCookie: shouldUseSecureCookies(),
  });

  const role = token?.role;
  const isApiRoute = pathname.startsWith("/api/");

  // 3. APIها: لاگین‌نشده → 401 ، مربی خارج از محدوده‌اش → 403.
  if (isApiRoute) {
    if (!token) {
      return NextResponse.json(
        { error: "دسترسی غیرمجاز است." },
        { status: 401 }
      );
    }

    if (role === "COACH" && !coachApiAllowed(pathname)) {
      return NextResponse.json(
        { error: "شما دسترسی لازم برای این بخش را ندارید." },
        { status: 403 }
      );
    }

    return NextResponse.next();
  }

  // 4. صفحات محافظت‌شده: کاربر باید لاگین باشد.
  if (!token) {
    const loginUrl = new URL("/login", req.url);
    loginUrl.searchParams.set(
      "callbackUrl",
      `${pathname}${req.nextUrl.search}`
    );
    return NextResponse.redirect(loginUrl);
  }

  const isCoachPage =
    pathname === COACH_HOME || pathname.startsWith(`${COACH_HOME}/`);

  // 5. COACH فقط پنل خودش (/coach/**) را ببیند؛ هر مسیر دیگر → داشبورد مربی.
  if (role === "COACH") {
    return isCoachPage || COACH_SHARED_PAGES.some((re) => re.test(pathname))
      ? NextResponse.next()
      : redirectTo(req, COACH_HOME);
  }

  // ADMIN و RECEPTION اجازه ورود به پنل مربی ندارند.
  if (isCoachPage) {
    return redirectTo(req, "/");
  }

  // 6. صفحات فقط ADMIN.
  if (matchesPage(pathname, ADMIN_ONLY_PAGES) && role !== "ADMIN") {
    return redirectTo(req, "/");
  }

  // 7. صفحات ADMIN + RECEPTION.
  if (
    matchesPage(pathname, STAFF_PAGES) &&
    !["ADMIN", "RECEPTION"].includes(role)
  ) {
    return redirectTo(req, "/");
  }

  // 8. ادامه درخواست.
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api/auth|_next/static|_next/image|favicon.ico|.*\\.(?:png|jpg|jpeg|gif|svg|webp|ico)$).*)",
  ],
};
