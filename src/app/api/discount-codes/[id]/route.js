import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

// PATCH /api/discount-codes/[id] — فعال/غیرفعال کردن (فقط ADMIN)
// body: { isActive: boolean }
export async function PATCH(request, { params }) {
  const __auth = await requireAuth(["ADMIN"]);
  if (__auth.response) return __auth.response;

  try {
    const { id } = await params;
    const codeId = Number(id);
    if (!Number.isInteger(codeId) || codeId <= 0) {
      return NextResponse.json({ error: "شناسه نامعتبر است." }, { status: 400 });
    }

    const body = await request.json().catch(() => ({}));
    if (typeof body.isActive !== "boolean") {
      return NextResponse.json({ error: "مقدار isActive باید true یا false باشد." }, { status: 400 });
    }

    const updated = await prisma.discountCode.update({
      where: { id: codeId },
      data: { isActive: body.isActive },
    });

    return NextResponse.json({ code: { ...updated, value: Number(updated.value) } });
  } catch (error) {
    if (error?.code === "P2025") {
      return NextResponse.json({ error: "کد تخفیف پیدا نشد." }, { status: 404 });
    }
    console.error("PATCH /api/discount-codes/[id] error:", error);
    return NextResponse.json({ error: "خطا در به‌روزرسانی کد." }, { status: 500 });
  }
}

// DELETE /api/discount-codes/[id] — فقط کدی که هرگز استفاده نشده حذف می‌شود
export async function DELETE(_request, { params }) {
  const __auth = await requireAuth(["ADMIN"]);
  if (__auth.response) return __auth.response;

  try {
    const { id } = await params;
    const codeId = Number(id);
    if (!Number.isInteger(codeId) || codeId <= 0) {
      return NextResponse.json({ error: "شناسه نامعتبر است." }, { status: 400 });
    }

    const existing = await prisma.discountCode.findUnique({
      where: { id: codeId },
      include: { _count: { select: { tuitions: true } } },
    });

    if (!existing) {
      return NextResponse.json({ error: "کد تخفیف پیدا نشد." }, { status: 404 });
    }

    if (existing._count.tuitions > 0) {
      return NextResponse.json(
        { error: "این کد در پرداخت‌ها استفاده شده و قابل حذف نیست؛ آن را غیرفعال کنید." },
        { status: 409 }
      );
    }

    await prisma.discountCode.delete({ where: { id: codeId } });
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/discount-codes/[id] error:", error);
    return NextResponse.json({ error: "خطا در حذف کد." }, { status: 500 });
  }
}
