// src/app/api/expenses/route.js
// هزینه‌های عمومی باشگاه (فقط ADMIN)
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import {
  EXPENSE_CATEGORIES,
  EXPENSE_CATEGORY_LABELS,
  EXPENSE_INCLUDE,
  OUTFLOW_METHODS,
  dateWhere,
  isFutureDate,
  optionalText,
  parseDateInput,
  parseMoney,
  parsePagination,
  parseRange,
  parseReceiptUrl,
  serializeExpense,
  toNumber,
} from "@/lib/finance";

// GET /api/expenses?category=&paymentMethod=&start=&end=&q=&page=&pageSize=
export async function GET(request) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);

    const range = parseRange(searchParams);
    if (range.error) return apiError(range.error, 400);

    const category = searchParams.get("category");
    if (category && !EXPENSE_CATEGORIES.includes(category)) {
      return apiError("دسته‌بندی هزینه نامعتبر است.", 400);
    }

    const method = searchParams.get("paymentMethod");
    if (method && !OUTFLOW_METHODS.includes(method)) {
      return apiError("روش پرداخت نامعتبر است.", 400);
    }

    const q = (searchParams.get("q") || "").trim();

    const where = {
      deletedAt: null,
      ...(category ? { category } : {}),
      ...(method ? { paymentMethod: method } : {}),
      ...(q ? { title: { contains: q, mode: "insensitive" } } : {}),
      ...dateWhere("expenseDate", range.start, range.end),
    };

    const { page, pageSize, skip } = parsePagination(searchParams);

    const [rows, total, sum, byCategoryRaw] = await Promise.all([
      prisma.expense.findMany({
        where,
        orderBy: [{ expenseDate: "desc" }, { id: "desc" }],
        skip,
        take: pageSize,
        include: EXPENSE_INCLUDE,
      }),
      prisma.expense.count({ where }),
      prisma.expense.aggregate({ where, _sum: { amount: true } }),
      prisma.expense.groupBy({
        by: ["category"],
        where,
        _sum: { amount: true },
        _count: { _all: true },
      }),
    ]);

    const byCategory = byCategoryRaw
      .map((r) => ({
        category: r.category,
        label: EXPENSE_CATEGORY_LABELS[r.category] || r.category,
        amount: toNumber(r._sum.amount),
        count: r._count._all,
      }))
      .sort((a, b) => b.amount - a.amount);

    return apiSuccess({
      expenses: rows.map(serializeExpense),
      total,
      totalAmount: toNumber(sum._sum.amount),
      byCategory,
      page,
      pageSize,
    });
  } catch (error) {
    return handleApiError(error, "خطا در دریافت هزینه‌ها.", "GET /api/expenses error:");
  }
}

// POST /api/expenses
// body: { title, category?, amount, expenseDate?, paymentMethod?, receiptUrl?, note? }
export async function POST(request) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));

    const title = String(body.title || "").trim();
    if (title.length < 2) return apiError("عنوان هزینه را وارد کنید.", 400);
    if (title.length > 150) return apiError("عنوان هزینه نباید بیشتر از ۱۵۰ کاراکتر باشد.", 400);

    const category = body.category || "OTHER";
    if (!EXPENSE_CATEGORIES.includes(category)) {
      return apiError("دسته‌بندی هزینه نامعتبر است.", 400);
    }

    const amount = parseMoney(body.amount);
    if (!amount) {
      return apiError("مبلغ باید عدد صحیح و بزرگ‌تر از صفر (تومان) باشد.", 400);
    }

    const paymentMethod = body.paymentMethod || "CASH";
    if (!OUTFLOW_METHODS.includes(paymentMethod)) {
      return apiError("روش پرداخت نامعتبر است.", 400);
    }

    let expenseDate = new Date();
    if (body.expenseDate) {
      expenseDate = parseDateInput(body.expenseDate);
      if (!expenseDate) return apiError("تاریخ هزینه نامعتبر است.", 400);
      if (isFutureDate(expenseDate)) return apiError("تاریخ هزینه نمی‌تواند در آینده باشد.", 400);
    }

    const receipt = parseReceiptUrl(body.receiptUrl);
    if (receipt.error) return apiError(receipt.error, 400);
    const note = optionalText(body.note, 500, "توضیحات");
    if (note.error) return apiError(note.error, 400);

    const created = await prisma.expense.create({
      data: {
        title,
        category,
        amount,
        expenseDate,
        paymentMethod,
        receiptUrl: receipt.value,
        note: note.value,
        createdById: Number(auth.user.id) || null,
      },
      include: EXPENSE_INCLUDE,
    });

    return apiSuccess({ expense: serializeExpense(created) }, 201);
  } catch (error) {
    return handleApiError(error, "خطا در ثبت هزینه.", "POST /api/expenses error:");
  }
}
