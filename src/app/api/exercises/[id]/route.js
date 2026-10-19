import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

const MUSCLE_GROUPS = [
  "CHEST",
  "BACK",
  "SHOULDERS",
  "BICEPS",
  "TRICEPS",
  "FOREARMS",
  "ABS",
  "LEGS",
  "GLUTES",
  "CALVES",
  "CARDIO",
  "FULL_BODY",
  "OTHER",
];

/* =========================================================
PUT
ویرایش یک حرکت در بانک حرکات
body: { name, muscleGroup }
========================================================= */

export async function PUT(request, { params }) {
  const auth = await requireAuth(["ADMIN", "COACH"]);
  if (auth.response) return auth.response;

  const id = Number((await params)?.id);

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json(
      { error: "شناسه حرکت معتبر نیست." },
      { status: 400 }
    );
  }

  try {
    const body = await request.json();
    const name = String(body?.name ?? "").trim();
    const muscleGroup = MUSCLE_GROUPS.includes(body?.muscleGroup)
      ? body.muscleGroup
      : "OTHER";

    if (!name) {
      return NextResponse.json(
        { error: "نام حرکت الزامی است." },
        { status: 400 }
      );
    }

    const current = await prisma.exercise.findUnique({
      where: { id },
      select: { id: true, createdById: true },
    });

    if (!current) {
      return NextResponse.json(
        { error: "حرکت موردنظر پیدا نشد." },
        { status: 404 }
      );
    }

    // مربی فقط حرکت‌هایی را که خودش ساخته می‌تواند ویرایش/حذف کند (بانک حرکات مشترک است).
    if (auth.user.role === "COACH" && current.createdById !== Number(auth.user.id)) {
      return NextResponse.json(
        { error: "فقط حرکت‌هایی که خودتان ساخته‌اید قابل ویرایش یا حذف است." },
        { status: 403 }
      );
    }

    const duplicate = await prisma.exercise.findUnique({
      where: { name },
      select: { id: true },
    });

    if (duplicate && duplicate.id !== id) {
      return NextResponse.json(
        { error: "حرکتی با همین نام قبلاً در بانک ثبت شده است." },
        { status: 409 }
      );
    }

    const exercise = await prisma.exercise.update({
      where: { id },
      data: { name, muscleGroup },
      select: { id: true, name: true, muscleGroup: true },
    });

    return NextResponse.json(exercise);
  } catch (error) {
    console.error("PUT /api/exercises/[id] error:", error);
    return NextResponse.json(
      { error: "خطا در ویرایش حرکت." },
      { status: 500 }
    );
  }
}

/* =========================================================
DELETE
حذف یک حرکت از بانک حرکات
حرکت‌هایی که قبلاً در برنامه‌های تمرینی استفاده شده‌اند حذف نمی‌شوند،
فقط ارتباطشان با بانک قطع می‌شود (نام و جزئیات آن‌ها دست‌نخورده می‌ماند).
========================================================= */

export async function DELETE(request, { params }) {
  const auth = await requireAuth(["ADMIN", "COACH"]);
  if (auth.response) return auth.response;

  const id = Number((await params)?.id);

  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json(
      { error: "شناسه حرکت معتبر نیست." },
      { status: 400 }
    );
  }

  try {
    const current = await prisma.exercise.findUnique({
      where: { id },
      select: { id: true, createdById: true },
    });

    if (!current) {
      return NextResponse.json(
        { error: "حرکت موردنظر پیدا نشد." },
        { status: 404 }
      );
    }

    // مربی فقط حرکت‌هایی را که خودش ساخته می‌تواند ویرایش/حذف کند (بانک حرکات مشترک است).
    if (auth.user.role === "COACH" && current.createdById !== Number(auth.user.id)) {
      return NextResponse.json(
        { error: "فقط حرکت‌هایی که خودتان ساخته‌اید قابل ویرایش یا حذف است." },
        { status: 403 }
      );
    }

    await prisma.exercise.delete({ where: { id } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("DELETE /api/exercises/[id] error:", error);
    return NextResponse.json(
      { error: "خطا در حذف حرکت." },
      { status: 500 }
    );
  }
}
