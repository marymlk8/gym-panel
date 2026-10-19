// GET /api/tuitions/[id]/audit
// ردپای مالی یک پرداخت: ویرایش‌ها و حذف (چه کسی، کی، مقدار قبلی و جدید). فقط ADMIN.
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { apiError, apiSuccess, handleApiError } from "@/lib/api/response";

export async function GET(_request, { params }) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const tuitionId = Number((await params).id);
    if (!Number.isInteger(tuitionId) || tuitionId <= 0) {
      return apiError("شناسه پرداخت معتبر نیست.", 400);
    }

    const tuition = await prisma.tuition.findUnique({
      where: { id: tuitionId },
      select: {
        id: true,
        amount: true,
        paymentMethod: true,
        deletedAt: true,
        deletedBy: { select: { id: true, username: true } },
      },
    });
    if (!tuition) return apiError("پرداخت پیدا نشد.", 404);

    const logs = await prisma.tuitionAuditLog.findMany({
      where: { tuitionId },
      orderBy: { id: "desc" },
      include: { user: { select: { id: true, username: true } } },
    });

    return apiSuccess({
      tuition: {
        id: tuition.id,
        amount: Number(tuition.amount),
        paymentMethod: tuition.paymentMethod,
        deletedAt: tuition.deletedAt,
        deletedBy: tuition.deletedBy,
      },
      logs: logs.map((l) => ({
        id: l.id,
        action: l.action,
        at: l.createdAt,
        user: l.user, // null = کاربر بعداً حذف شده
        fromPaymentMethod: l.fromPaymentMethod,
        toPaymentMethod: l.toPaymentMethod,
        fromNote: l.fromNote,
        toNote: l.toNote,
        amount: Number(l.amount),
      })),
    });
  } catch (error) {
    return handleApiError(error, "خطا در دریافت ردپای پرداخت.", "GET tuition audit error:");
  }
}
