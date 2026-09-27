import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

function nullableNumber(value) {
  if (value === undefined || value === null || value === "") {
    return null;
  }

  const number = Number(value);

  return Number.isFinite(number) ? number : null;
}

// GET /api/body-measurements?memberId=3
export async function GET(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);

  if (__auth.response) {
    return __auth.response;
  }

  try {
    const { searchParams } = new URL(request.url);
    const memberIdParam = searchParams.get("memberId");

    const memberId = Number(memberIdParam);

    if (!Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json(
        {
          error: "شناسه شاگرد نامعتبر است.",
        },
        {
          status: 400,
        }
      );
    }

    const member = await prisma.member.findUnique({
      where: {
        id: memberId,
      },
      select: {
        id: true,
        firstname: true,
        lastname: true,
        height: true,
      },
    });

    if (!member) {
      return NextResponse.json(
        {
          error: "شاگرد موردنظر پیدا نشد.",
        },
        {
          status: 404,
        }
      );
    }

    const measurements =
      await prisma.memberBodyMeasurement.findMany({
        where: {
          memberId,
        },
        orderBy: {
          createdAt: "desc",
        },
        include: {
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

    return NextResponse.json({
      member,
      measurements,
    });
  } catch (error) {
    console.error(
      "GET BODY MEASUREMENTS ERROR:",
      error
    );

    return NextResponse.json(
      {
        error: "خطا در دریافت اندازه‌گیری‌های شاگرد.",
      },
      {
        status: 500,
      }
    );
  }
}

// POST /api/body-measurements
export async function POST(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);

  if (__auth.response) {
    return __auth.response;
  }

  try {
    const body = await request.json();

    const memberId = Number(body.memberId);
    const tuitionPeriodId = Number(body.tuitionPeriodId);

    if (!Number.isInteger(memberId) || memberId <= 0) {
      return NextResponse.json(
        {
          error: "شناسه شاگرد نامعتبر است.",
        },
        {
          status: 400,
        }
      );
    }

    if (
      !Number.isInteger(tuitionPeriodId) ||
      tuitionPeriodId <= 0
    ) {
      return NextResponse.json(
        {
          error: "شناسه دوره عضویت نامعتبر است.",
        },
        {
          status: 400,
        }
      );
    }

    const member = await prisma.member.findUnique({
      where: {
        id: memberId,
      },
      select: {
        id: true,
      },
    });

    if (!member) {
      return NextResponse.json(
        {
          error: "شاگرد موردنظر پیدا نشد.",
        },
        {
          status: 404,
        }
      );
    }

    const tuitionPeriod =
      await prisma.tuitionPeriod.findUnique({
        where: {
          id: tuitionPeriodId,
        },
        select: {
          id: true,
          memberId: true,
        },
      });

    if (!tuitionPeriod) {
      return NextResponse.json(
        {
          error: "دوره عضویت موردنظر پیدا نشد.",
        },
        {
          status: 404,
        }
      );
    }

    if (tuitionPeriod.memberId !== memberId) {
      return NextResponse.json(
        {
          error: "این دوره متعلق به این شاگرد نیست.",
        },
        {
          status: 400,
        }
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

    const measurement =
      await prisma.memberBodyMeasurement.upsert({
        where: {
          memberId_tuitionPeriodId: {
            memberId,
            tuitionPeriodId,
          },
        },

        update: data,

        create: {
          memberId,
          tuitionPeriodId,
          ...data,
        },

        include: {
          member: {
            select: {
              id: true,
              firstname: true,
              lastname: true,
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

    return NextResponse.json(
      measurement,
      {
        status: 201,
      }
    );
  } catch (error) {
    console.error(
      "POST BODY MEASUREMENT ERROR:",
      error
    );

    return NextResponse.json(
      {
        error: "خطا در ثبت اندازه‌گیری.",
      },
      {
        status: 500,
      }
    );
  }
}
