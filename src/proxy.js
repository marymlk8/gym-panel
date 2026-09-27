import { NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";

// صفحات عمومی
const PUBLIC_PATHS = ["/login"];

// فقط ADMIN
const ADMIN_ONLY_PAGES = ["/reports", "/settings"];

// ADMIN + RECEPTION
const STAFF_PAGES = [
  "/members",
  "/coaches",
  "/classes",
  "/attendances",
  "/payments",
  "/schedules",
  "/tuition",
];

// فقط TEACHER
const TEACHER_PATH = "/teacher";

function matchesPage(pathname, list) {
  return list.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`)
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
  secret: process.env.NEXTAUTH_SECRET || process.env.AUTH_SECRET,
  secureCookie: process.env.NODE_ENV === "production",
});



  // 3. APIها: کاربر لاگین‌نشده باید 401 بگیرد، نه redirect.
  const isApiRoute = pathname.startsWith("/api/");

  if (isApiRoute) {
    if (!token) {
      return NextResponse.json(
        { error: "دسترسی غیرمجاز است." },
        { status: 401 }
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

  const role = token.role;

  // 5. TEACHER فقط پنل خودش را ببیند.
  const isTeacherPage =
    pathname === TEACHER_PATH || pathname.startsWith(`${TEACHER_PATH}/`);

  if (role === "TEACHER") {
    if (!isTeacherPage) {
      return redirectTo(req, TEACHER_PATH);
    }
    return NextResponse.next();
  }

  // ADMIN و RECEPTION اجازه ورود به پنل Teacher ندارند.
  if (isTeacherPage) {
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
