import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireCoach } from "@/lib/auth/coachGuard";
import { parseRange } from "@/lib/finance";
import { getCoachStatement } from "@/lib/coachFinance";

/**
 * GET /api/coach/finance?start=&end=
 *
 * صورت‌حساب مالیِ خودِ مربی: مانده‌ی طلب، شهریه‌های کلاس و فروش برنامه (دو جدول جدا)،
 * تسویه‌هایی که باشگاه پرداخت کرده و روند ماهانه.
 *
 * coachId همیشه از نشست (دیتابیس) می‌آید و هرگز از query/body خوانده نمی‌شود،
 * پس مربی نمی‌تواند حساب مربی دیگری را ببیند.
 * سهم باشگاه، یادداشت داخلی تسویه و کاربر ثبت‌کننده برنمی‌گردد.
 */
export async function GET(request) {
  try {
    const { coach, response } = await requireCoach();
    if (response) return response;

    const { searchParams } = new URL(request.url);
    const range = parseRange(searchParams);
    if (range.error) return NextResponse.json({ error: range.error }, { status: 400 });

    const statement = await getCoachStatement(prisma, {
      coachId: coach.id,
      start: range.start,
      end: range.end,
    });

    return NextResponse.json(statement, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("GET /api/coach/finance error:", error);
    return NextResponse.json({ error: "خطا در دریافت اطلاعات مالی." }, { status: 500 });
  }
}
