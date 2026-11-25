import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

// ==========================================================
// POST /api/tuition-installments/[id]/pay
//
// ثبت «قسط دوم» شهریه. [id] شناسه‌ی طرح قسطی (TuitionInstallmentPlan) است.
// body: { paymentMethod: "CASH" | "POS" | "ONLINE", note? }
//
// نتیجه: یک پرداخت جدید (Tuition با installmentNo = 2) که
//  • مبلغ، سهم مربی و تخفیفِ قسط دوم را از «تصویر لحظه‌ی ثبتِ قسط اول» می‌گیرد
//    (تغییر بعدیِ قانون سهم روی آن اثر ندارد)
//  • دوره‌ی جدید نمی‌سازد (دوره‌ی قسط اول همان‌طور می‌ماند)
//  • طرح را COMPLETED می‌کند؛ اگر حضور به‌خاطر قسط معوق بسته بود، خودبه‌خود باز می‌شود
// ==========================================================

const PAYMENT_METHODS = ["CASH", "POS", "ONLINE"];

function fail(status, userMessage) {
  const err = new Error(userMessage);
  err.status = status;
  err.userMessage = userMessage;
  return err;
}

export async function POST(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { id } = await params;
    const planId = Number(id);
    if (!Number.isInteger(planId) || planId <= 0) {
      return NextResponse.json({ error: "شناسه طرح قسطی معتبر نیست." }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    const paymentMethod = PAYMENT_METHODS.includes(body?.paymentMethod) ? body.paymentMethod : "CASH";
    const note = typeof body?.note === "string" && body.note.trim() ? body.note.trim() : null;

    const result = await prisma.$transaction(
      async (tx) => {
        const plan = await tx.tuitionInstallmentPlan.findUnique({ where: { id: planId } });

        if (!plan) throw fail(404, "طرح قسطی پیدا نشد.");
        if (plan.status === "COMPLETED") throw fail(409, "قسط دوم این شهریه قبلاً پرداخت شده است.");
        if (plan.status === "CANCELLED") throw fail(409, "این طرح قسطی لغو شده است.");

        // قفل منطقی: فقط یک درخواست می‌تواند طرح را از ACTIVE به COMPLETED ببرد
        const claimed = await tx.tuitionInstallmentPlan.updateMany({
          where: { id: plan.id, status: "ACTIVE" },
          data: { status: "COMPLETED", settledAt: new Date() },
        });
        if (claimed.count !== 1) throw fail(409, "قسط دوم همزمان توسط درخواست دیگری ثبت شد.");

        const paidAt = new Date();

        const tuition = await tx.tuition.create({
          data: {
            memberId: plan.memberId,
            classId: plan.classId,
            coachId: plan.coachId,
            amount: plan.secondAmount,
            discountCodeId: plan.discountCodeId,
            discountAmount: plan.secondDiscountAmount,
            discountCoachAmount: plan.secondDiscountCoachAmount,
            paidAt,
            paymentMethod,
            note,
            installmentPlanId: plan.id,
            installmentNo: 2,
          },
        });

        await tx.tuitionItem.create({
          data: {
            tuitionId: tuition.id,
            type: "CLASS",
            amount: plan.secondAmount,
            sharePercent: plan.secondSharePercent,
            coachShareAmount: plan.secondCoachShare,
          },
        });

        return { tuition, planId: plan.id };
      },
      { isolationLevel: "Serializable" }
    );

    return NextResponse.json(
      { success: true, message: "قسط دوم شهریه ثبت شد.", ...result },
      { status: 201 }
    );
  } catch (error) {
    if (error?.userMessage) {
      return NextResponse.json({ error: error.userMessage }, { status: error.status || 400 });
    }
    if (error?.code === "P2034") {
      return NextResponse.json(
        { error: "همزمان عملیات دیگری روی این طرح انجام شده است. لطفاً دوباره تلاش کنید." },
        { status: 409 }
      );
    }
    console.error("POST /api/tuition-installments/[id]/pay error:", error);
    return NextResponse.json({ error: "خطا در ثبت قسط دوم" }, { status: 500 });
  }
}
