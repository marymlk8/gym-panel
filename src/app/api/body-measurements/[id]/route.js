import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

function getId(params) {
  const id = Number(params?.id);

  return Number.isInteger(id) && id > 0 ? id : null;
}

function nullableNumber(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

export async function GET(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const resolvedParams = await params;
    const id = getId(resolvedParams);

    if (!id) {
      return NextResponse.json(
        { error: "شناسه اندازه‌گیری نامعتبر است." },
        { status: 400 }
      );
    }

    const measurement = await prisma.memberBodyMeasurement.findUnique({
      where: { id },
      include: {
        member: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            phone: true,
            nationalCode: true,
            height: true,
          },
        },
        tuitionPeriod: {
          select: {
            id: true,
            startDate: true,
            endDate: true,
            totalSessions: true,
            usedSessions: true,
            isActive: true,
          },
        },
      },
    });

    if (!measurement) {
      return NextResponse.json(
        { error: "اندازه‌گیری موردنظر پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json(measurement);
  } catch (error) {
    console.error("GET BODY MEASUREMENT ERROR:", error);

    return NextResponse.json(
      { error: "خطا در دریافت اندازه‌گیری." },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const resolvedParams = await params;
    const id = getId(resolvedParams);

    if (!id) {
      return NextResponse.json(
        { error: "شناسه اندازه‌گیری نامعتبر است." },
        { status: 400 }
      );
    }

    const body = await request.json();

    const existing = await prisma.memberBodyMeasurement.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "اندازه‌گیری موردنظر پیدا نشد." },
        { status: 404 }
      );
    }

    const data = {
      weight: nullableNumber(body.weight),
      bodyFat: nullableNumber(body.bodyFat),
      bmi: nullableNumber(body.bmi),

      neck: nullableNumber(body.neck),
      shoulder: nullableNumber(body.shoulder),
      chest: nullableNumber(body.chest),

      armRight: nullableNumber(body.armRight),
      armLeft: nullableNumber(body.armLeft),

      forearmRight: nullableNumber(body.forearmRight),
      forearmLeft: nullableNumber(body.forearmLeft),

      wristRight: nullableNumber(body.wristRight),
      wristLeft: nullableNumber(body.wristLeft),

      waist: nullableNumber(body.waist),
      abdomen: nullableNumber(body.abdomen),
      hip: nullableNumber(body.hip),

      thighRight: nullableNumber(body.thighRight),
      thighLeft: nullableNumber(body.thighLeft),

      calfRight: nullableNumber(body.calfRight),
      calfLeft: nullableNumber(body.calfLeft),

      ankleRight: nullableNumber(body.ankleRight),
      ankleLeft: nullableNumber(body.ankleLeft),

      muscleMass: nullableNumber(body.muscleMass),
      fatMass: nullableNumber(body.fatMass),
      bodyWater: nullableNumber(body.bodyWater),

      note:
        body.note === undefined ||
        body.note === null ||
        body.note === ""
          ? null
          : String(body.note),
    };

    const measurement = await prisma.memberBodyMeasurement.update({
      where: { id },
      data,
      include: {
        member: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            phone: true,
            nationalCode: true,
            height: true,
          },
        },
        tuitionPeriod: {
          select: {
            id: true,
            startDate: true,
            endDate: true,
            totalSessions: true,
            usedSessions: true,
            isActive: true,
          },
        },
      },
    });

    return NextResponse.json(measurement);
  } catch (error) {
    console.error("PATCH BODY MEASUREMENT ERROR:", error);

    return NextResponse.json(
      { error: "خطا در ویرایش اندازه‌گیری." },
      { status: 500 }
    );
  }
}

export async function DELETE(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const resolvedParams = await params;
    const id = getId(resolvedParams);

    if (!id) {
      return NextResponse.json(
        { error: "شناسه اندازه‌گیری نامعتبر است." },
        { status: 400 }
      );
    }

    const existing = await prisma.memberBodyMeasurement.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "اندازه‌گیری موردنظر پیدا نشد." },
        { status: 404 }
      );
    }

    await prisma.memberBodyMeasurement.delete({
      where: { id },
    });

    return NextResponse.json({
      success: true,
      message: "اندازه‌گیری با موفقیت حذف شد.",
    });
  } catch (error) {
    console.error("DELETE BODY MEASUREMENT ERROR:", error);

    return NextResponse.json(
      { error: "خطا در حذف اندازه‌گیری." },
      { status: 500 }
    );
  }
}
