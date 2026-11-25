import prisma from "@/lib/prisma";
import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth/authGuard";
import { expireOverdueGraces } from "@/lib/tuitionPeriods";
import { INSTALLMENT_GRACE_DAYS, getInstallmentState } from "@/lib/installments";

export async function GET() {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);

  if (__auth.response) return __auth.response;

  try {
    const now = new Date();

    // مهلت‌های سررسیدشده‌ی پرداخت‌نشده غیرفعال شوند (کرون نداریم).
    try {
      await expireOverdueGraces(prisma, now);
    } catch (error) {
      console.error("expireOverdueGraces error:", error);
    }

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
        // پرداخت‌شده‌ی حذف‌نشده، یا دوره‌ی «در مهلت پرداخت»
        OR: [
          { tuition: { deletedAt: null } },
          { tuitionId: null, graceUntil: { not: null } },
        ],
      },
      select: {
        memberId: true,
        classId: true,
        tuitionId: true,
        graceUntil: true,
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

      // ------------------------------------------------------
      // دوره‌ی «مهلت پرداخت» (هنوز پرداخت نشده)
      // ------------------------------------------------------
      if (!period.tuitionId && period.graceUntil) {
        const graceUntil = new Date(period.graceUntil);
        const graceDate = graceUntil.toLocaleDateString("fa-IR");
        const expired = graceUntil <= now;

        alerts.push({
          memberId: enrollment.memberId,
          classId: enrollment.classId,
          memberName,
          classTitle,
          coachName,
          phone,
          status: expired ? "GRACE_EXPIRED" : "GRACE",
          graceUntil: graceUntil.toISOString(),
          reason: expired
            ? `مهلت پرداخت در ${graceDate} تمام شد و شهریه پرداخت نشده است`
            : `در مهلت پرداخت تا ${graceDate}`,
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

    // -------------------------------------------------------
    // شهریه قسطی: قسط دومِ پرداخت‌نشده
    //  OVERDUE  سررسید گذشته و هنوز در مهلت
    //  BLOCKED  سررسید + مهلت گذشته؛ حضور و غیاب بسته است
    //  PENDING  تا ۷ روز دیگر سررسید می‌شود (هشدار زودهنگام)
    // -------------------------------------------------------
    const plans = await prisma.tuitionInstallmentPlan.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        memberId: true,
        classId: true,
        secondAmount: true,
        dueDate: true,
        status: true,
        member: { select: { firstname: true, lastname: true, phone: true } },
        class: {
          select: {
            title: true,
            coach: { select: { firstname: true, lastname: true } },
          },
        },
      },
    });

    for (const p of plans) {
      const state = getInstallmentState(p, now);
      const due = new Date(p.dueDate);
      const dueText = due.toLocaleDateString("fa-IR");
      const amountText = Number(p.secondAmount).toLocaleString("fa-IR");

      if (state === "PENDING" && due > sevenDaysFromNow) continue;

      const status =
        state === "BLOCKED" ? "INSTALLMENT_BLOCKED" : state === "OVERDUE" ? "INSTALLMENT_OVERDUE" : "INSTALLMENT_SOON";

      const reason =
        state === "BLOCKED"
          ? `قسط دوم (${amountText} تومان) از ${dueText} پرداخت نشده و حضور و غیاب بسته است`
          : state === "OVERDUE"
            ? `قسط دوم (${amountText} تومان) در ${dueText} سررسید شد؛ ${INSTALLMENT_GRACE_DAYS} روز مهلت دارد`
            : `قسط دوم (${amountText} تومان) سررسید ${dueText}`;

      alerts.push({
        id: `installment-${p.id}`,
        memberId: p.memberId,
        classId: p.classId,
        memberName: `${p.member?.firstname || ""} ${p.member?.lastname || ""}`.trim(),
        classTitle: p.class?.title || "بدون کلاس",
        coachName: `${p.class?.coach?.firstname || ""} ${p.class?.coach?.lastname || ""}`.trim(),
        phone: p.member?.phone || "",
        status,
        installmentPlanId: p.id,
        dueDate: due.toISOString(),
        reason,
      });
    }

    // ترتیب نمایش: ابتدا سررسید گذشته، بعد شهریه ثبت‌نشده، بعد رو به اتمام
    const statusPriority = {
      EXPIRED: 0,
      GRACE_EXPIRED: 0,
      INSTALLMENT_BLOCKED: 0,
      INSTALLMENT_OVERDUE: 0,
      NO_TUITION: 1,
      GRACE: 1,
      EXPIRING: 2,
      INSTALLMENT_SOON: 2,
    };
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
