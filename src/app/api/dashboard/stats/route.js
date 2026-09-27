import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";

export async function GET() {
  try {
    const [
      memberCount,
      coachCount,
      sessionCount,
      paidTuitionCount,
    ] = await Promise.all([
      prisma.member.count(),

      prisma.coach.count(),

      prisma.attendance.count(),

      prisma.tuition.count({
        where: {
          deletedAt: null,
        },
      }),
    ]);

    return NextResponse.json({
      memberCount,
      coachCount,
      sessionCount,
      paidTuitionCount,
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);

    return NextResponse.json(
      {
        error: "خطا در دریافت آمار داشبورد",
      },
      {
        status: 500,
      }
    );
  }
}
