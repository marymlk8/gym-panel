import { NextResponse } from "next/server";
 import { auth } from "@/lib/auth/auth";
import prisma from "@/lib/prisma";

async function ownCoach() {
  const session = await auth();
  if (!session?.user) return { response: NextResponse.json({ error: "برای ادامه وارد حساب شوید." }, { status: 401 }) };
  if (session.user.role !== "COACH") return { response: NextResponse.json({ error: "این API فقط برای مربی است." }, { status: 403 }) };
  const coach = await prisma.coach.findFirst({ where: { user: { username: session.user.username } }, select: { id: true } });
  if (!coach) return { response: NextResponse.json({ error: "حساب کاربری به پرونده مربی متصل نشده است." }, { status: 404 }) };
  return { coach };
}

export async function GET() {
  try {
    const { coach, response } = await ownCoach(); if (response) return response;
    const [profile, classes, members, attendances, evaluations] = await Promise.all([
      prisma.coach.findUnique({ where: { id: coach.id }, select: { id: true, firstname: true, lastname: true, phone: true, specialization: true, image: true } }),
      prisma.class.findMany({ where: { coachId: coach.id }, orderBy: { id: "desc" }, include: { _count: { select: { enrollments: true } }, schedules: true, memberSchedules: true } }),
      prisma.enrollment.count({ where: { class: { coachId: coach.id }, isActive: true } }),
      prisma.attendance.count({ where: { class: { coachId: coach.id } } }),
      prisma.memberEvaluation.count({ where: { class: { coachId: coach.id } } }),
    ]);
    return NextResponse.json({ coach: profile, classes, stats: { members, attendances, evaluations } });
  } catch (error) { console.error("GET /api/coach error:", error); return NextResponse.json({ error: "خطا در دریافت پنل مربی." }, { status: 500 }); }
}
