import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireCoach } from "@/lib/auth/coachGuard";
import { PLAN_TYPES, purchaseInclude, serializePurchase } from "@/lib/planPurchases";

/**
 * GET /api/coach/plan-purchases?status=AWAITING_ASSIGNMENT|ASSIGNED
 *
 * خریدهای مستقل برنامه (تمرینی/غذایی) که شاگردها از «همین مربی» خریده‌اند.
 * مدیر/منشی خرید را ثبت می‌کند؛ اختصاص برنامه به آن خرید با مربی‌ست.
 *
 * عمداً مبلغ، سهم مربی و سهم باشگاه برنگردانده می‌شود (فقط مدیر/منشی می‌بیند).
 * اختصاص برنامه از همان APIهای موجود انجام می‌شود:
 *   POST /api/workout-plans/:id/assign    { memberId, purchaseId }
 *   POST /api/nutrition-plans/:id/assign  { memberId, purchaseId }
 */
export async function GET(request) {
  try {
    const { coach, response } = await requireCoach();
    if (response) return response;

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");

    const rows = await prisma.tuitionItem.findMany({
      where: {
        type: { in: PLAN_TYPES },
        tuition: { deletedAt: null, classId: null, coachId: coach.id },
      },
      orderBy: { tuition: { paidAt: "desc" } },
      take: 200,
      include: purchaseInclude,
    });

    const all = rows.map(serializePurchase);
    const awaitingCount = all.filter((p) => p.status === "AWAITING_ASSIGNMENT").length;

    let purchases = all.map((p) => ({
      id: p.id,
      paidAt: p.paidAt,
      type: p.type,
      typeLabel: p.typeLabel,
      status: p.status,
      assignedPlan: p.assignedPlan,
      member: p.member,
    }));

    if (status === "AWAITING_ASSIGNMENT" || status === "ASSIGNED") {
      purchases = purchases.filter((p) => p.status === status);
    }

    return NextResponse.json({ purchases, awaitingCount });
  } catch (error) {
    console.error("GET /api/coach/plan-purchases error:", error);
    return NextResponse.json({ error: "خطا در دریافت خرید برنامه‌ها." }, { status: 500 });
  }
}
