// src/app/api/coach-payouts/balances/route.js
// مانده‌ی حساب مربیان (فقط ADMIN)
// GET /api/coach-payouts/balances?coachId=&start=&end=
//  earned/paid/balance تجمعی (از ابتدا) هستند؛ earnedInPeriod/paidInPeriod فقط بازه‌ی start..end.
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import { getCoachBalances, parseRange, positiveIntOrNull, sumBalances } from "@/lib/finance";

export async function GET(request) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);

    const range = parseRange(searchParams);
    if (range.error) return apiError(range.error, 400);

    const coachIdParam = searchParams.get("coachId");
    const coachId = coachIdParam ? positiveIntOrNull(coachIdParam) : null;
    if (coachIdParam && !coachId) return apiError("شناسه مربی نامعتبر است.", 400);

    const balances = await getCoachBalances(prisma, {
      coachId,
      start: range.start,
      end: range.end,
    });

    return apiSuccess({ balances, totals: sumBalances(balances) });
  } catch (error) {
    return handleApiError(error, "خطا در دریافت مانده‌ی مربیان.", "GET /api/coach-payouts/balances error:");
  }
}
