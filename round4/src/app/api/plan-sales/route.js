import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { ITEM_TYPES, ITEM_TYPE_LABELS, toNum } from "@/lib/tuitionShare";

const PLAN_TYPES = [ITEM_TYPES.WORKOUT_PLAN, ITEM_TYPES.NUTRITION_PLAN];

// GET /api/plan-sales — آخرین فروش‌های مستقل برنامه (پرداخت بدون کلاس)
//
// فقط «تاریخچه» اینجاست. ثبت فروش برنامه یک مسیر دارد: POST /api/tuitions/plan-only
// (فرم مشترک PlanSaleForm در پرونده‌ی شاگرد و صفحه‌ی «فروش برنامه»).
export async function GET() {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;

  try {
    const sales = await prisma.tuition.findMany({
      where: {
        deletedAt: null,
        classId: null,
        items: { some: { type: { in: PLAN_TYPES } } },
      },
      orderBy: { paidAt: "desc" },
      take: 100,
      include: {
        member: { select: { id: true, firstname: true, lastname: true } },
        coach: { select: { id: true, firstname: true, lastname: true } },
        items: {
          select: { type: true, amount: true, coachShareAmount: true, planTitle: true },
          orderBy: { id: "asc" },
        },
      },
    });

    return NextResponse.json({
      sales: sales.map((t) => {
        const planItems = t.items.filter((i) => PLAN_TYPES.includes(i.type));
        const amount = toNum(t.amount) ?? 0;
        const coachShare = planItems.reduce((sum, i) => sum + (toNum(i.coachShareAmount) ?? 0), 0);

        return {
          id: t.id,
          paidAt: t.paidAt,
          paymentMethod: t.paymentMethod,
          note: t.note,
          // هر خرید می‌تواند هم برنامه‌ی تمرینی داشته باشد و هم غذایی
          plans: planItems.map((i) => ({
            type: i.type,
            typeLabel: ITEM_TYPE_LABELS[i.type] || "—",
            title: i.planTitle || null,
            amount: toNum(i.amount) ?? 0,
          })),
          amount,
          coachShare,
          clubShare: amount - coachShare,
          member: t.member,
          coach: t.coach,
        };
      }),
    });
  } catch (error) {
    console.error("GET /api/plan-sales error:", error);
    return NextResponse.json({ error: "خطا در دریافت فروش برنامه‌ها." }, { status: 500 });
  }
}
