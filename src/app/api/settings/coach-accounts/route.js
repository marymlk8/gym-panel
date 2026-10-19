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
 * GET  /api/settings/coach-accounts   فهرست مربی‌ها + وضعیت حساب ورودشان
 * POST /api/settings/coach-accounts   { coachId, username, password } ساخت حساب برای مربی
 *
 * فقط ADMIN. هیچ‌وقت رمز یا هش آن برگردانده نمی‌شود.
 */
export async function GET() {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const coaches = await prisma.coach.findMany({
      orderBy: [{ firstname: "asc" }, { lastname: "asc" }],
      select: COACH_ACCOUNT_SELECT,
    });
    return NextResponse.json({ accounts: coaches.map(serializeCoachAccount) });
  } catch (error) {
    console.error("GET /api/settings/coach-accounts error:", error);
    return NextResponse.json({ error: "خطا در دریافت حساب مربی‌ها." }, { status: 500 });
  }
}

export async function POST(request) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));

    const coachId = Number(body.coachId);
    if (!Number.isInteger(coachId) || coachId <= 0) {
      return NextResponse.json({ error: "مربی نامعتبر است." }, { status: 400 });
    }

    const username = parseUsername(body.username);
    if (username.error) return NextResponse.json({ error: username.error }, { status: 400 });

    const password = parsePassword(body.password);
    if (password.error) return NextResponse.json({ error: password.error }, { status: 400 });

    const coach = await prisma.coach.findUnique({
      where: { id: coachId },
      select: { id: true, user: { select: { id: true } } },
    });
    if (!coach) return NextResponse.json({ error: "مربی پیدا نشد." }, { status: 404 });
    if (coach.user) {
      return NextResponse.json(
        { error: "این مربی از قبل حساب دارد. برای تغییر رمز از گزینه «تغییر رمز» استفاده کنید." },
        { status: 409 }
      );
    }

    const taken = await prisma.user.findUnique({ where: { username: username.value }, select: { id: true } });
    if (taken) {
      return NextResponse.json({ error: "این نام کاربری قبلاً استفاده شده است." }, { status: 409 });
    }

    const created = await prisma.user.create({
      data: {
        username: username.value,
        passwordHash: await hashPassword(password.value),
        role: "COACH",
        isActive: true,
        coachId,
      },
      select: { id: true },
    });

    const fresh = await prisma.coach.findUnique({ where: { id: coachId }, select: COACH_ACCOUNT_SELECT });
    return NextResponse.json({ account: serializeCoachAccount(fresh), userId: created.id }, { status: 201 });
  } catch (error) {
    if (error?.code === "P2002") {
      return NextResponse.json({ error: "این نام کاربری یا مربی قبلاً حساب دارد." }, { status: 409 });
    }
    console.error("POST /api/settings/coach-accounts error:", error);
    return NextResponse.json({ error: "خطا در ساخت حساب مربی." }, { status: 500 });
  }
}
