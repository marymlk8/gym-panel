import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authGuard";
import { loadReceivables } from "@/lib/receivables";

export const dynamic = "force-dynamic";

/**
 * GET /api/tuitions/receivables   (ادمین و منشی)
 * لیست بدهکاران: مهلت‌گیرندگانِ پرداخت‌نشده (در مهلت / مهلت تمام‌شده) + قسط‌های دومِ پرداخت‌نشده،
 * همراه خلاصه. همان منبعی که گزارش مالی برای «مطالبات» استفاده می‌کند (lib/receivables.js).
 * چیزی تغییر نمی‌دهد؛ فقط می‌خواند.
 */
export async function GET() {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;

  try {
    const now = new Date();
    const { items, summary } = await loadReceivables(prisma, now);
    return NextResponse.json({ items, summary, generatedAt: now.toISOString() });
  } catch (error) {
    console.error("GET /api/tuitions/receivables error:", error);
    return NextResponse.json({ error: "خطا در دریافت لیست بدهکاران" }, { status: 500 });
  }
}
