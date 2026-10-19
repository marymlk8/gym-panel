import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { resolveDiscountCode } from "@/lib/discountCodes";

// POST /api/discount-codes/validate
// body: { code: string, classId: number }
// فقط پیش‌نمایش است؛ مبلغ نهایی هنگام ثبت شهریه دوباره سمت سرور حساب می‌شود.
export async function POST(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const code = typeof body.code === "string" ? body.code.trim() : "";
    const classId = Number(body.classId);

    if (!code) {
      return NextResponse.json({ error: "کد تخفیف را وارد کنید." }, { status: 400 });
    }

    if (!Number.isInteger(classId) || classId <= 0) {
      return NextResponse.json({ error: "شناسه کلاس معتبر نیست." }, { status: 400 });
    }

    const selectedClass = await prisma.class.findUnique({
      where: { id: classId },
      select: { id: true, tuitionAmount: true },
    });

    if (!selectedClass) {
      return NextResponse.json({ error: "کلاس پیدا نشد." }, { status: 404 });
    }

    const originalAmount = Number(selectedClass.tuitionAmount);

    const result = await resolveDiscountCode(prisma, {
      code,
      classId,
      amount: originalAmount,
    });

    if (!result.ok) {
      return NextResponse.json({ error: result.error, reason: result.reason }, { status: 400 });
    }

    return NextResponse.json(
      {
        code: result.discountCode.code,
        coach: result.discountCode.coach || null,
        type: result.discountCode.type,
        originalAmount,
        discountAmount: result.discountAmount,
        coachDiscountAmount: result.coachDiscountAmount,
        clubDiscountAmount: result.clubDiscountAmount,
        finalAmount: result.finalAmount,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error("POST /api/discount-codes/validate error:", error);
    return NextResponse.json({ error: "خطا در بررسی کد تخفیف." }, { status: 500 });
  }
}
