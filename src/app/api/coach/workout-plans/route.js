import { NextResponse } from "next/server";
import { auth } from "@/lib/auth/auth";
import prisma from "@/lib/prisma";

async function getCoach() {
  const session = await auth();
  if (!session?.user || session.user.role !== "COACH") return null;
  return prisma.coach.findFirst({ where: { user: { username: session.user.username } } });
}

export async function GET() {
  try {
    const coach = await getCoach();
    if (!coach) return NextResponse.json({ error: "دسترسی فقط برای حساب مربی است." }, { status: 403 });

    const plans = await prisma.workoutPlanTemplate.findMany({
      where: { coachId: coach.id },
      orderBy: { id: "desc" },
      include: { _count: { select: { memberPlans: true } } },
    });

    return NextResponse.json(plans);
  } catch (error) {
    console.error("GET /api/coach/workout-plans error:", error);
    return NextResponse.json({ error: "خطا در دریافت برنامه‌های تمرینی" }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const coach = await getCoach();
    if (!coach) return NextResponse.json({ error: "دسترسی فقط برای حساب مربی است." }, { status: 403 });

    const body = await request.json();
    const title = String(body.title || "").trim();
    if (!title) return NextResponse.json({ error: "عنوان برنامه الزامی است." }, { status: 400 });

    const daysPerWeek = Number(body.daysPerWeek);
    if (!Number.isInteger(daysPerWeek) || daysPerWeek < 1 || daysPerWeek > 7) {
      return NextResponse.json({ error: "تعداد روزهای تمرین باید بین ۱ تا ۷ باشد." }, { status: 400 });
    }

    const plan = await prisma.workoutPlanTemplate.create({
      data: {
        coachId: coach.id,
        title,
        description: body.description ? String(body.description).trim() : null,
        goal: body.goal ? String(body.goal).trim() : null,
        daysPerWeek,
        isActive: body.isActive !== false,
      },
    });

    return NextResponse.json(plan, { status: 201 });
  } catch (error) {
    console.error("POST /api/coach/workout-plans error:", error);
    return NextResponse.json({ error: "خطا در ساخت برنامه تمرینی" }, { status: 500 });
  }
}
