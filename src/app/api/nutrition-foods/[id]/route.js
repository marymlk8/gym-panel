import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

const CATEGORIES = [
  "MEAT",
  "EGGS",
  "SEAFOOD",
  "DAIRY",
  "GRAINS",
  "LEGUMES",
  "NUTS_SEEDS",
  "VEGETABLE",
  "FRUIT",
  "DRIED_FRUIT",
  "FAT_OIL",
  "BEVERAGE",
  "CONDIMENT",
  "SWEET",
  "DISH",
  "SUPPLEMENT",
  "OTHER",
];

const BASE_UNITS = ["GRAM", "ML"];

const SERVING_UNITS = [
  "GRAM",
  "ML",
  "PIECE",
  "TABLESPOON",
  "TEASPOON",
  "GLASS",
  "CUP",
  "SLICE",
  "PALM",
];

function toOptionalNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}


/* =========================================================
PUT
ویرایش نام/دسته/وضعیت فعال‌بودن یک ماده غذایی (فقط ادمین)
body: { name, category, isActive }
========================================================= */

export async function PUT(request, { params }) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const { id: rawId } = await params;
    const id = Number(rawId);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "شناسه ماده غذایی معتبر نیست." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const name = String(body?.name ?? "").trim();
    const category = CATEGORIES.includes(body?.category)
      ? body.category
      : "OTHER";
    const baseUnit = BASE_UNITS.includes(body?.baseUnit)
      ? body.baseUnit
      : "GRAM";
    const servingUnit = SERVING_UNITS.includes(body?.servingUnit)
      ? body.servingUnit
      : baseUnit;
    const rawServingBaseAmount = Number(body?.servingBaseAmount);
    const servingBaseAmount =
      servingUnit === baseUnit
        ? 1
        : Number.isFinite(rawServingBaseAmount) && rawServingBaseAmount > 0
          ? rawServingBaseAmount
          : 1;
    const calories = toOptionalNumber(body?.calories);
    const protein = toOptionalNumber(body?.protein);
    const carbs = toOptionalNumber(body?.carbs);
    const fat = toOptionalNumber(body?.fat);
    const fiber = toOptionalNumber(body?.fiber);
    const isActive = body?.isActive !== false;

    if (!name) {
      return NextResponse.json(
        { error: "نام ماده غذایی الزامی است." },
        { status: 400 }
      );
    }

    const current = await prisma.nutritionFood.findUnique({
      where: { id },
      select: { id: true },
    });

    if (!current) {
      return NextResponse.json(
        { error: "ماده غذایی پیدا نشد." },
        { status: 404 }
      );
    }

    const duplicate = await prisma.nutritionFood.findUnique({
      where: { name },
      select: { id: true },
    });

    if (duplicate && duplicate.id !== id) {
      return NextResponse.json(
        { error: "ماده غذایی با همین نام قبلاً در بانک ثبت شده است." },
        { status: 409 }
      );
    }

    const food = await prisma.nutritionFood.update({
      where: { id },
      data: {
        name,
        category,
        baseUnit,
        servingUnit,
        servingBaseAmount,
        calories,
        protein,
        carbs,
        fat,
        fiber,
        isActive,
      },
      select: {
        id: true,
        name: true,
        category: true,
        baseUnit: true,
        servingUnit: true,
        servingBaseAmount: true,
        calories: true,
        protein: true,
        carbs: true,
        fat: true,
        fiber: true,
        isActive: true,
        isApproved: true,
      },
    });

    return NextResponse.json(food);
  } catch (error) {
    console.error("PUT /api/nutrition-foods/[id] error:", error);
    return NextResponse.json(
      { error: "خطا در ویرایش ماده غذایی." },
      { status: 500 }
    );
  }
}

/* =========================================================
DELETE
حذف یک ماده غذایی از بانک (فقط ادمین)
اگر این ماده در برنامه‌های غذایی استفاده شده باشد (به‌خاطر قید ارجاعی
دیتابیس) قابل حذف نیست؛ در این حالت باید غیرفعال شود (از طریق PUT).
========================================================= */

export async function DELETE(request, { params }) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const { id: rawId } = await params;
    const id = Number(rawId);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "شناسه ماده غذایی معتبر نیست." },
        { status: 400 }
      );
    }

    const current = await prisma.nutritionFood.findUnique({
      where: { id },
      select: {
          id: true,
          name: true,
          _count: { select: { mealItems: true, memberMealItems: true } },
        },
    });

    if (!current) {
      return NextResponse.json(
        { error: "ماده غذایی پیدا نشد." },
        { status: 404 }
      );
    }

    if (current._count.mealItems > 0 || current._count.memberMealItems > 0) {
      return NextResponse.json(
        {
          error:
            "این ماده غذایی در یک یا چند برنامه‌ی غذایی استفاده شده و قابل حذف نیست؛ به‌جای حذف، آن را غیرفعال کنید.",
        },
        { status: 409 }
      );
    }

    await prisma.nutritionFood.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/nutrition-foods/[id] error:", error);
    return NextResponse.json(
      { error: "خطا در حذف ماده غذایی." },
      { status: 500 }
    );
  }
}

/* =========================================================
PATCH
تأیید یا رد یک ماده غذایی در انتظار تأیید (فقط ادمین)
body: { action: "APPROVE" | "REJECT" }
========================================================= */

export async function PATCH(request, { params }) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const { id: rawId } = await params;
    const id = Number(rawId);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "شناسه ماده غذایی معتبر نیست." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const action = body?.action;

    if (action !== "APPROVE" && action !== "REJECT") {
      return NextResponse.json(
        { error: "عملیات نامعتبر است." },
        { status: 400 }
      );
    }

    const food = await prisma.nutritionFood.findUnique({ where: { id } });

    if (!food) {
      return NextResponse.json(
        { error: "ماده غذایی پیدا نشد." },
        { status: 404 }
      );
    }

    if (food.isApproved) {
      return NextResponse.json(
        { error: "این مورد قبلاً تعیین تکلیف شده است." },
        { status: 400 }
      );
    }

    if (action === "APPROVE") {
      const updated = await prisma.nutritionFood.update({
        where: { id },
        data: { isApproved: true, isActive: true },
        select: { id: true, name: true, isActive: true, isApproved: true },
      });

      return NextResponse.json({
        message: "تأیید شد و به بانک سراسری اضافه گردید.",
        food: updated,
      });
    }

    // REJECT: از لیست عمومی/دراپ‌داون مخفی می‌شود، ولی اگر همین حالا در یک
    // برنامه استفاده شده باشد (مورد استفاده در NutritionMealItem)، آن رکورد
    // به دلیل قید ارجاعی، حذف نمی‌شود و فقط غیرفعال باقی می‌ماند.
    const updated = await prisma.nutritionFood.update({
      where: { id },
      data: { isActive: false },
      select: { id: true, name: true, isActive: true, isApproved: true },
    });

    return NextResponse.json({
      message: "درخواست رد شد.",
      food: updated,
    });
  } catch (error) {
    console.error("PATCH /api/nutrition-foods/[id] error:", error);

    return NextResponse.json(
      { error: "خطا در پردازش عملیات." },
      { status: 500 }
    );
  }
}
