import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
 import { auth } from "@/lib/auth/auth";

const GRADES = ["A_PLUS", "A", "B_PLUS", "B", "C_PLUS", "C", "D"];

export async function GET(request) {
  const authResult = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
  if (authResult.response) return authResult.response;
  const session = await auth();
  let ownCoachId = null;
  if (session?.user?.role === "COACH") {
    const coach = await prisma.coach.findFirst({ where: { user: { username: session.user.username } }, select: { id: true } });
    if (!coach) return NextResponse.json({ error: "حساب کاربری به پرونده مربی متصل نشده است." }, { status: 404 });
    ownCoachId = coach.id;
  }
  try {
    const { searchParams } = new URL(request.url);
    const classId = Number(searchParams.get("classId"));
    const coachId = Number(searchParams.get("coachId"));
    const where = {
      ...(Number.isInteger(classId) && classId > 0 ? { classId } : {}),
      ...(ownCoachId ? { class: { coachId: ownCoachId } } : Number.isInteger(coachId) && coachId > 0 ? { class: { coachId } } : {}),
    };
    const items = await prisma.memberEvaluation.findMany({
      where,
      orderBy: { id: "desc" }, // مدل MemberEvaluation فیلد createdAt ندارد
      take: 500,
      include: {
        member: { select: { id: true, firstname: true, lastname: true, nationalCode: true } },
        class: { select: { id: true, title: true, type: true, coachId: true } },
        tuitionPeriod: { select: { id: true, startDate: true, endDate: true, totalSessions: true, usedSessions: true } },
        attendance: { select: { id: true, date: true } },
      },
    });
    return NextResponse.json({ assessments: items });
  } catch (error) {
    console.error("GET /api/assessments error:", error);
    return NextResponse.json({ error: "خطا در دریافت ارزیابی‌ها." }, { status: 500 });
  }
}
