import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import {
  COACH_ACCOUNT_SELECT,
  hashPassword,
  parsePassword,
  parseUsername,
  serializeCoachAccount,
} from "@/lib/auth/coachAccounts";

/**
 * PATCH /api/settings/coach-accounts/:coachId
 * هر ترکیبی از: { password, username, isActive }
 *   password  ← تغییر/ریست رمز
 *   username  ← تغییر نام کاربری
 *   isActive  ← فعال/غیرفعال‌کردن ورود (روی درخواست‌های بعدی فوراً اعمال می‌شود)
 *
 * فقط ADMIN و فقط روی حساب‌هایی با نقش COACH.
 */
export async function PATCH(request, { params }) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const { coachId: rawId } = await params;
    const coachId = Number(rawId);
    if (!Number.isInteger(coachId) || coachId <= 0) {
      return NextResponse.json({ error: "مربی نامعتبر است." }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));

    const user = await prisma.user.findUnique({
      where: { coachId },
      select: { id: true, role: true, username: true },
    });
    if (!user || user.role !== "COACH") {
      return NextResponse.json({ error: "این مربی هنوز حساب کاربری ندارد." }, { status: 404 });
    }

    const data = {};

    if (body.password !== undefined) {
      const password = parsePassword(body.password);
      if (password.error) return NextResponse.json({ error: password.error }, { status: 400 });
      data.passwordHash = await hashPassword(password.value);
    }

    if (body.username !== undefined) {
      const username = parseUsername(body.username);
      if (username.error) return NextResponse.json({ error: username.error }, { status: 400 });
      if (username.value !== user.username) {
        const taken = await prisma.user.findUnique({ where: { username: username.value }, select: { id: true } });
        if (taken) return NextResponse.json({ error: "این نام کاربری قبلاً استفاده شده است." }, { status: 409 });
        data.username = username.value;
      }
    }

    if (body.isActive !== undefined) {
      if (typeof body.isActive !== "boolean") {
        return NextResponse.json({ error: "مقدار وضعیت نامعتبر است." }, { status: 400 });
      }
      data.isActive = body.isActive;
    }

    if (Object.keys(data).length === 0) {
      return NextResponse.json({ error: "تغییری ارسال نشده است." }, { status: 400 });
    }

    await prisma.user.update({ where: { id: user.id }, data });

    const fresh = await prisma.coach.findUnique({ where: { id: coachId }, select: COACH_ACCOUNT_SELECT });
    return NextResponse.json({ account: serializeCoachAccount(fresh) });
  } catch (error) {
    if (error?.code === "P2002") {
      return NextResponse.json({ error: "این نام کاربری قبلاً استفاده شده است." }, { status: 409 });
    }
    console.error("PATCH /api/settings/coach-accounts/[coachId] error:", error);
    return NextResponse.json({ error: "خطا در ذخیره تغییرات حساب." }, { status: 500 });
  }
}
