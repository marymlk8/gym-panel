import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

const CODE_PATTERN = /^[A-Z0-9_-]{3,32}$/;

function serialize(item) {
  return { ...item, value: Number(item.value) };
}

// GET /api/discount-codes — لیست کدها (فقط ADMIN)
export async function GET() {
  const __auth = await requireAuth(["ADMIN"]);
  if (__auth.response) return __auth.response;

  try {
    const codes = await prisma.discountCode.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        coach: { select: { id: true, firstname: true, lastname: true } },
      },
    });

    return NextResponse.json({ codes: codes.map(serialize) });
  } catch (error) {
    console.error("GET /api/discount-codes error:", error);
    return NextResponse.json({ error: "خطا در دریافت کدهای تخفیف." }, { status: 500 });
  }
}

// POST /api/discount-codes — ساخت کد جدید (فقط ADMIN)
// body: { code, type: "PERCENT" | "FIXED", value, bearer, coachId?, coachSharePercent?, maxUses?, expiresAt? }
export async function POST(request) {
  const __auth = await requireAuth(["ADMIN"]);
  if (__auth.response) return __auth.response;

  try {
    const body = await request.json().catch(() => ({}));

    const code = String(body.code || "").trim().toUpperCase();
    if (!CODE_PATTERN.test(code)) {
      return NextResponse.json(
        { error: "کد باید ۳ تا ۳۲ کاراکتر و فقط شامل حروف انگلیسی، عدد، خط تیره یا زیرخط باشد." },
        { status: 400 }
      );
    }

    if (!["PERCENT", "FIXED"].includes(body.type)) {
      return NextResponse.json({ error: "نوع تخفیف معتبر نیست." }, { status: 400 });
    }

    const value = Number(body.value);
    if (!Number.isFinite(value) || value <= 0) {
      return NextResponse.json({ error: "مقدار تخفیف باید عددی بزرگ‌تر از صفر باشد." }, { status: 400 });
    }
    if (body.type === "PERCENT" && value > 100) {
      return NextResponse.json({ error: "درصد تخفیف نمی‌تواند بیشتر از ۱۰۰ باشد." }, { status: 400 });
    }
    if (body.type === "FIXED" && !Number.isInteger(value)) {
      return NextResponse.json({ error: "مبلغ تخفیف باید عدد صحیح (تومان) باشد." }, { status: 400 });
    }

    // چه کسی هزینه‌ی تخفیف را می‌پردازد؟
    const bearer = body.bearer || "CLUB";
    if (!["CLUB", "COACH", "SHARED"].includes(bearer)) {
      return NextResponse.json({ error: "مشخص کنید تخفیف بر عهده‌ی چه کسی است." }, { status: 400 });
    }

    let coachSharePercent = 0;
    if (bearer === "COACH") coachSharePercent = 100;
    if (bearer === "SHARED") {
      coachSharePercent = Number(body.coachSharePercent);
      if (!Number.isInteger(coachSharePercent) || coachSharePercent < 1 || coachSharePercent > 99) {
        return NextResponse.json(
          { error: "سهم مربی از تخفیف باید عددی صحیح بین ۱ تا ۹۹ باشد." },
          { status: 400 }
        );
      }
    }

    // کد اختصاصی مربی: coachId اختیاری است، اما اگر تخفیف (کلی یا بخشی) بر عهده‌ی مربی باشد الزامی است.
    let coachId = null;
    if (body.coachId !== undefined && body.coachId !== null && body.coachId !== "") {
      coachId = Number(body.coachId);
      if (!Number.isInteger(coachId) || coachId <= 0) {
        return NextResponse.json({ error: "مربی انتخاب‌شده معتبر نیست." }, { status: 400 });
      }
      const coach = await prisma.coach.findUnique({ where: { id: coachId }, select: { id: true } });
      if (!coach) {
        return NextResponse.json({ error: "مربی انتخاب‌شده پیدا نشد." }, { status: 404 });
      }
    }
    if (bearer !== "CLUB" && !coachId) {
      return NextResponse.json(
        { error: "وقتی تخفیف بر عهده‌ی مربی (کلی یا مشترک) است، باید مربی را مشخص کنید." },
        { status: 400 }
      );
    }

    let maxUses = null;
    if (body.maxUses !== undefined && body.maxUses !== null && body.maxUses !== "") {
      maxUses = Number(body.maxUses);
      if (!Number.isInteger(maxUses) || maxUses <= 0) {
        return NextResponse.json({ error: "سقف استفاده باید عدد صحیح بزرگ‌تر از صفر باشد." }, { status: 400 });
      }
    }

    let expiresAt = null;
    if (body.expiresAt) {
      expiresAt = new Date(body.expiresAt);
      if (Number.isNaN(expiresAt.getTime())) {
        return NextResponse.json({ error: "تاریخ انقضا معتبر نیست." }, { status: 400 });
      }
      // تا پایان همان روز معتبر باشد.
      expiresAt.setHours(23, 59, 59, 999);
    }

    const created = await prisma.discountCode.create({
      data: { code, type: body.type, value, bearer, coachSharePercent, coachId, maxUses, expiresAt },
      include: {
        coach: { select: { id: true, firstname: true, lastname: true } },
      },
    });

    return NextResponse.json({ code: serialize(created) }, { status: 201 });
  } catch (error) {
    if (error?.code === "P2002") {
      return NextResponse.json({ error: "این کد قبلاً ثبت شده است." }, { status: 409 });
    }
    console.error("POST /api/discount-codes error:", error);
    return NextResponse.json({ error: "خطا در ساخت کد تخفیف." }, { status: 500 });
  }
}
