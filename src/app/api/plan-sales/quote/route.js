import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { quotePlan } from "@/lib/planPurchases";

// GET /api/plan-sales/quote?coachId=3&type=WORKOUT_PLAN
// پیش‌فاکتور قبل از ثبت: قیمت ثابتِ مربی + سهم مربی/باشگاه (درصد و مبلغ). چیزی ثبت نمی‌شود.
export async function GET(request) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const quote = await quotePlan(prisma, {
      coachId: Number(searchParams.get("coachId")),
      type: searchParams.get("type"),
    });

    if (!quote.ok) {
      return NextResponse.json({ error: quote.error, code: quote.code }, { status: quote.status });
    }

    const { item, ...publicQuote } = quote;
    return NextResponse.json(publicQuote);
  } catch (error) {
    console.error("GET /api/plan-sales/quote error:", error);
    return NextResponse.json({ error: "خطا در محاسبه‌ی قیمت و سهم." }, { status: 500 });
  }
}
