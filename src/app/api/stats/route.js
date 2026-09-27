import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

export async function GET() {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;
  try {
    const [memberCount, coachCount, sessionCount, paidTuitionCount] = await Promise.all([
      prisma.member.count(),
      prisma.coach.count(),
      prisma.attendance.count({ where: { status: { in: ["PRESENT", "ABSENT", "EXCUSED"] } } }),
      prisma.tuition.count({ where: { deletedAt: null } }),
    ]);
    return NextResponse.json({ memberCount, coachCount, sessionCount, paidTuitionCount, studentCount: memberCount, teacherCount: coachCount });
  } catch (error) {
    console.error("GET /api/stats error:", error);
    return NextResponse.json({ error: "خطا در دریافت آمار." }, { status: 500 });
  }
}
