// src/app/api/reports/club-stats/route.js
// آمار و عملکرد باشگاه (فقط ADMIN).
//
// GET /api/reports/club-stats?start=&end=
//     → نمای کلی + وضعیت شاگردان + وضعیت خدمات + فرصت‌های پیگیری + عملکرد بازه (و مقایسه با بازه‌ی قبل)
// GET /api/reports/club-stats?segment=<کلید>&start=&end=
//     → فهرست واقعی افراد همان گروه (برای کلیک روی هر عدد)
//
// تعریف دقیق «فعال»، «قطع‌کرده» و ... در lib/clubStats.js است.
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import { parseRange } from "@/lib/finance";
import {
  ABSENT_DAYS,
  EXPIRING_DAYS,
  LAPSED_DAYS,
  RETURN_GAP_DAYS,
  SEGMENTS,
  countSegments,
  isValidSegment,
  loadMemberStates,
  loadRangeStats,
  previousRange,
  segmentMembers,
  serializeMemberRow,
} from "@/lib/clubStats";

const PLAN_TYPES = ["WORKOUT_PLAN", "NUTRITION_PLAN"];
const LIST_LIMIT = 500;

export async function GET(request) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const range = parseRange(searchParams, { defaultToMonth: true });
    if (range.error) return apiError(range.error, 400);
    const { start, end } = range;

    const now = new Date();
    const states = await loadMemberStates(prisma, { now, start, end });

    // ---------- فهرست افراد یک گروه ----------
    const segment = searchParams.get("segment");
    if (segment) {
      if (!isValidSegment(segment)) return apiError("گروه نامعتبر است.", 400);
      const all = segmentMembers(states, segment);
      return apiSuccess({
        segment: { key: segment, label: SEGMENTS[segment] },
        total: all.length,
        truncated: all.length > LIST_LIMIT,
        members: all.slice(0, LIST_LIMIT).map(serializeMemberRow),
      });
    }

    // ---------- گزارش کامل ----------
    const counts = countSegments(states);
    const prev = previousRange(start, end);

    const [
      coaches,
      activeClasses,
      workoutTemplates,
      nutritionTemplates,
      assignedWorkout,
      assignedNutrition,
      planSales,
      current,
      previous,
    ] = await Promise.all([
      prisma.coach.count(),
      prisma.class.count({ where: { isActive: true } }),
      prisma.workoutPlanTemplate.count({ where: { isActive: true } }),
      prisma.nutritionPlanTemplate.count({ where: { isActive: true } }),
      prisma.memberWorkoutPlan.count({ where: { isActive: true } }),
      prisma.memberNutritionPlan.count({ where: { isActive: true } }),
      prisma.tuitionItem.count({
        where: { type: { in: PLAN_TYPES }, tuition: { deletedAt: null } },
      }),
      loadRangeStats(prisma, start, end, { returnedCount: counts.returned }),
      // بازه‌ی قبل: «برگشته‌ها» نیاز به محاسبه‌ی جدا دارد
      (async () => {
        const prevStates = await loadMemberStates(prisma, { now, start: prev.start, end: prev.end });
        return loadRangeStats(prisma, prev.start, prev.end, {
          returnedCount: segmentMembers(prevStates, "returned").length,
        });
      })(),
    ]);

    return apiSuccess({
      generatedAt: now,
      period: { start, end },
      previousPeriod: prev,
      thresholds: {
        absentDays: ABSENT_DAYS,
        lapsedDays: LAPSED_DAYS,
        expiringDays: EXPIRING_DAYS,
        returnGapDays: RETURN_GAP_DAYS,
      },
      labels: SEGMENTS,
      overview: {
        totalMembers: states.length,
        activeMembers: counts.active,
        coaches,
        activeClasses,
        workoutTemplates,
        nutritionTemplates,
        assignedWorkout,
        assignedNutrition,
        planSales,
      },
      counts,
      range: { current, previous },
    });
  } catch (error) {
    return handleApiError(error, "خطا در دریافت آمار و عملکرد.", "GET /api/reports/club-stats error:");
  }
}
