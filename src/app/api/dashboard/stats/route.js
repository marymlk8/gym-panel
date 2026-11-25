
// src/app/api/dashboard/stats/route.js

import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { countActiveMembers } from "@/lib/clubStats";

function getChangePercent(current, previous) {
  if (previous === 0) {
    if (current === 0) return 0;
    return 100;
  }

  return Math.round(((current - previous) / previous) * 100);
}

export async function GET() {
  try {
    const auth = await requireAuth(["ADMIN", "RECEPTION"]);

    if (auth.response) {
      return auth.response;
    }

    const now = new Date();

    // --------------------------------------------------
    // بازه‌های هفتگی
    // هفته جاری: ۷ روز اخیر
    // هفته قبل: ۷ روز قبل از آن
    // --------------------------------------------------

    const currentWeekStart = new Date(now);
    currentWeekStart.setDate(currentWeekStart.getDate() - 7);

    const previousWeekStart = new Date(now);
    previousWeekStart.setDate(previousWeekStart.getDate() - 14);

    // --------------------------------------------------
    // روز هفته
    //
    // پروژه:
    // شنبه = 0
    // یکشنبه = 1
    // ...
    // جمعه = 6
    //
    // JavaScript:
    // یکشنبه = 0
    // ...
    // شنبه = 6
    // --------------------------------------------------

    const jsDay = now.getDay();
    const todayDayOfWeek = jsDay === 6 ? 0 : jsDay + 1;

    // --------------------------------------------------
    // ۱. شاگردان
    // --------------------------------------------------

    const totalMemberCount = await prisma.member.count();

    // «فعال» = دوره‌ی شهریه‌ی کلاسِ معتبر؛ همان تعریف لیست شاگردان و صفحه‌ی «آمار و عملکرد»
    const activeMemberCount = await countActiveMembers(prisma, now);

    // ثبت‌نام‌های فعال ایجادشده در هفته جاری
    const currentWeekMemberEnrollments =
      await prisma.enrollment.count({
        where: {
          isActive: true,
          createdAt: {
            gte: currentWeekStart,
            lt: now,
          },
          class: {
            isActive: true,
          },
        },
      });

    // ثبت‌نام‌های فعال ایجادشده در هفته قبل
    const previousWeekMemberEnrollments =
      await prisma.enrollment.count({
        where: {
          isActive: true,
          createdAt: {
            gte: previousWeekStart,
            lt: currentWeekStart,
          },
          class: {
            isActive: true,
          },
        },
      });

    const memberChange = getChangePercent(
      currentWeekMemberEnrollments,
      previousWeekMemberEnrollments
    );

    // --------------------------------------------------
    // ۲. مربیان
    // --------------------------------------------------

    const coachCount = await prisma.coach.count();

    const currentWeekCoachCount = await prisma.coach.count({
      where: {
        // Coach مدل createdAt ندارد.
        // بنابراین فعلاً برای درصد تغییر،
        // تاریخچه‌ی ایجاد مربی قابل محاسبه نیست.
        id: {
          gt: 0,
        },
      },
    });

    // چون Coach.createdAt در schema وجود ندارد،
    // درصد تغییر واقعی مربیان قابل محاسبه نیست.
    const coachChange = 0;

    // جلوگیری از unused variable
    void currentWeekCoachCount;

    // --------------------------------------------------
    // ۳. کلاس‌های امروز
    // --------------------------------------------------

    const sessionCount = await prisma.classSchedule.count({
      where: {
        dayOfWeek: todayDayOfWeek,
        class: {
          isActive: true,
        },
      },
    });

    // همان روز هفته قبل از نظر برنامه‌ی هفتگی
    // همان ClassScheduleها هستند.
    //
    // چون ClassSchedule برنامه‌ی تکرارشونده است،
    // برای هفته قبل داده‌ی تاریخی جداگانه نداریم.
    //
    // بنابراین تغییر واقعی کلاس‌های امروز از
    // داده‌ی تاریخی موجود قابل محاسبه نیست.
    const sessionChange = 0;

    // --------------------------------------------------
    // ۴. اشتراک‌های فعال
    // --------------------------------------------------

    const paidTuitionCount =
      await prisma.tuitionPeriod.count({
        where: {
          // فقط دوره‌های کلاس؛ خرید مستقل برنامه (بدون کلاس) اشتراک حساب نمی‌شود
          classId: { not: null },
          isActive: true,
          // دوره‌ی «در مهلت پرداخت» هنوز اشتراکِ پرداخت‌شده نیست
          graceUntil: null,
          endDate: {
            gte: now,
          },
        },
      });

    // اشتراک‌هایی که در هفته جاری شروع شده‌اند
    const currentWeekTuitions =
      await prisma.tuitionPeriod.count({
        where: {
          classId: { not: null },
          graceUntil: null,
          startDate: {
            gte: currentWeekStart,
            lt: now,
          },
        },
      });

    // اشتراک‌هایی که در هفته قبل شروع شده‌اند
    const previousWeekTuitions =
      await prisma.tuitionPeriod.count({
        where: {
          classId: { not: null },
          startDate: {
            gte: previousWeekStart,
            lt: currentWeekStart,
          },
        },
      });

    const tuitionChange = getChangePercent(
      currentWeekTuitions,
      previousWeekTuitions
    );

    // --------------------------------------------------
    // پاسخ
    // --------------------------------------------------

    return NextResponse.json({
      success: true,

      // شاگردان
      totalMemberCount,
      activeMemberCount,
      memberCount: activeMemberCount,
      memberChange,

      // مربیان
      coachCount,
      coachChange,

      // کلاس‌های امروز
      sessionCount,
      sessionChange,

      // اشتراک‌ها
      paidTuitionCount,
      tuitionChange,
    });
  } catch (error) {
    console.error("Dashboard stats error:", error);

    return NextResponse.json(
      {
        success: false,
        error: "خطا در دریافت آمار داشبورد",
      },
      {
        status: 500,
      }
    );
  }
}
