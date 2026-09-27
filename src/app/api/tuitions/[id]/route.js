

import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import {
  computeExtendedEndDate,
  getRemainingSessions,
} from "@/lib/tuitionPeriods";

// ==========================================================
// POST /api/tuition-periods/[id]/extend
//
// تمدید مهلت یک دوره‌ی شهریه (بدون پرداخت، بدون ساخت دوره‌ی جدید).
//
// مثال: ماه تمام شده و شاگرد ۲ جلسه باقی دارد؛ باشگاه یک هفته مهلت
// می‌دهد تا همان دو جلسه را بگذراند.
//
// body: { days: 7 }     (عدد صحیح، ۱ تا ۳۰؛ پیش‌فرض ۷)
//
// قوانین:
//  - دوره باید «پرداخت‌شده» باشد (پرداخت حذف‌نشده)
//  - باید حداقل یک جلسه‌ی باقی‌مانده داشته باشد
//  - اگر شهریه‌ی جدیدتری برای همین شاگرد/کلاس ثبت شده باشد، دوره‌ی
//    قدیمی قابل تمدید نیست
//  - دوره‌ی منقضی‌شده: مهلت از «امروز» حساب می‌شود
//    دوره‌ی هنوز فعال: به تاریخ پایان فعلی اضافه می‌شود
// ==========================================================

const MIN_DAYS = 1;
const MAX_DAYS = 30;
const DEFAULT_DAYS = 7;

export async function POST(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { id } = await params;
    const periodId = Number(id);

    if (!Number.isInteger(periodId) || periodId <= 0) {
      return NextResponse.json(
        { error: "شناسه دوره شهریه معتبر نیست." },
        { status: 400 }
      );
    }

    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const days =
      body?.days === undefined || body?.days === null || body?.days === ""
        ? DEFAULT_DAYS
        : Number(body.days);

    if (!Number.isInteger(days) || days < MIN_DAYS || days > MAX_DAYS) {
      return NextResponse.json(
        {
          error: `تعداد روز تمدید باید عدد صحیح بین ${MIN_DAYS} تا ${MAX_DAYS} باشد.`,
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const period = await tx.tuitionPeriod.findUnique({
          where: { id: periodId },
          include: {
            tuition: { select: { id: true, deletedAt: true } },
          },
        });

        if (!period) {
          const err = new Error("NOT_FOUND");
          err.status = 404;
          err.userMessage = "دوره شهریه پیدا نشد.";
          throw err;
        }

        // فقط دوره‌ی پرداخت‌شده
        if (!period.tuitionId || !period.tuition || period.tuition.deletedAt) {
          const err = new Error("NOT_PAID");
          err.status = 409;
          err.userMessage =
            "این دوره پرداخت‌شده نیست (یا پرداخت آن حذف شده)؛ تمدید مهلت ممکن نیست.";
          throw err;
        }

        const remaining = getRemainingSessions(period);

        if (remaining <= 0) {
          const err = new Error("NO_REMAINING");
          err.status = 409;
          err.userMessage =
            "همه‌ی جلسات این دوره استفاده شده است؛ تمدید مهلت لازم نیست.";
          throw err;
        }

        // اگر شهریه‌ی جدیدتری ثبت شده، دوره‌ی قدیمی قابل تمدید نیست.
        const newerPaidPeriod = await tx.tuitionPeriod.findFirst({
          where: {
            memberId: period.memberId,
            classId: period.classId,
            id: { not: period.id },
            tuitionId: { not: null },
            tuition: { deletedAt: null },
            startDate: { gt: period.startDate },
          },
          select: { id: true },
        });

        if (newerPaidPeriod) {
          const err = new Error("NEWER_PERIOD_EXISTS");
          err.status = 409;
          err.userMessage =
            "برای این شاگرد در این کلاس شهریه‌ی جدیدتری ثبت شده است؛ این دوره‌ی قدیمی قابل تمدید نیست.";
          throw err;
        }

        const now = new Date();

        const newEndDate = computeExtendedEndDate({
          endDate: period.endDate,
          now,
          days,
        });

        // این دوره آخرین دوره‌ی پرداخت‌شده است؛ هر دوره‌ی فعال دیگر
        // قدیمی‌تر است و بسته می‌شود تا فقط یک دوره‌ی فعال بماند.
        await tx.tuitionPeriod.updateMany({
          where: {
            memberId: period.memberId,
            classId: period.classId,
            isActive: true,
            id: { not: period.id },
          },
          data: { isActive: false },
        });

        const updated = await tx.tuitionPeriod.update({
          where: { id: period.id },
          data: {
            endDate: newEndDate,
            isActive: true,
          },
        });

        return {
          period: updated,
          previousEndDate: period.endDate,
          newEndDate,
          remainingSessions: remaining,
          days,
        };
      },
      { isolationLevel: "Serializable" }
    );

    return NextResponse.json(
      {
        success: true,
        message: `مهلت دوره ${result.days} روز تمدید شد (${result.remainingSessions} جلسه باقی‌مانده).`,
        ...result,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error?.userMessage) {
      return NextResponse.json(
        { error: error.userMessage },
        { status: error.status || 400 }
      );
    }

    console.error("POST /api/tuition-periods/[id]/extend error:", error);

    if (error?.code === "P2034") {
      return NextResponse.json(
        { error: "همزمان عملیات دیگری روی این دوره انجام شده است. لطفاً دوباره تلاش کنید." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "خطا در تمدید مهلت دوره" },
      { status: 500 }
    );
  }
}
