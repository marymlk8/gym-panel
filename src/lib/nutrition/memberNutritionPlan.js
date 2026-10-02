import prisma from "@/lib/prisma";
import {
  calculatePlanTotals,
  calculateShoppingList,
} from "@/lib/nutrition/calculator";

/**
 * منبع واحد برای خواندن «برنامه غذایی اختصاص‌یافته به شاگرد».
 * API، صفحه‌ی نمایش و صفحه‌ی چاپ هر سه از همین‌جا می‌خوانند تا شکل داده یکی بماند.
 */

export const FOOD_SELECT = {
  id: true,
  name: true,
  isActive: true,
  isApproved: true,
  baseUnit: true,
  servingUnit: true,
  servingBaseAmount: true,
  calories: true,
  protein: true,
  carbs: true,
  fat: true,
  fiber: true,
};

export const memberPlanInclude = {
  member: { select: { id: true, firstname: true, lastname: true } },
  coach: { select: { id: true, firstname: true, lastname: true } },
  template: { select: { id: true, title: true } },
  tuitionPeriod: {
    select: {
      id: true,
      startDate: true,
      endDate: true,
      class: { select: { id: true, title: true } },
    },
  },
  days: {
    orderBy: { dayNumber: "asc" },
    include: {
      meals: {
        orderBy: { order: "asc" },
        include: {
          items: {
            orderBy: { order: "asc" },
            include: { food: { select: FOOD_SELECT } },
          },
        },
      },
    },
  },
};

export function getMemberPlan(planId) {
  return prisma.memberNutritionPlan.findUnique({
    where: { id: planId },
    include: memberPlanInclude,
  });
}

/**
 * برنامه‌ی مورد نظر یک شاگرد: اگر planId داده شود همان (به شرط تعلق به شاگرد)،
 * وگرنه آخرین برنامه‌ی فعال.
 */
export function findMemberPlan(memberId, planId = null) {
  const now = new Date();
  return prisma.memberNutritionPlan.findFirst({
    where: planId
      ? { id: planId, memberId }
      : {
          memberId,
          isActive: true,
          tuitionPeriod: {
            isActive: true,
            startDate: { lte: now },
            endDate: { gte: now },
          },
        },
    orderBy: { createdAt: "desc" },
    include: memberPlanInclude,
  });
}

/** برنامه + مجموع‌ها و لیست خرید */
export function withTotals(plan) {
  return {
    ...plan,
    totals: calculatePlanTotals(plan),
    shoppingList: calculateShoppingList(plan),
  };
}

/** تاریخ‌ها را به رشته تبدیل می‌کند تا بشود به Client Component پاس داد. */
export function toPlain(value) {
  return JSON.parse(JSON.stringify(value));
}

/** عدد صحیح داخل بازه، یا null */
export function intInRange(value, min, max) {
  if (value === null || value === undefined || value === "") return null;
  const n = Math.round(Number(value));
  return Number.isFinite(n) && n >= min && n <= max ? n : null;
}
