import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { getClubSetting } from "@/lib/clubSettings";
import { ITEM_TYPES, ITEM_TYPE_LABELS, buildPlanSale, normalizeMoney, resolveShareRule, toNum } from "@/lib/tuitionShare";

const PLAN_TYPES = [ITEM_TYPES.WORKOUT_PLAN, ITEM_TYPES.NUTRITION_PLAN];
const DEFAULT_PRICE_KEY = {
  [ITEM_TYPES.WORKOUT_PLAN]: "workoutPlanPrice",
  [ITEM_TYPES.NUTRITION_PLAN]: "nutritionPlanPrice",
};

// GET /api/plan-sales — آخرین فروش‌های مستقل برنامه (پرداخت بدون کلاس)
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
        items: { select: { type: true, amount: true, coachShareAmount: true } },
      },
    });

    return NextResponse.json({
      sales: sales.map((t) => {
        const item = t.items.find((i) => PLAN_TYPES.includes(i.type)) || t.items[0];
        const amount = toNum(t.amount) ?? 0;
        const coachShare = toNum(item?.coachShareAmount) ?? 0;
        return {
          id: t.id,
          paidAt: t.paidAt,
          paymentMethod: t.paymentMethod,
          note: t.note,
          type: item?.type || null,
          typeLabel: ITEM_TYPE_LABELS[item?.type] || "—",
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

// POST /api/plan-sales — ثبت فروش مستقل برنامه
// body: { memberId, coachId, type: "WORKOUT_PLAN" | "NUTRITION_PLAN", price?, paymentMethod?, note? }
// price خالی → قیمت پیش‌فرض برنامه‌ی همان مربی؛ price = 0 → رایگان (هدیه).
export async function POST(request) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));

    const memberId = Number(body.memberId);
    const coachId = Number(body.coachId);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json({ error: "شاگرد را انتخاب کنید." }, { status: 400 });
    }
    if (!Number.isInteger(coachId) || coachId <= 0) {
      return NextResponse.json({ error: "مربی را انتخاب کنید." }, { status: 400 });
    }
    if (!PLAN_TYPES.includes(body.type)) {
      return NextResponse.json({ error: "نوع برنامه معتبر نیست." }, { status: 400 });
    }

    const [member, coach] = await Promise.all([
      prisma.member.findUnique({ where: { id: memberId }, select: { id: true } }),
      prisma.coach.findUnique({
        where: { id: coachId },
        select: {
          id: true,
          planShareType: true,
          planShareValue: true,
          workoutPlanPrice: true,
          nutritionPlanPrice: true,
        },
      }),
    ]);
    if (!member) return NextResponse.json({ error: "شاگرد پیدا نشد." }, { status: 404 });
    if (!coach) return NextResponse.json({ error: "مربی پیدا نشد." }, { status: 404 });

    const label = ITEM_TYPE_LABELS[body.type];
    const hasPrice = body.price !== undefined && body.price !== null && body.price !== "";
    let price;
    if (hasPrice) {
      price = normalizeMoney(body.price);
      if (price === null) {
        return NextResponse.json({ error: `قیمت ${label} باید عدد صحیح و غیرمنفی (تومان) باشد.` }, { status: 400 });
      }
    } else {
      price = normalizeMoney(toNum(coach[DEFAULT_PRICE_KEY[body.type]]));
      if (!price || price <= 0) {
        return NextResponse.json(
          { error: `قیمت ${label} برای این مربی تعریف نشده است؛ قیمت را وارد کنید یا در پروفایل مربی ثبت کنید.` },
          { status: 400 }
        );
      }
    }

    const clubSetting = await getClubSetting(prisma);
    const planRule = resolveShareRule({
      coachType: coach.planShareType,
      coachValue: coach.planShareValue,
      clubType: clubSetting.planShareType,
      clubValue: clubSetting.planShareValue,
    });

    const sale = buildPlanSale({ type: body.type, price, planRule });
    const paymentMethod = ["CASH", "ONLINE", "POS"].includes(body.paymentMethod) ? body.paymentMethod : "CASH";

    const tuition = await prisma.$transaction(async (tx) => {
      const created = await tx.tuition.create({
        data: {
          memberId,
          coachId,
          classId: null,
          amount: sale.total,
          paymentMethod,
          note: typeof body.note === "string" && body.note.trim() ? body.note.trim() : null,
        },
      });
      await tx.tuitionItem.create({ data: { ...sale.item, tuitionId: created.id } });
      return created;
    });

    return NextResponse.json(
      {
        success: true,
        message: price === 0 ? `${label} به‌صورت رایگان ثبت شد.` : `فروش ${label} ثبت شد.`,
        id: tuition.id,
        amount: sale.total,
        coachShare: sale.coachShare,
        clubShare: sale.clubShare,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("POST /api/plan-sales error:", error);
    return NextResponse.json({ error: "خطا در ثبت فروش برنامه." }, { status: 500 });
  }
}
