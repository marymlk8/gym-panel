// src/app/api/expenses/[id]/route.js
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_INCLUDE,
  OUTFLOW_METHODS,
  isFutureDate,
  optionalText,
  parseDateInput,
  parseMoney,
  parseReceiptUrl,
  positiveIntOrNull,
  serializeExpense,
} from "@/lib/finance";

async function loadExpense(params) {
  const { id } = await params;
  const expenseId = positiveIntOrNull(id);
  if (!expenseId) return { error: apiError("شناسه نامعتبر است.", 400) };

  const expense = await prisma.expense.findFirst({
    where: { id: expenseId, deletedAt: null },
    include: EXPENSE_INCLUDE,
  });
  if (!expense) return { error: apiError("هزینه پیدا نشد.", 404) };
  return { expense };
}

// GET /api/expenses/[id]
export async function GET(_request, { params }) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const loaded = await loadExpense(params);
    if (loaded.error) return loaded.error;
    return apiSuccess({ expense: serializeExpense(loaded.expense) });
  } catch (error) {
    return handleApiError(error, "خطا در دریافت هزینه.", "GET /api/expenses/[id] error:");
  }
}

// PATCH /api/expenses/[id]
// body: { title?, category?, amount?, expenseDate?, paymentMethod?, receiptUrl?, note? }
export async function PATCH(request, { params }) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const loaded = await loadExpense(params);
    if (loaded.error) return loaded.error;

    const body = await request.json().catch(() => ({}));
    const data = {};

    if (body.title !== undefined) {
      const title = String(body.title || "").trim();
      if (title.length < 2) return apiError("عنوان هزینه را وارد کنید.", 400);
      if (title.length > 150) return apiError("عنوان هزینه نباید بیشتر از ۱۵۰ کاراکتر باشد.", 400);
      data.title = title;
    }

    if (body.category !== undefined) {
      if (!EXPENSE_CATEGORIES.includes(body.category)) {
        return apiError("دسته‌بندی هزینه نامعتبر است.", 400);
      }
      data.category = body.category;
    }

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

    if (body.expenseDate !== undefined) {
      const expenseDate = parseDateInput(body.expenseDate);
      if (!expenseDate) return apiError("تاریخ هزینه نامعتبر است.", 400);
      if (isFutureDate(expenseDate)) return apiError("تاریخ هزینه نمی‌تواند در آینده باشد.", 400);
      data.expenseDate = expenseDate;
    }

    if (body.receiptUrl !== undefined) {
      const receipt = parseReceiptUrl(body.receiptUrl);
      if (receipt.error) return apiError(receipt.error, 400);
      data.receiptUrl = receipt.value;
    }

    if (body.note !== undefined) {
      const note = optionalText(body.note, 500, "توضیحات");
      if (note.error) return apiError(note.error, 400);
      data.note = note.value;
    }

    if (Object.keys(data).length === 0) return apiError("چیزی برای ویرایش ارسال نشده است.", 400);

    const updated = await prisma.expense.update({
      where: { id: loaded.expense.id },
      data,
      include: EXPENSE_INCLUDE,
    });

    return apiSuccess({ expense: serializeExpense(updated) });
  } catch (error) {
    return handleApiError(error, "خطا در ویرایش هزینه.", "PATCH /api/expenses/[id] error:");
  }
}

// DELETE /api/expenses/[id] — حذف نرم
export async function DELETE(_request, { params }) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const loaded = await loadExpense(params);
    if (loaded.error) return loaded.error;

    await prisma.expense.update({
      where: { id: loaded.expense.id },
      data: { deletedAt: new Date() },
    });

    return apiSuccess({ success: true });
  } catch (error) {
    return handleApiError(error, "خطا در حذف هزینه.", "DELETE /api/expenses/[id] error:");
  }
}
