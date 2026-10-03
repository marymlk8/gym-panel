import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import {
  PLAN_TYPES,
  createPlanPurchase,
  purchaseInclude,
  quotePlan,
  serializePurchase,
} from "@/lib/planPurchases";

const ROLES = ["ADMIN", "RECEPTION"];

function planItemWhere(extra = {}) {
  return {
    type: { in: PLAN_TYPES },
    tuition: { deletedAt: null, classId: null },
    ...extra,
  };
}

// GET /api/plan-sales?memberId=&status=AWAITING_ASSIGNMENT|ASSIGNED&limit=
// فهرست خریدهای مستقل برنامه (هر ردیف = یک برنامه‌ی خریداری‌شده).
export async function GET(request) {
  const auth = await requireAuth(ROLES);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const memberId = Number(searchParams.get("memberId"));
    const status = searchParams.get("status");
    const limit = Math.min(Math.max(Number(searchParams.get("limit")) || 100, 1), 200);

    const where = planItemWhere();
    if (Number.isInteger(memberId) && memberId > 0) where.tuition.memberId = memberId;

    const rows = await prisma.tuitionItem.findMany({
      where,
      orderBy: { tuition: { paidAt: "desc" } },
      take: limit,
      include: purchaseInclude,
    });

    let purchases = rows.map(serializePurchase);
    if (status === "AWAITING_ASSIGNMENT" || status === "ASSIGNED") {
      purchases = purchases.filter((p) => p.status === status);
    }

    return NextResponse.json({ purchases, sales: purchases });
  } catch (error) {
    console.error("GET /api/plan-sales error:", error);
    return NextResponse.json({ error: "خطا در دریافت خرید برنامه‌ها." }, { status: 500 });
  }
}

// POST /api/plan-sales — ثبت خرید مستقل یک برنامه
// body: { memberId, coachId, type: "WORKOUT_PLAN" | "NUTRITION_PLAN", paymentMethod?, note? }
// مبلغ هرگز از کلاینت پذیرفته نمی‌شود: قیمت از پروفایل مربی و سهم از قانون باشگاه می‌آید.
export async function POST(request) {
  const auth = await requireAuth(ROLES);
  if (auth.response) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));

    const memberId = Number(body.memberId);
    const coachId = Number(body.coachId);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json({ error: "شاگرد را انتخاب کنید." }, { status: 400 });
    }

    const member = await prisma.member.findUnique({ where: { id: memberId }, select: { id: true } });
    if (!member) return NextResponse.json({ error: "شاگرد پیدا نشد." }, { status: 404 });

    const quote = await quotePlan(prisma, { coachId, type: body.type });
    if (!quote.ok) {
      return NextResponse.json({ error: quote.error, code: quote.code }, { status: quote.status });
    }

    // جلوگیری از خرید تکراری (دوبار کلیک/ثبت دوباره): همان نوع برنامه از همان مربی که هنوز اختصاص نیافته.
    const pendingKey = quote.type === "WORKOUT_PLAN" ? "workoutPlan" : "nutritionPlan";
    const pending = await prisma.tuitionItem.findFirst({
      where: planItemWhere({
        type: quote.type,
        [pendingKey]: null,
        tuition: { deletedAt: null, classId: null, memberId, coachId },
      }),
      select: { id: true },
    });
    if (pending) {
      return NextResponse.json(
        {
          error: `برای این شاگرد ${quote.typeLabel} از «${quote.coach.name}» خریداری شده و هنوز اختصاص داده نشده است؛ ابتدا همان را اختصاص دهید.`,
          code: "PENDING_PURCHASE_EXISTS",
          purchaseId: pending.id,
        },
        { status: 409 }
      );
    }

    const { item } = await prisma.$transaction((tx) =>
      createPlanPurchase(tx, { memberId, quote, paymentMethod: body.paymentMethod, note: body.note })
    );

    return NextResponse.json(
      {
        success: true,
        message: quote.free ? `${quote.typeLabel} (رایگان) ثبت شد.` : `خرید ${quote.typeLabel} ثبت شد.`,
        id: item.id,
        purchaseId: item.id,
        type: quote.type,
        amount: quote.price,
        coachShare: quote.coachShare,
        clubShare: quote.clubShare,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/plan-sales error:", error);
    return NextResponse.json({ error: "خطا در ثبت خرید برنامه." }, { status: 500 });
  }
}
