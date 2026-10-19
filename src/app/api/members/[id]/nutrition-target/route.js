import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { currentPlanWhere } from "@/lib/plans/activePlan";

function intInRange(value, min, max) {
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}

// POST /api/members/[id]/nutrition-target
// ثبت هدف کالری و ماکروی روزانه روی برنامه‌ی غذایی فعال شاگرد
// فقط ADMIN و COACH؛ منشی (RECEPTION) فقط مشاهده می‌کند.
export async function POST(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "COACH"]);
  if (__auth.response) return __auth.response;

  try {
    const memberId = Number((await params).id);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json({ error: "شناسه شاگرد نامعتبر است." }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ error: "بدنه درخواست نامعتبر است." }, { status: 400 });
    }
    const targetCalories = intInRange(body.targetCalories, 800, 6000);
    const targetProtein = intInRange(body.targetProtein, 0, 500);
    const targetCarbs = intInRange(body.targetCarbs, 0, 1000);
    const targetFat = intInRange(body.targetFat, 0, 400);

    if (targetCalories == null) {
      return NextResponse.json({ error: "کالری هدف نامعتبر است (بین ۸۰۰ تا ۶۰۰۰)." }, { status: 400 });
    }

    const now = new Date();
    const plan = await prisma.memberNutritionPlan.findFirst({
      where: {
        memberId,
        ...currentPlanWhere(now),
      },
      orderBy: { createdAt: "desc" },
      select: { id: true, coachId: true },
    });
    if (!plan) {
      return NextResponse.json({ error: "برای این شاگرد برنامه غذایی فعالی وجود ندارد." }, { status: 404 });
    }

    // مربی فقط روی برنامه‌ی خودش می‌تواند هدف ثبت کند (شناسایی از روی user.id، نه username)
    if (__auth.user?.role === "COACH") {
      const row = await prisma.user.findUnique({
        where: { id: Number(__auth.user.id) },
        select: { coachId: true },
      });
      if (!row?.coachId || row.coachId !== plan.coachId) {
        return NextResponse.json({ error: "این برنامه متعلق به این مربی نیست." }, { status: 403 });
      }
    }

    const updated = await prisma.memberNutritionPlan.update({
      where: { id: plan.id },
      data: { targetCalories, targetProtein, targetCarbs, targetFat, targetSource: "calculator", targetSetAt: new Date() },
      select: { id: true, targetCalories: true, targetProtein: true, targetCarbs: true, targetFat: true },
    });

    return NextResponse.json({ plan: updated });
  } catch (error) {
    console.error("POST nutrition-target error:", error);
    return NextResponse.json({ error: "ثبت هدف کالری انجام نشد." }, { status: 500 });
  }
}
