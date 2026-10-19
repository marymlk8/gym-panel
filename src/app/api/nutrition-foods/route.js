import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { withResolvedServing } from "@/lib/nutrition/commonServings";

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
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

function getServingBaseAmount(body) {
  const value = Number(body?.servingBaseAmount);

  if (!Number.isFinite(value) || value <= 0) {
    return 1;
  }

  return value;
}

export async function GET(request) {
  const auth = await requireAuth(["ADMIN", "COACH"]);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);

    const status = searchParams.get("status");
    const scope = searchParams.get("scope");
    const q = (searchParams.get("q") || "").trim();
    const category = searchParams.get("category");

    // پنل تأیید مواد غذایی در انتظار تأیید — فقط ادمین
    if (status === "pending") {
      if (auth.user.role !== "ADMIN") {
        return NextResponse.json(
          {
            error: "شما دسترسی لازم برای این عملیات را ندارید.",
          },
          {
            status: 403,
          }
        );
      }

      const pending = await prisma.nutritionFood.findMany({
        where: {
          isApproved: false,
        },
        orderBy: {
          createdAt: "desc",
        },
        select: {
          id: true,
          name: true,
          category: true,
          baseUnit: true,
          calories: true,
          protein: true,
          carbs: true,
          fat: true,
          fiber: true,
          servingUnit: true,
          servingBaseAmount: true,
          isActive: true,
          isApproved: true,
          createdAt: true,
          createdBy: {
            select: {
              id: true,
              username: true,
            },
          },
        },
      });

      return NextResponse.json(pending);
    }

    // مدیریت کامل بانک غذا — فقط ادمین
    if (scope === "all") {
      if (auth.user.role !== "ADMIN") {
        return NextResponse.json(
          {
            error: "شما دسترسی لازم برای این عملیات را ندارید.",
          },
          {
            status: 403,
          }
        );
      }

      const where = {
        ...(q
          ? {
              name: {
                contains: q,
                mode: "insensitive",
              },
            }
          : {}),
        ...(CATEGORIES.includes(category)
          ? {
              category,
            }
          : {}),
      };

      const foods = await prisma.nutritionFood.findMany({
        where,
        orderBy: [
          {
            isApproved: "asc",
          },
          {
            name: "asc",
          },
        ],
        select: {
          id: true,
          name: true,
          category: true,
          baseUnit: true,
          calories: true,
          protein: true,
          carbs: true,
          fat: true,
          fiber: true,
          servingUnit: true,
          servingBaseAmount: true,
          isActive: true,
          isApproved: true,
          createdAt: true,
          createdBy: {
            select: {
              id: true,
              username: true,
            },
          },
          _count: {
            select: {
              mealItems: true,
              memberMealItems: true,
            },
          },
        },
      });

      return NextResponse.json(foods);
    }

    // لیست عادی برای انتخاب غذا:
    // فقط غذاهای فعال و تأییدشده
    const foods = await prisma.nutritionFood.findMany({
      where: {
        isActive: true,
        isApproved: true,
      },
      orderBy: {
        name: "asc",
      },
      select: {
        id: true,
        name: true,
        category: true,
        baseUnit: true,
        calories: true,
        protein: true,
        carbs: true,
        fat: true,
        fiber: true,
        servingUnit: true,
        servingBaseAmount: true,
        isActive: true,
        isApproved: true,
      },
    });

    return NextResponse.json(foods.map(withResolvedServing));
  } catch (error) {
    console.error("GET nutrition foods error:", error);

    return NextResponse.json(
      {
        error: "دریافت فهرست مواد غذایی انجام نشد.",
      },
      {
        status: 500,
      }
    );
  }
}

export async function POST(request) {
  const auth = await requireAuth(["ADMIN", "COACH"]);
  if (auth.response) return auth.response;

  try {
    const body = await request.json();

    const name =
      typeof body?.name === "string"
        ? body.name.trim()
        : "";

    if (!name) {
      return NextResponse.json(
        {
          error: "نام ماده غذایی را وارد کنید.",
        },
        {
          status: 400,
        }
      );
    }

    const isAdmin = auth.user.role === "ADMIN";

    const category = CATEGORIES.includes(body?.category)
      ? body.category
      : "OTHER";

    const baseUnit = BASE_UNITS.includes(body?.baseUnit)
      ? body.baseUnit
      : "GRAM";

    const servingUnit = SERVING_UNITS.includes(body?.servingUnit)
      ? body.servingUnit
      : baseUnit;

    const servingBaseAmount = getServingBaseAmount(body);

    // اگر واحد سروینگ همان واحد پایه است،
    // مقدار معادل باید مستقیماً از quantity در همان واحد استفاده کند.
    const normalizedServingBaseAmount =
      servingUnit === baseUnit
        ? 1
        : servingBaseAmount;

    const calories = toOptionalNumber(body?.calories);
    const protein = toOptionalNumber(body?.protein);
    const carbs = toOptionalNumber(body?.carbs);
    const fat = toOptionalNumber(body?.fat);
    const fiber = toOptionalNumber(body?.fiber);

    // اگر غذای موجود است، همان رکورد را استفاده می‌کنیم.
    const existing = await prisma.nutritionFood.findUnique({
      where: {
        name,
      },
      select: {
        id: true,
        name: true,
        category: true,
        baseUnit: true,
        calories: true,
        protein: true,
        carbs: true,
        fat: true,
        fiber: true,
        servingUnit: true,
        servingBaseAmount: true,
        isActive: true,
        isApproved: true,
      },
    });

    if (existing) {
      // اگر قبلاً غیرفعال شده بود، دوباره فعال می‌شود.
      // اگر درخواست از طرف ادمین باشد و هنوز تأیید نشده باشد،
      // تأیید نیز می‌شود.
      if (!existing.isActive || (isAdmin && !existing.isApproved)) {
        const food = await prisma.nutritionFood.update({
          where: {
            id: existing.id,
          },
          data: {
            isActive: true,
            ...(isAdmin
              ? {
                  isApproved: true,
                }
              : {}),
          },
          select: {
            id: true,
            name: true,
            category: true,
            baseUnit: true,
            calories: true,
            protein: true,
            carbs: true,
            fat: true,
            fiber: true,
            servingUnit: true,
            servingBaseAmount: true,
            isActive: true,
            isApproved: true,
          },
        });

        return NextResponse.json(food);
      }

      return NextResponse.json(existing);
    }

    const food = await prisma.nutritionFood.create({
      data: {
        name,
        category,
        baseUnit,

        calories,
        protein,
        carbs,
        fat,
        fiber,

        servingUnit,
        servingBaseAmount: normalizedServingBaseAmount,

        isActive: true,
        isApproved: isAdmin,
        createdById: Number(auth.user.id),
      },
      select: {
        id: true,
        name: true,
        category: true,
        baseUnit: true,
        calories: true,
        protein: true,
        carbs: true,
        fat: true,
        fiber: true,
        servingUnit: true,
        servingBaseAmount: true,
        isActive: true,
        isApproved: true,
      },
    });

    return NextResponse.json(
      {
        ...food,
        message: isAdmin
          ? "ماده غذایی ساخته و مستقیماً به بانک سراسری اضافه شد."
          : "ماده غذایی به این برنامه اضافه شد. پس از تأیید مدیر، در لیست سراسری برای همه نمایش داده می‌شود.",
      },
      {
        status: 201,
      }
    );
  } catch (error) {
    console.error("POST nutrition food error:", error);

    return NextResponse.json(
      {
        error: "ثبت ماده غذایی انجام نشد.",
      },
      {
        status: 500,
      }
    );
  }
}
