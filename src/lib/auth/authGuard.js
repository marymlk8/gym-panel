import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import prisma from "@/lib/prisma";

/**
 * Protect API routes using the project's Auth.js session.
 *
 * نکته مهم: JWT به‌تنهایی منبع حقیقت وضعیت کاربر نیست؛ اگر ادمین یک
 * کاربر را غیرفعال کند یا نقشش را تغییر دهد، باید همان لحظه روی
 * درخواست‌های بعدی اعمال شود، نه فقط بعد از انقضای توکن. بنابراین
 * وضعیت فعلی کاربر از دیتابیس هم بررسی می‌شود.
 *
 * Usage:
 *   const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
 *   if (__auth.response) return __auth.response;
 */
export async function requireAuth(allowedRoles = []) {
  const session = await auth();

  if (!session?.user?.id) {
    return {
      session: null,
      user: null,
      response: NextResponse.json({ error: "احراز هویت الزامی است." }, { status: 401 }),
    };
  }

  const userId = Number(session.user.id);

  if (!Number.isInteger(userId) || userId <= 0) {
    return {
      session: null,
      user: null,
      response: NextResponse.json({ error: "نشست کاربری معتبر نیست." }, { status: 401 }),
    };
  }

  let currentUser;

  try {
    currentUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, role: true, isActive: true },
    });
  } catch (error) {
    console.error("AUTH_GUARD_USER_LOOKUP_ERROR:", error);
    return {
      session: null,
      user: null,
      response: NextResponse.json({ error: "خطا در بررسی دسترسی کاربر." }, { status: 500 }),
    };
  }

  if (!currentUser?.isActive) {
    return {
      session: null,
      user: null,
      response: NextResponse.json({ error: "حساب کاربری غیرفعال است." }, { status: 403 }),
    };
  }

  // نقش فعلی دیتابیس منبع حقیقت است، نه چیزی که در JWT قدیمی نشسته.
  const freshSession = {
    ...session,
    user: { ...session.user, id: String(currentUser.id), role: currentUser.role },
  };

  if (allowedRoles.length > 0 && !allowedRoles.includes(currentUser.role)) {
    return {
      session: freshSession,
      user: freshSession.user,
      response: NextResponse.json({ error: "شما دسترسی لازم برای این عملیات را ندارید." }, { status: 403 }),
    };
  }

  return {
    session: freshSession,
    user: freshSession.user,
    response: null,
  };
}
