import { detectStaleCalc } from "@/lib/energy/staleCalc";
import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { resolveCoachScope, coachPeriodScope } from "@/lib/auth/coachGuard";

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


/**
 * مربی فقط به اندازه‌گیری‌های دوره‌های کلاس‌های خودش دسترسی دارد.
 * برای غیرمالک 404 برمی‌گردد تا وجود رکورد لو نرود.
 */
async function denyCoachIfNotOwner(auth, id) {
  const scope = await resolveCoachScope(auth.user);
  if (scope.response) return scope.response;
  if (!scope.coachId) return null;

  const owned = await prisma.memberBodyMeasurement.findFirst({
    where: { id, tuitionPeriod: coachPeriodScope(scope.coachId) },
    select: { id: true },
  });

  return owned
    ? null
    : NextResponse.json(
        { error: "اندازه‌گیری موردنظر پیدا نشد." },
        { status: 404 }
      );
}

// مربی نباید کدملی شاگرد را ببیند.
function sanitizeForRole(auth, measurement) {
  if (auth.user.role === "COACH" && measurement?.member) {
    const { nationalCode, ...safeMember } = measurement.member;
    return { ...measurement, member: safeMember };
  }
  return measurement;
}

export async function GET(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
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

    const denied = await denyCoachIfNotOwner(__auth, id);
    if (denied) return denied;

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

    return NextResponse.json(sanitizeForRole(__auth, measurement));
  } catch (error) {
    console.error("GET BODY MEASUREMENT ERROR:", error);

    return NextResponse.json(
      { error: "خطا در دریافت اندازه‌گیری." },
      { status: 500 }
    );
  }
}

export async function PATCH(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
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

    const denied = await denyCoachIfNotOwner(__auth, id);
    if (denied) return denied;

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

    // ویرایش وزن/چربی → عددهای محاسبه‌گرِ قدیمی پاک می‌شوند (مبنای انتخاب‌شده می‌ماند)
    const stale = detectStaleCalc(existing, data);

    const measurement = await prisma.memberBodyMeasurement.update({
      where: { id },
      data: { ...data, ...(stale.calcReset ?? {}) },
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

    return NextResponse.json(sanitizeForRole(__auth, measurement));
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
