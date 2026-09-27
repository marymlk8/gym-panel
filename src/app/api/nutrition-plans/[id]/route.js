import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { calculatePlanTotals, calculateShoppingList } from "@/lib/nutrition/calculator";

const READ_ROLES = ["ADMIN", "COACH"];
const WRITE_ROLES = ["ADMIN", "COACH"];

function responseError(error, status = 400) {
  return NextResponse.json({ error }, { status });
}

function toOptionalNumber(value) {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) && number >= 0 ? number : null;
}

async function getPlanId(params) {
  const resolved = await params;
  const id = Number(resolved.id);
  return Number.isInteger(id) && id > 0 ? id : null;
}

async function ensureAccess(auth, plan) {
  if (!plan) return false;
  if (auth.session?.user?.role !== "COACH") return true;
  const coach = await prisma.coach.findFirst({ where: { user: { username: auth.session.user.username } }, select: { id: true } });
  return Boolean(coach && coach.id === plan.coachId);
}

const includeFull = {
  coach: { select: { id: true, firstname: true, lastname: true } },
  days: {
    orderBy: { dayNumber: "asc" },
    include: {
      meals: {
        orderBy: { order: "asc" },
        include: {
          items: {
            orderBy: { order: "asc" },
            include: {
              food: {
                select: {
                  id: true,
                  name: true,
                  isActive: true,
                  baseUnit: true,
                  servingUnit: true,
                  servingBaseAmount: true,
                  calories: true,
                  protein: true,
                  carbs: true,
                  fat: true,
                  fiber: true,
                },
              },
            },
          },
        },
      },
    },
  },
  _count: { select: { memberPlans: true } },
};

export async function GET(_request, { params }) {
  const auth = await requireAuth(READ_ROLES);
  if (auth.response) return auth.response;

  try {
    const id = await getPlanId(params);
    if (!id) return responseError("شناسه برنامه معتبر نیست.");

    const plan = await prisma.nutritionPlanTemplate.findUnique({ where: { id }, include: includeFull });
    if (!plan) return responseError("برنامه غذایی پیدا نشد.", 404);
    if (!(await ensureAccess(auth, plan))) return responseError("دسترسی به این برنامه مجاز نیست.", 403);

    return NextResponse.json({
      ...plan,
      totals: calculatePlanTotals(plan),
      shoppingList: calculateShoppingList(plan),
    });
  } catch (error) {
    console.error("GET /api/nutrition-plans/[id]", error);
    return responseError("خطا در دریافت برنامه غذایی.", 500);
  }
}

export async function PATCH(request, { params }) {
  const auth = await requireAuth(WRITE_ROLES);
  if (auth.response) return auth.response;

  try {
    const id = await getPlanId(params);
    if (!id) return responseError("شناسه برنامه معتبر نیست.");

    const plan = await prisma.nutritionPlanTemplate.findUnique({ where: { id }, select: { id: true, coachId: true } });
    if (!plan) return responseError("برنامه غذایی پیدا نشد.", 404);
    if (!(await ensureAccess(auth, plan))) return responseError("دسترسی به این برنامه مجاز نیست.", 403);

    const body = await request.json();
    const data = {};
    if (typeof body.title === "string") {
      const title = body.title.trim();
      if (!title) return responseError("عنوان برنامه الزامی است.");
      data.title = title;
    }
    if (body.description !== undefined) data.description = typeof body.description === "string" && body.description.trim() ? body.description.trim() : null;
    if (body.isActive !== undefined) data.isActive = Boolean(body.isActive);
    if (body.targetCalories !== undefined) data.targetCalories = toOptionalNumber(body.targetCalories);
    if (body.targetProtein !== undefined) data.targetProtein = toOptionalNumber(body.targetProtein);
    if (body.targetCarbs !== undefined) data.targetCarbs = toOptionalNumber(body.targetCarbs);
    if (body.targetFat !== undefined) data.targetFat = toOptionalNumber(body.targetFat);
    if (body.targetFiber !== undefined) data.targetFiber = toOptionalNumber(body.targetFiber);

    if (Object.keys(data).length === 0) return responseError("تغییری برای ذخیره ارسال نشده است.");

    const updated = await prisma.nutritionPlanTemplate.update({ where: { id }, data, include: includeFull });
    return NextResponse.json({
      ...updated,
      totals: calculatePlanTotals(updated),
      shoppingList: calculateShoppingList(updated),
    });
  } catch (error) {
    console.error("PATCH /api/nutrition-plans/[id]", error);
    return responseError("خطا در ویرایش برنامه غذایی.", 500);
  }
}

export async function DELETE(_request, { params }) {
  const auth = await requireAuth(["ADMIN", "COACH"]);
  if (auth.response) return auth.response;

  try {
    const id = await getPlanId(params);
    if (!id) return responseError("شناسه برنامه معتبر نیست.");

    const plan = await prisma.nutritionPlanTemplate.findUnique({ where: { id }, select: { id: true, coachId: true, _count: { select: { memberPlans: true } } } });
    if (!plan) return responseError("برنامه غذایی پیدا نشد.", 404);
    if (!(await ensureAccess(auth, plan))) return responseError("دسترسی به این برنامه مجاز نیست.", 403);
    if (plan._count.memberPlans > 0) return responseError("این برنامه قبلاً به شاگرد اختصاص داده شده و حذف آن مجاز نیست. ابتدا برنامه اختصاص‌یافته را مدیریت کنید.", 409);

    await prisma.nutritionPlanTemplate.delete({ where: { id } });
    return NextResponse.json({ message: "برنامه غذایی حذف شد." });
  } catch (error) {
    console.error("DELETE /api/nutrition-plans/[id]", error);
    return responseError("خطا در حذف برنامه غذایی.", 500);
  }
}
