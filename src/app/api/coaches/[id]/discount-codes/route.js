import { apiSuccess, apiError, handleApiError } from "@/lib/api/response";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

export async function GET(request, { params }) {
  try {
    await requireAuth(["ADMIN", "RECEPTION"]);

    const resolvedParams = await params;
    const coachId = Number(resolvedParams?.id);

    if (!Number.isInteger(coachId) || coachId <= 0) {
      return apiError("شناسه مربی نامعتبر است.", 400);
    }

    const coach = await prisma.coach.findUnique({
      where: { id: coachId },
      select: { id: true },
    });

    if (!coach) {
      return apiError("مربی مورد نظر یافت نشد.", 404);
    }

    const discountCodes = await prisma.discountCode.findMany({
      where: {
        coachId,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        code: true,
        type: true,
        value: true,
        bearer: true,
        coachSharePercent: true,
        isActive: true,
        expiresAt: true,
        maxUses: true,
        usedCount: true,
        createdAt: true,
      },
    });

    return apiSuccess({
      discountCodes: discountCodes.map((item) => ({
        ...item,
        value: Number(item.value),
      })),
    });
  } catch (error) {
    return handleApiError(
      error,
      "خطا در دریافت کدهای تخفیف مربی.",
      "Coach Discount Codes GET Error"
    );
  }
}
