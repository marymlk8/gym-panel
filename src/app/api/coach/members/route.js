import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireCoach } from "@/lib/auth/coachGuard";

// فقط فیلدهای لازم برای مربی؛ بدون کدملی، آدرس، بیمه، اطلاعات مالی.
const SAFE_MEMBER_SELECT = {
  id: true,
  firstname: true,
  lastname: true,
  phone: true,
  profileImage: true,
  level: true,
  fitnessGoal: true,
  physicalLimitations: true,
};

// GET /api/coach/members?classId=&q=
export async function GET(request) {
  try {
    const { coach, response } = await requireCoach();
    if (response) return response;

    const { searchParams } = new URL(request.url);
    const classId = Number(searchParams.get("classId"));
    const q = String(searchParams.get("q") || "").trim();

    const enrollments = await prisma.enrollment.findMany({
      where: {
        isActive: true,
        class: {
          coachId: coach.id,
          ...(Number.isInteger(classId) && classId > 0 ? { id: classId } : {}),
        },
        ...(q
          ? {
              member: {
                OR: [
                  { firstname: { contains: q } },
                  { lastname: { contains: q } },
                  { phone: { contains: q } },
                ],
              },
            }
          : {}),
      },
      orderBy: { id: "desc" },
      take: 300,
      select: {
        id: true,
        class: { select: { id: true, title: true, type: true } },
        member: { select: SAFE_MEMBER_SELECT },
      },
    });

    // یک شاگرد ممکن است در چند کلاس مربی باشد؛ یکی کن و کلاس‌ها را جمع کن.
    const byMember = new Map();
    for (const e of enrollments) {
      const existing = byMember.get(e.member.id);
      if (existing) existing.classes.push(e.class);
      else byMember.set(e.member.id, { ...e.member, classes: [e.class] });
    }

    return NextResponse.json({ members: [...byMember.values()] });
  } catch (error) {
    console.error("GET /api/coach/members error:", error);
    return NextResponse.json({ error: "خطا در دریافت شاگردها." }, { status: 500 });
  }
}
