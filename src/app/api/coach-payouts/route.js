// src/app/api/coach-payouts/route.js
// تسویه‌ی حساب با مربیان (فقط ADMIN)
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import {
  OUTFLOW_METHODS,
  PAYOUT_INCLUDE,
  dateWhere,
  getCoachBalances,
  isFutureDate,
  optionalText,
  parseDateInput,
  parseMoney,
  parsePagination,
  parseRange,
  positiveIntOrNull,
  serializePayout,
  toNumber,
} from "@/lib/finance";

// GET /api/coach-payouts?coachId=&start=&end=&paymentMethod=&page=&pageSize=
export async function GET(request) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);

    const range = parseRange(searchParams);
    if (range.error) return apiError(range.error, 400);

    const coachIdParam = searchParams.get("coachId");
    const coachId = coachIdParam ? positiveIntOrNull(coachIdParam) : null;
    if (coachIdParam && !coachId) return apiError("شناسه مربی نامعتبر است.", 400);

    const method = searchParams.get("paymentMethod");
    if (method && !OUTFLOW_METHODS.includes(method)) {
      return apiError("روش پرداخت نامعتبر است.", 400);
    }

    const where = {
      deletedAt: null,
      ...(coachId ? { coachId } : {}),
      ...(method ? { paymentMethod: method } : {}),
      ...dateWhere("paidAt", range.start, range.end),
    };

    const { page, pageSize, skip } = parsePagination(searchParams);

    const [rows, total, sum] = await Promise.all([
      prisma.coachPayout.findMany({
        where,
        orderBy: [{ paidAt: "desc" }, { id: "desc" }],
        skip,
        take: pageSize,
        include: PAYOUT_INCLUDE,
      }),
      prisma.coachPayout.count({ where }),
      prisma.coachPayout.aggregate({ where, _sum: { amount: true } }),
    ]);

    return apiSuccess({
      payouts: rows.map(serializePayout),
      total,
      totalAmount: toNumber(sum._sum.amount),
      page,
      pageSize,
    });
  } catch (error) {
    return handleApiError(error, "خطا در دریافت تسویه‌حساب‌ها.", "GET /api/coach-payouts error:");
  }
}

// POST /api/coach-payouts
// body: { coachId, amount, paidAt?, paymentMethod?, referenceCode?, note?, confirmOverpay? }
// اگر مبلغ از مانده‌ی مربی بیشتر باشد، 409 با code = "OVERPAY" برمی‌گردد؛
// با confirmOverpay: true می‌شود ادامه داد (مثل هشدار نرم پرداخت‌نشدن برنامه).
export async function POST(request) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));

    const coachId = positiveIntOrNull(body.coachId);
    if (!coachId) return apiError("مربی را انتخاب کنید.", 400);

    const amount = parseMoney(body.amount);
    if (!amount) {
      return apiError("مبلغ باید عدد صحیح و بزرگ‌تر از صفر (تومان) باشد.", 400);
    }

    const paymentMethod = body.paymentMethod || "CASH";
    if (!OUTFLOW_METHODS.includes(paymentMethod)) {
      return apiError("روش پرداخت نامعتبر است.", 400);
    }

    let paidAt = new Date();
    if (body.paidAt) {
      paidAt = parseDateInput(body.paidAt);
      if (!paidAt) return apiError("تاریخ پرداخت نامعتبر است.", 400);
      if (isFutureDate(paidAt)) return apiError("تاریخ پرداخت نمی‌تواند در آینده باشد.", 400);
    }

    const ref = optionalText(body.referenceCode, 100, "شماره پیگیری");
    if (ref.error) return apiError(ref.error, 400);
    const note = optionalText(body.note, 500, "توضیحات");
    if (note.error) return apiError(note.error, 400);

    const coach = await prisma.coach.findUnique({ where: { id: coachId }, select: { id: true } });
    if (!coach) return apiError("مربی پیدا نشد.", 404);

    // چک مانده و ثبت تسویه در یک تراکنش Serializable: دوبار کلیک یا دو درخواست هم‌زمان
    // نمی‌تواند هر دو از یک «مانده» عبور کنند.
    let created;
    let balanceBefore;
    try {
      ({ created, balanceBefore } = await prisma.$transaction(
        async (tx) => {
          const [current] = await getCoachBalances(tx, { coachId });
          const balance = current?.balance ?? 0;

          if (amount > balance && body.confirmOverpay !== true) {
            const signal = new Error("OVERPAY");
            signal.overpayBalance = balance;
            throw signal;
          }

          const row = await tx.coachPayout.create({
            data: {
              coachId,
              amount,
              paidAt,
              paymentMethod,
              referenceCode: ref.value,
              note: note.value,
              createdById: positiveIntOrNull(auth.user.id),
            },
            include: PAYOUT_INCLUDE,
          });
          return { created: row, balanceBefore: balance };
        },
        { isolationLevel: "Serializable", timeout: 15000 }
      ));
    } catch (txError) {
      if (txError?.overpayBalance !== undefined) {
        const balance = txError.overpayBalance;
        return apiError(
          balance > 0
            ? "مبلغ وارد شده از مانده‌ی طلب مربی بیشتر است."
            : "طلبی برای این مربی باقی نمانده است؛ این پرداخت بیش‌پرداخت حساب می‌شود.",
          409,
          { code: "OVERPAY", balance, requiresConfirmation: true }
        );
      }
      if (txError?.code === "P2034") {
        return apiError("هم‌زمان عملیات دیگری روی حساب این مربی انجام شد. لطفاً دوباره تلاش کنید.", 409);
      }
      throw txError;
    }

    return apiSuccess({ payout: serializePayout(created), balance: balanceBefore - amount }, 201);
  } catch (error) {
    return handleApiError(error, "خطا در ثبت تسویه‌حساب.", "POST /api/coach-payouts error:");
  }
}
