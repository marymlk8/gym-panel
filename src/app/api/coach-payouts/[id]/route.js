// src/app/api/coach-payouts/[id]/route.js
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import {
  OUTFLOW_METHODS,
  PAYOUT_INCLUDE,
  getCoachBalances,
  isFutureDate,
  optionalText,
  parseDateInput,
  parseMoney,
  positiveIntOrNull,
  serializePayout,
  toNumber,
} from "@/lib/finance";

async function loadPayout(params) {
  const { id } = await params;
  const payoutId = positiveIntOrNull(id);
  if (!payoutId) return { error: apiError("شناسه نامعتبر است.", 400) };

  const payout = await prisma.coachPayout.findFirst({
    where: { id: payoutId, deletedAt: null },
    include: PAYOUT_INCLUDE,
  });
  if (!payout) return { error: apiError("تسویه‌حساب پیدا نشد.", 404) };
  return { payout };
}

// GET /api/coach-payouts/[id]
export async function GET(_request, { params }) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const loaded = await loadPayout(params);
    if (loaded.error) return loaded.error;
    return apiSuccess({ payout: serializePayout(loaded.payout) });
  } catch (error) {
    return handleApiError(error, "خطا در دریافت تسویه‌حساب.", "GET /api/coach-payouts/[id] error:");
  }
}

// PATCH /api/coach-payouts/[id]
// body: { amount?, paidAt?, paymentMethod?, referenceCode?, note?, confirmOverpay? }
// مربی قابل تغییر نیست؛ اگر اشتباه ثبت شده، حذف و دوباره ثبت کنید.
export async function PATCH(request, { params }) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const loaded = await loadPayout(params);
    if (loaded.error) return loaded.error;
    const { payout } = loaded;

    const body = await request.json().catch(() => ({}));
    const data = {};

    if (body.amount !== undefined) {
      const amount = parseMoney(body.amount);
      if (!amount) return apiError("مبلغ باید عدد صحیح و بزرگ‌تر از صفر (تومان) باشد.", 400);
      data.amount = amount;
    }

    if (body.paymentMethod !== undefined) {
      if (!OUTFLOW_METHODS.includes(body.paymentMethod)) {
        return apiError("روش پرداخت نامعتبر است.", 400);
      }
      data.paymentMethod = body.paymentMethod;
    }

    if (body.paidAt !== undefined) {
      const paidAt = parseDateInput(body.paidAt);
      if (!paidAt) return apiError("تاریخ پرداخت نامعتبر است.", 400);
      if (isFutureDate(paidAt)) return apiError("تاریخ پرداخت نمی‌تواند در آینده باشد.", 400);
      data.paidAt = paidAt;
    }

    if (body.referenceCode !== undefined) {
      const ref = optionalText(body.referenceCode, 100, "شماره پیگیری");
      if (ref.error) return apiError(ref.error, 400);
      data.referenceCode = ref.value;
    }

    if (body.note !== undefined) {
      const note = optionalText(body.note, 500, "توضیحات");
      if (note.error) return apiError(note.error, 400);
      data.note = note.value;
    }

    if (Object.keys(data).length === 0) return apiError("چیزی برای ویرایش ارسال نشده است.", 400);

    // بررسی بیش‌پرداخت با مبلغ جدید (مانده بدون همین پرداخت = مانده‌ی فعلی + مبلغ قبلی)
    if (data.amount !== undefined) {
      const [current] = await getCoachBalances(prisma, { coachId: payout.coachId });
      const balanceWithoutThis = (current?.balance ?? 0) + toNumber(payout.amount);
      if (data.amount > balanceWithoutThis && body.confirmOverpay !== true) {
        return apiError("مبلغ جدید از مانده‌ی طلب مربی بیشتر است.", 409, {
          code: "OVERPAY",
          balance: balanceWithoutThis,
          requiresConfirmation: true,
        });
      }
    }

    const updated = await prisma.coachPayout.update({
      where: { id: payout.id },
      data,
      include: PAYOUT_INCLUDE,
    });

    return apiSuccess({ payout: serializePayout(updated) });
  } catch (error) {
    return handleApiError(error, "خطا در ویرایش تسویه‌حساب.", "PATCH /api/coach-payouts/[id] error:");
  }
}

// DELETE /api/coach-payouts/[id] — حذف نرم (در مانده‌ی مربی دوباره حساب می‌شود)
export async function DELETE(_request, { params }) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const loaded = await loadPayout(params);
    if (loaded.error) return loaded.error;

    await prisma.coachPayout.update({
      where: { id: loaded.payout.id },
      data: { deletedAt: new Date() },
    });

    return apiSuccess({ success: true });
  } catch (error) {
    return handleApiError(error, "خطا در حذف تسویه‌حساب.", "DELETE /api/coach-payouts/[id] error:");
  }
}
