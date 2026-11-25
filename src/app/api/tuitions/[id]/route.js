import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

// ==========================================================
// /api/tuitions/[id]
//
//  PUT    ویرایش روش پرداخت و توضیح (مبلغ و تخفیف قابل ویرایش نیست)
//  DELETE حذف نرم (soft delete): پرداخت به تاریخچه می‌رود و در گزارش‌ها نمی‌آید
//
// ردپای مالی: هر ویرایش/حذف در TuitionAuditLog ثبت می‌شود (چه کسی، کی، مقدار قبلی و جدید)
// و Tuition.deletedById حذف‌کننده را نگه می‌دارد. مشاهده: GET /api/tuitions/[id]/audit (فقط ADMIN).
//
// شهریه قسطی:
//  • حذف «قسط دوم» مجاز است؛ طرح دوباره ACTIVE (قسط پرداخت‌نشده) می‌شود.
//  • حذف «قسط اول» تا وقتی قسط دومِ حذف‌نشده دارد ممکن نیست؛ بعد از حذفش طرح لغو می‌شود.
//
// قانون مشترک: اگر حتی یک جلسه از دوره‌ی این پرداخت استفاده شده باشد،
// نه ویرایش مجاز است و نه حذف (هم‌راستا با دکمه‌های صفحه‌ی پرداخت‌ها).
// ==========================================================

const PAYMENT_METHODS = ["CASH", "POS", "ONLINE"];

function fail(status, userMessage) {
  const err = new Error(userMessage);
  err.status = status;
  err.userMessage = userMessage;
  return err;
}

function toUserId(value) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 ? n : null;
}

async function parseId(params) {
  const { id } = await params;
  const tuitionId = Number(id);
  if (!Number.isInteger(tuitionId) || tuitionId <= 0) {
    throw fail(400, "شناسه پرداخت معتبر نیست.");
  }
  return tuitionId;
}

// پرداخت را می‌خواند و قوانین «قابل تغییر بودن» را چک می‌کند.
async function loadEditableTuition(tx, tuitionId, actionLabel) {
  const tuition = await tx.tuition.findUnique({
    where: { id: tuitionId },
    include: {
      tuitionPeriods: { select: { id: true, usedSessions: true } },
    },
  });

  if (!tuition) throw fail(404, "پرداخت پیدا نشد.");

  if (tuition.deletedAt) {
    throw fail(409, "این پرداخت قبلاً حذف شده است.");
  }

  const used = tuition.tuitionPeriods.some((p) => Number(p.usedSessions || 0) > 0);
  if (used) {
    throw fail(
      409,
      `از جلسات این شهریه استفاده شده است و ${actionLabel} آن ممکن نیست.`
    );
  }

  // حضور و غیابی که به این دوره‌ها وصل است هم یعنی «استفاده شده».
  const periodIds = tuition.tuitionPeriods.map((p) => p.id);
  if (periodIds.length > 0) {
    const attendanceCount = await tx.attendance.count({
      where: { tuitionPeriodId: { in: periodIds } },
    });
    if (attendanceCount > 0) {
      throw fail(
        409,
        `برای این شهریه حضور و غیاب ثبت شده است و ${actionLabel} آن ممکن نیست.`
      );
    }
  }

  return tuition;
}

function handleError(error, label) {
  if (error?.userMessage) {
    return NextResponse.json({ error: error.userMessage }, { status: error.status || 400 });
  }

  console.error(`${label} error:`, error);
  return NextResponse.json({ error: "خطای غیرمنتظره در سرور رخ داد." }, { status: 500 });
}

// ------------------------------------------------------------
// PUT /api/tuitions/[id]   body: { paymentMethod, note }
// ------------------------------------------------------------
export async function PUT(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const tuitionId = await parseId(params);
    const body = await request.json().catch(() => ({}));

    if (!PAYMENT_METHODS.includes(body.paymentMethod)) {
      throw fail(400, "روش پرداخت معتبر نیست.");
    }

    const note = typeof body.note === "string" && body.note.trim() ? body.note.trim() : null;

    const updated = await prisma.$transaction(async (tx) => {
      const before = await loadEditableTuition(tx, tuitionId, "ویرایش");

      const changed = before.paymentMethod !== body.paymentMethod || (before.note ?? null) !== note;

      const row = await tx.tuition.update({
        where: { id: tuitionId },
        data: {
          paymentMethod: body.paymentMethod,
          note,
          editedAt: new Date(),
        },
      });

      // فقط وقتی چیزی واقعاً عوض شده لاگ می‌شود.
      if (changed) {
        await tx.tuitionAuditLog.create({
          data: {
            tuitionId,
            action: "EDIT",
            userId: toUserId(__auth.user?.id),
            fromPaymentMethod: before.paymentMethod,
            toPaymentMethod: body.paymentMethod,
            fromNote: before.note ?? null,
            toNote: note,
            amount: before.amount,
          },
        });
      }

      return row;
    });

    return NextResponse.json({ success: true, tuition: updated }, { status: 200 });
  } catch (error) {
    return handleError(error, "PUT /api/tuitions/[id]");
  }
}

// ------------------------------------------------------------
// DELETE /api/tuitions/[id]
// ------------------------------------------------------------
export async function DELETE(_request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const tuitionId = await parseId(params);

    await prisma.$transaction(async (tx) => {
      const tuition = await loadEditableTuition(tx, tuitionId, "حذف");

      // ۱) حذف نرم: در لیست اصلی و گزارش‌ها نمی‌آید، در تاریخچه «حذف‌شده» دیده می‌شود.
      // شهریه قسطی: قانون‌های حذف
      if (tuition.installmentPlanId && tuition.installmentNo === 1) {
        const paidSecond = await tx.tuition.count({
          where: { installmentPlanId: tuition.installmentPlanId, installmentNo: 2, deletedAt: null },
        });
        if (paidSecond > 0) {
          throw fail(409, "برای این شهریه قسط دوم ثبت شده است؛ ابتدا قسط دوم را حذف کنید.");
        }
      }

      await tx.tuition.update({
        where: { id: tuitionId },
        data: { deletedAt: new Date(), deletedById: toUserId(__auth.user?.id) },
      });

      if (tuition.installmentPlanId) {
        await tx.tuitionInstallmentPlan.update({
          where: { id: tuition.installmentPlanId },
          data:
            tuition.installmentNo === 2
              ? { status: "ACTIVE", settledAt: null } // قسط دوم برگشت خورد
              : { status: "CANCELLED" }, // قسط اول حذف شد → کل طرح لغو
        });
      }

      await tx.tuitionAuditLog.create({
        data: {
          tuitionId,
          action: "DELETE",
          userId: toUserId(__auth.user?.id),
          fromPaymentMethod: tuition.paymentMethod,
          fromNote: tuition.note ?? null,
          amount: tuition.amount,
        },
      });

      // ۲) دوره‌های این پرداخت غیرفعال می‌شوند تا دوره‌ی «زنده»ای باقی نماند
      //    که جلوی ثبت شهریه‌ی جدید را بگیرد یا شاگرد را بدون پرداخت فعال نگه دارد.
      if (tuition.tuitionPeriods.length > 0) {
        await tx.tuitionPeriod.updateMany({
          where: { id: { in: tuition.tuitionPeriods.map((p) => p.id) } },
          data: { isActive: false },
        });
      }

      // ۲-ب) خرید مستقل برنامه: برنامه‌ی اختصاص‌یافته بابت این پرداخت هم غیرفعال شود؛
      //      وگرنه پرداخت حذف می‌شود ولی شاگرد برنامه را رایگان نگه می‌دارد.
      await tx.memberWorkoutPlan.updateMany({
        where: { tuitionItem: { tuitionId } },
        data: { isActive: false },
      });
      await tx.memberNutritionPlan.updateMany({
        where: { tuitionItem: { tuitionId } },
        data: { isActive: false },
      });

      // ۳) اگر کد تخفیف استفاده شده بود، یک ظرفیت به آن برگردد.
      if (tuition.discountCodeId) {
        await tx.discountCode.updateMany({
          where: { id: tuition.discountCodeId, usedCount: { gt: 0 } },
          data: { usedCount: { decrement: 1 } },
        });
      }
    });

    return NextResponse.json({ success: true }, { status: 200 });
  } catch (error) {
    return handleError(error, "DELETE /api/tuitions/[id]");
  }
}
