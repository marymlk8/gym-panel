import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authGuard";

export async function GET() {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);

  if (__auth.response) return __auth.response;

  try {
    const now = new Date();

    // 7 روز آینده
    const sevenDaysFromNow = new Date(now);
    sevenDaysFromNow.setDate(sevenDaysFromNow.getDate() + 7);

    // -------------------------------------------------------
    // تمام ثبت‌نام‌های فعلی (هر شاگرد در هر کلاس)
    // -------------------------------------------------------
    const enrollments = await prisma.enrollment.findMany({
      select: {
        memberId: true,
        classId: true,

        member: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            phone: true,
          },
        },

        class: {
          select: {
            id: true,
            title: true,

            coach: {
              select: {
                id: true,
                firstname: true,
                lastname: true,
              },
            },
          },
        },
      },
    });

    // -------------------------------------------------------
    // تمام دوره‌های شهریه (فارغ از isActive بودن).
    //
    // توجه: قبلاً اینجا فقط دوره‌های isActive:true خوانده
    // می‌شدند. اما به‌محض تمام شدن جلسات یک دوره، isActive
    // آن روی false تنظیم می‌شود (در ثبت حضور و غیاب) و آن
    // دوره کاملاً از این کوئری حذف می‌شد؛ یعنی هشدار «سررسید
    // گذشته» هیچ‌وقت فرصت نمایش داده‌شدن پیدا نمی‌کرد. برای
    // رفع این مشکل، آخرین دوره‌ی هر «شاگرد+کلاس» را جدا از
    // isActive پیدا می‌کنیم و وضعیتش را خودمان از روی
    // تاریخ/تعداد جلسات محاسبه می‌کنیم.
    // -------------------------------------------------------
    const periods = await prisma.tuitionPeriod.findMany({
      where: {
        tuition: { deletedAt: null },
      },
      select: {
        memberId: true,
        classId: true,
        startDate: true,
        endDate: true,
        totalSessions: true,
        usedSessions: true,
      },
      orderBy: { startDate: "desc" },
    });

    // آخرین دوره‌ی هر جفت (memberId, classId) — چون periods
    // بر اساس startDate نزولی مرتب شده، اولین موردی که به هر
    // کلید می‌خوریم همان جدیدترین دوره است.
    const latestPeriodByKey = new Map();
    for (const period of periods) {
      const key = `${period.memberId}:${period.classId}`;
      if (!latestPeriodByKey.has(key)) {
        latestPeriodByKey.set(key, period);
      }
    }

    const alerts = [];

    for (const enrollment of enrollments) {
      const key = `${enrollment.memberId}:${enrollment.classId}`;
      const period = latestPeriodByKey.get(key);

      const memberName = `${enrollment.member?.firstname || ""} ${
        enrollment.member?.lastname || ""
      }`.trim();

      const classTitle = enrollment.class?.title || "بدون کلاس";

      const coachName = `${enrollment.class?.coach?.firstname || ""} ${
        enrollment.class?.coach?.lastname || ""
      }`.trim();

      const phone = enrollment.member?.phone || "";

      // ------------------------------------------------------
      // این شاگرد در این کلاس هیچ‌وقت شهریه‌ای ثبت نکرده
      // ------------------------------------------------------
      if (!period) {
        alerts.push({
          memberId: enrollment.memberId,
          memberName,
          classTitle,
          coachName,
          phone,
          status: "NO_TUITION",
          reason: "هیچ شهریه‌ای برای این کلاس ثبت نشده است",
        });
        continue;
      }

      const totalSessions = Number(period.totalSessions || 0);
      const usedSessions = Number(period.usedSessions || 0);
      const endDate = new Date(period.endDate);

      const isExpiredByDate = endDate < now;
      const isFinishedBySessions = totalSessions > 0 && usedSessions >= totalSessions;
      const isNearSessionLimit = totalSessions > 0 && usedSessions === totalSessions - 1;
      const isNearDateLimit = endDate >= now && endDate <= sevenDaysFromNow;

      // اگر نه از نظر جلسه و نه از نظر تاریخ
      // در وضعیت هشدار نیست، این دوره را رد کن.
      if (!isExpiredByDate && !isFinishedBySessions && !isNearSessionLimit && !isNearDateLimit) {
        continue;
      }

      let status;
      let reason;

      // اولویت با پایان واقعی دوره است
      if (isExpiredByDate || isFinishedBySessions) {
        status = "EXPIRED";

        if (isExpiredByDate) {
          reason = "تاریخ پایان دوره گذشته است";
        } else {
          reason = `هر ${totalSessions} جلسه دوره استفاده شده است`;
        }
      } else {
        status = "EXPIRING";

        if (isNearSessionLimit) {
          reason = `فقط ${totalSessions - usedSessions} جلسه باقی مانده است`;
        } else {
          reason = "تاریخ پایان دوره نزدیک است";
        }
      }

      alerts.push({
        memberId: enrollment.memberId,
        memberName,
        classTitle,
        coachName,
        phone,
        status,
        reason,
      });
    }

    // ترتیب نمایش: ابتدا سررسید گذشته، بعد شهریه ثبت‌نشده، بعد رو به اتمام
    const statusPriority = { EXPIRED: 0, NO_TUITION: 1, EXPIRING: 2 };
    alerts.sort((a, b) => (statusPriority[a.status] ?? 3) - (statusPriority[b.status] ?? 3));

    return NextResponse.json(
      {
        success: true,
        alerts,
      },
      {
        status: 200,
      }
    );
  } catch (error) {
    console.error("Error fetching tuition alerts:", error);

    return NextResponse.json(
      {
        success: false,
        alerts: [],
        error: "خطا در دریافت هشدارهای شهریه",
      },
      {
        status: 500,
      }
    );
  }
}
