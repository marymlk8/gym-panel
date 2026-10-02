import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireCoach } from "@/lib/auth/coachGuard";

// GET /api/coach/members/:id/periods
// دوره‌های شهریه‌ی این شاگرد فقط در کلاس‌های همین مربی.
export async function GET(_request, { params }) {
  try {
    const { coach, response } = await requireCoach();
    if (response) return response;

    const memberId = Number((await params).id);
    if (!Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json({ error: "شناسه شاگرد نامعتبر است." }, { status: 400 });
    }

    const periods = await prisma.tuitionPeriod.findMany({
      where: { memberId, class: { coachId: coach.id } },
      orderBy: { startDate: "desc" },
      select: {
        id: true,
        classId: true,
        startDate: true,
        endDate: true,
        isActive: true,
        class: { select: { id: true, title: true } },
      },
    });

    return NextResponse.json({ periods });
  } catch (error) {
    console.error("GET /api/coach/members/[id]/periods error:", error);
    return NextResponse.json({ error: "خطا در دریافت دوره‌ها." }, { status: 500 });
  }
}
