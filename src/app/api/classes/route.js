import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";
import {
  normalizeTitle,
  parsePositiveInt,
  normalizeClassType,
  parseTuitionAmount,
  getActiveTuitionClassIds,
  enrichClassesWithTuitionFlags,
} from "@/lib/classValidation";

const DEFAULT_PAGE_SIZE = 20;
const MAX_PAGE_SIZE = 100;

function parsePageParam(value) {
  const page = Number(value);
  if (!Number.isInteger(page) || page < 1) return 1;
  return page;
}

function parsePageSizeParam(value) {
  const pageSize = Number(value);
  if (!Number.isInteger(pageSize) || pageSize < 1) return DEFAULT_PAGE_SIZE;
  return Math.min(pageSize, MAX_PAGE_SIZE);
}

// ======================================================
// GET /api/classes
//
// پارامترها:
//   archived   "true" | "false"  (پیش‌فرض false)
//   search     جستجو در عنوان کلاس یا نام/نام‌خانوادگی مربی
//   page       شماره صفحه (پیش‌فرض ۱)
//   pageSize   تعداد در هر صفحه (پیش‌فرض ۲۰، حداکثر ۱۰۰)
//
// جستجو و صفحه‌بندی سمت سرور انجام می‌شود؛ قبلاً کل کلاس‌ها یک‌جا
// به کلاینت فرستاده می‌شد و فیلتر فقط در مرورگر انجام می‌شد که با
// رشد تعداد کلاس‌ها/شاگردها کند می‌شود.
// ======================================================

export async function GET(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { searchParams } = new URL(request.url);

    const archived = searchParams.get("archived") === "true";
    const search = (searchParams.get("search") || "").trim();

    // صفحه‌بندی فقط وقتی فعال می‌شود که صراحتاً پارامتر page ارسال
    // شده باشد. چند صفحه‌ی دیگر (assessments, reports/payments,
    // schedules) بدون این پارامتر صدا می‌زنند و انتظار آرایه‌ی کامل
    // کلاس‌ها را دارند؛ برای حفظ سازگاری با آن‌ها، در نبود page همان
    // رفتار قبلی (بدون صفحه‌بندی) حفظ شده است.
    const paginationRequested = searchParams.has("page");
    const page = parsePageParam(searchParams.get("page"));
    const pageSize = parsePageSizeParam(searchParams.get("pageSize"));

    const where = {
      isActive: !archived,
      ...(search
        ? {
            OR: [
              { title: { contains: search, mode: "insensitive" } },
              {
                coach: {
                  OR: [
                    { firstname: { contains: search, mode: "insensitive" } },
                    { lastname: { contains: search, mode: "insensitive" } },
                  ],
                },
              },
            ],
          }
        : {}),
    };

    const classInclude = {
      coach: true,

      enrollments: {
        include: { member: true },
      },

      // فقط برنامه‌های متعلق به خود Class (GROUP)
      // اینجا MemberSchedule قرار نمی‌گیرد.
      schedules: {
        orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
      },

      _count: {
        select: { enrollments: true },
      },
    };

    const [total, classes] = await Promise.all([
      prisma.class.count({ where }),
      prisma.class.findMany({
        where,
        include: classInclude,
        orderBy: { id: "desc" },
        ...(paginationRequested
          ? { skip: (page - 1) * pageSize, take: pageSize }
          : {}),
      }),
    ]);

    const classIds = classes.map((item) => item.id);
    const activeTuitionClassIds = await getActiveTuitionClassIds(
      prisma,
      classIds
    );

    const items = enrichClassesWithTuitionFlags(
      classes,
      activeTuitionClassIds
    );

    if (!paginationRequested) {
      // سازگار با نسخه‌ی قبلی: آرایه‌ی خام همه‌ی کلاس‌های منطبق.
      return apiSuccess(items);
    }

    return apiSuccess({
      items,
      page,
      pageSize,
      total,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  } catch (error) {
    return handleApiError(
      error,
      "خطا در دریافت لیست کلاس‌ها",
      "GET /api/classes error:"
    );
  }
}

// ======================================================
// POST /api/classes
//
// ساخت کلاس جدید
//
// نکته مهم:
// برنامه هفتگی در این مرحله ساخته نمی‌شود.
//
// GROUP        → برنامه بعداً در جزئیات کلاس
// PRIVATE      → برنامه بعداً هنگام تخصیص شاگرد
// SEMI_PRIVATE → برنامه بعداً هنگام تخصیص شاگرد
// ======================================================

export async function POST(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const data = await request.json();
    const { title, coachId, type, tuitionAmount, totalSessions } = data;

    const normalizedTitle = normalizeTitle(title);

    if (!normalizedTitle) {
      return apiError("عنوان کلاس الزامی است.", 400);
    }

    const parsedCoachId = parsePositiveInt(coachId);

    if (!parsedCoachId) {
      return apiError("مربی انتخاب‌شده معتبر نیست.", 400);
    }

    const coach = await prisma.coach.findUnique({
      where: { id: parsedCoachId },
      select: { id: true },
    });

    if (!coach) {
      return apiError("مربی انتخاب‌شده پیدا نشد.", 404);
    }

    const classType = normalizeClassType(type);

    if (!classType) {
      return apiError("نوع کلاس معتبر نیست.", 400);
    }

    const parsedTuitionAmount = parseTuitionAmount(tuitionAmount);

    if (!parsedTuitionAmount) {
      return apiError("مبلغ شهریه کلاس باید بیشتر از صفر باشد.", 400);
    }

    const parsedTotalSessions = parsePositiveInt(totalSessions);

    if (!parsedTotalSessions) {
      return apiError("تعداد جلسات کلاس معتبر نیست.", 400);
    }

    // عمداً: schedules, startDate, firstSession در این مرحله
    // استفاده نمی‌شوند؛ برنامه زمانی در صفحه جزئیات کلاس مدیریت
    // خواهد شد.
    const newClass = await prisma.class.create({
      data: {
        title: normalizedTitle,
        coachId: parsedCoachId,
        type: classType,
        tuitionAmount: parsedTuitionAmount,
        totalSessions: parsedTotalSessions,
        isActive: true,
      },
      include: {
        coach: true,
        schedules: {
          orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
        },
      },
    });

    return apiSuccess(newClass, 201);
  } catch (error) {
    return handleApiError(
      error,
      "خطا در ایجاد کلاس",
      "POST /api/classes error:"
    );
  }
}
