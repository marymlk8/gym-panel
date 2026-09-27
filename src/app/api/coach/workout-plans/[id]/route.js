import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import prisma from "@/lib/prisma";

async function getCoach() {
  const session = await auth();
  if (!session?.user || session.user.role !== "COACH") return null;
  return prisma.coach.findFirst({ where: { user: { username: session.user.username } } });
}

export async function GET(_request, { params }) {
  try {
    const coach = await getCoach();
    if (!coach) return NextResponse.json({ error: "دسترسی فقط برای حساب مربی است." }, { status: 403 });

    const { id: rawId } = await params;
    const id = Number(rawId);
    if (!Number.isInteger(id)) return NextResponse.json({ error: "شناسه برنامه معتبر نیست." }, { status: 400 });

    const plan = await prisma.workoutPlanTemplate.findFirst({
      where: { id, coachId: coach.id },
      include: { _count: { select: { memberPlans: true } } },
    });

    if (!plan) return NextResponse.json({ error: "برنامه پیدا نشد." }, { status: 404 });
    return NextResponse.json(plan);
  } catch (error) {
    console.error("GET /api/coach/workout-plans/[id] error:", error);
    return NextResponse.json({ error: "خطا در دریافت برنامه" }, { status: 500 });
  }
}
