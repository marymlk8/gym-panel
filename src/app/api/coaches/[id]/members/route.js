import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

const DEFAULT_PAGE_SIZE = 10;
const MAX_PAGE_SIZE = 50;

export async function GET(request, { params }) {
  try {
    const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
    if (__auth.response) return __auth.response;

    const resolvedParams = await params;
    const coachId = Number(resolvedParams?.id);

    if (!Number.isInteger(coachId) || coachId <= 0) {
      return apiError("شناسه مربی نامعتبر است.", 400);
    }

    const { searchParams } = new URL(request.url);

    const requestedPage = Number(searchParams.get("page") || 1);
    const requestedPageSize = Number(
      searchParams.get("pageSize") || DEFAULT_PAGE_SIZE
    );

    const page =
      Number.isInteger(requestedPage) && requestedPage > 0
        ? requestedPage
        : 1;

    const pageSize =
      Number.isInteger(requestedPageSize) &&
      requestedPageSize > 0 &&
      requestedPageSize <= MAX_PAGE_SIZE
        ? requestedPageSize
        : DEFAULT_PAGE_SIZE;

    // بررسی وجود مربی
    const coach = await prisma.coach.findUnique({
      where: { id: coachId },
      select: {
        id: true,
      },
    });

    if (!coach) {
      return apiError("مربی مورد نظر یافت نشد.", 404);
    }

    /*
     * ابتدا شاگردان یکتا را بر اساس memberId گروه‌بندی می‌کنیم.
     *
     * _max.createdAt مشخص می‌کند آخرین enrollment هر شاگرد
     * چه زمانی بوده تا بتوانیم شاگردان را بر اساس جدیدترین
     * عضویت مرتب کنیم.
     */
    const groupedMembers = await prisma.enrollment.groupBy({
      by: ["memberId"],
      where: {
        isActive: true,
        class: {
          coachId,
          isActive: true,
        },
      },
      _max: {
        createdAt: true,
      },
      orderBy: {
        _max: {
          createdAt: "desc",
        },
      },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });

    // تعداد کل شاگردان یکتا
    const totalGroupedMembers = await prisma.enrollment.groupBy({
      by: ["memberId"],
      where: {
        isActive: true,
        class: {
          coachId,
          isActive: true,
        },
      },
    });

    const total = totalGroupedMembers.length;

    const totalPages = Math.ceil(total / pageSize);

    /*
     * اطلاعات کامل شاگردان همین صفحه را می‌گیریم.
     */
    const memberIds = groupedMembers.map((item) => item.memberId);

    if (memberIds.length === 0) {
      return apiSuccess({
        members: [],
        pagination: {
          page,
          pageSize,
          total,
          totalPages,
          hasNextPage: false,
          hasPreviousPage: page > 1,
        },
      });
    }

    const members = await prisma.member.findMany({
      where: {
        id: {
          in: memberIds,
        },
      },
      select: {
        id: true,
        firstname: true,
        lastname: true,
        phone: true,
        level: true,
      },
    });

    /*
     * اطلاعات کلاس‌های فعال همین مربی که هر شاگرد در آن‌ها
     * enrollment فعال دارد.
     */
    const enrollments = await prisma.enrollment.findMany({
      where: {
        memberId: {
          in: memberIds,
        },
        isActive: true,
        class: {
          coachId,
          isActive: true,
        },
      },
      select: {
        memberId: true,
        createdAt: true,
        class: {
          select: {
            id: true,
            title: true,
          },
        },
      },
      orderBy: {
        createdAt: "desc",
      },
    });

    const enrollmentsByMember = new Map();

    for (const enrollment of enrollments) {
      if (!enrollmentsByMember.has(enrollment.memberId)) {
        enrollmentsByMember.set(enrollment.memberId, {
          classes: [],
          enrolledAt: enrollment.createdAt,
        });
      }

      const memberData = enrollmentsByMember.get(enrollment.memberId);

      memberData.classes.push({
        id: enrollment.class.id,
        title: enrollment.class.title,
      });

      if (
        !memberData.enrolledAt ||
        enrollment.createdAt > memberData.enrolledAt
      ) {
        memberData.enrolledAt = enrollment.createdAt;
      }
    }

    /*
     * ترتیب اعضا را همان ترتیب Pagination حفظ می‌کنیم.
     */
    const memberMap = new Map(
      members.map((member) => [member.id, member])
    );

    const result = memberIds
      .map((memberId) => {
        const member = memberMap.get(memberId);

        if (!member) return null;

        const enrollmentData = enrollmentsByMember.get(memberId);

        return {
          ...member,
          classes: enrollmentData?.classes || [],
          enrolledAt: enrollmentData?.enrolledAt || null,
        };
      })
      .filter(Boolean);

    return apiSuccess({
      members: result,
      pagination: {
        page,
        pageSize,
        total,
        totalPages,
        hasNextPage: page < totalPages,
        hasPreviousPage: page > 1,
      },
    });
  } catch (error) {
    return handleApiError(
      error,
      "خطا در دریافت شاگردان مربی.",
      "Coach Members GET Error"
    );
  }
}
