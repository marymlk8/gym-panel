import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireCoach } from "@/lib/auth/coachGuard";

/**
 * GET /api/coach
 * پرونده‌ی مربیِ واردشده + کلاس‌های خودش.
 *
 * این مسیر را چندین صفحه صدا می‌زنند (حضور و غیاب، ارزیابی، برنامه‌ی کلاس‌ها،
 * ساخت/ویرایش برنامه‌ی تمرینی و غذایی، کلاس‌های من، شاگردهای من) و شکل پاسخ باید
 * همین باشد: { coach: { id, firstname, lastname, ... }, classes: [...] }.
 *
 * عمداً هیچ داده‌ی مالی (قیمت برنامه، سهم باشگاه/مربی) یا هویتی (کدملی، آدرس) برنمی‌گردد.
 * classes[i]._count.enrollments = تعداد ثبت‌نام‌های «فعال» آن کلاس.
 */
export async function GET() {
  try {
    const { coach, response } = await requireCoach();
    if (response) return response;

    const [profile, classes, activeCounts] = await Promise.all([
      prisma.coach.findUnique({
        where: { id: coach.id },
        select: {
          id: true,
          firstname: true,
          lastname: true,
          image: true,
          specialization: true,
          workoutPlanPrice: true,
          nutritionPlanPrice: true,
        },
      }),
      prisma.class.findMany({
        where: { coachId: coach.id },
        orderBy: { id: "desc" },
        select: {
          id: true,
          title: true,
          type: true,
          isActive: true,
          totalSessions: true,
          startDate: true,
        },
      }),
      prisma.enrollment.groupBy({
        by: ["classId"],
        where: { isActive: true, class: { coachId: coach.id } },
        _count: { _all: true },
      }),
    ]);

    if (!profile) {
      return NextResponse.json({ error: "پرونده مربی پیدا نشد." }, { status: 404 });
    }

    const countByClass = new Map(activeCounts.map((row) => [row.classId, row._count._all]));

    return NextResponse.json({
      coach: profile,
      classes: classes.map((c) => ({
        ...c,
        _count: { enrollments: countByClass.get(c.id) ?? 0 },
      })),
    });
  } catch (error) {
    console.error("GET /api/coach error:", error);
    return NextResponse.json({ error: "خطا در دریافت اطلاعات مربی." }, { status: 500 });
  }
}
