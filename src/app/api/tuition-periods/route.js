import { NextResponse } from "next/server";
import prisma from "../../../lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

// گرفتن بازه‌های شهریه (با امکان فیلتر بر اساس شاگرد و فعال بودن)
export async function GET(req) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { searchParams } = new URL(req.url);

    const memberIdParam = searchParams.get("memberId");
    const activeOnlyParam = searchParams.get("activeOnly");

    const where = {};

    if (memberIdParam) {
      const memberId = Number(memberIdParam);

      if (!Number.isInteger(memberId) || memberId <= 0) {
        return NextResponse.json(
          { error: "memberId معتبر نیست." },
          { status: 400 }
        );
      }

      where.memberId = memberId;
    }

    // به‌صورت پیش‌فرض فقط دوره‌های فعال برگردانده می‌شود، مگر اینکه
    // صراحتاً activeOnly=false ارسال شده باشد.
    if (activeOnlyParam !== "false") {
      where.isActive = true;
    }

    const periods = await prisma.tuitionPeriod.findMany({
      where,
      include: {
        member: {
          select: {
            firstname: true,
            lastname: true,
          },
        },
        tuition: {
          include: {
            class: {
              select: {
                id: true,
                title: true,
              },
            },
          },
        },
        class: {
          select: {
            id: true,
            title: true,
          },
        },
      },
      orderBy: {
        startDate: "desc",
      },
    });

    return NextResponse.json(periods);
  } catch (error) {
    console.error("GET /tuition-periods error:", error);

    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    );
  }
}

// ساخت دستی بازه شهریه
export async function POST(req) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const data = await req.json();

    const memberId = Number(data?.memberId);
    const tuitionId = Number(data?.tuitionId);

    // اعتبارسنجی IDها
    if (
      !Number.isInteger(memberId) ||
      memberId <= 0 ||
      !Number.isInteger(tuitionId) ||
      tuitionId <= 0
    ) {
      return NextResponse.json(
        { error: "memberId و tuitionId معتبر نیستند." },
        { status: 400 }
      );
    }

    // بررسی وجود شاگرد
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
        { error: "شاگرد پیدا نشد." },
        { status: 404 }
      );
    }

    // بررسی وجود پرداخت
    const tuition = await prisma.tuition.findUnique({
      where: {
        id: tuitionId,
      },
      select: {
        id: true,
        memberId: true,
        deletedAt: true,
      },
    });

    if (!tuition) {
      return NextResponse.json(
        { error: "پرداخت پیدا نشد." },
        { status: 404 }
      );
    }

    // پرداخت حذف‌شده نباید بتواند بازه شهریه بسازد
    if (tuition.deletedAt) {
      return NextResponse.json(
        {
          error:
            "برای پرداخت حذف‌شده امکان ساخت بازه شهریه وجود ندارد.",
        },
        { status: 409 }
      );
    }

    // پرداخت باید متعلق به همان شاگرد باشد
    if (tuition.memberId !== memberId) {
      return NextResponse.json(
        {
          error:
            "این پرداخت متعلق به شاگردی انتخاب‌شده نیست.",
        },
        { status: 400 }
      );
    }

    // تاریخ شروع
    const startDate = data?.startDate
      ? new Date(data.startDate)
      : new Date();

    if (Number.isNaN(startDate.getTime())) {
      return NextResponse.json(
        { error: "تاریخ شروع معتبر نیست." },
        { status: 400 }
      );
    }

    // تعداد جلسات
    const totalSessions =
      data?.totalSessions === undefined ||
      data?.totalSessions === null ||
      data?.totalSessions === ""
        ? 4
        : Number(data.totalSessions);

    // جلوگیری از مقدار غیرعددی، اعشاری، منفی، صفر
    // و مقدار بسیار بزرگ
    if (
      !Number.isInteger(totalSessions) ||
      totalSessions <= 0 ||
      totalSessions > 100
    ) {
      return NextResponse.json(
        {
          error:
            "تعداد جلسات باید یک عدد صحیح بین 1 تا 100 باشد.",
        },
        { status: 400 }
      );
    }

    // پایان بازه
    const endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + 2);

    if (
      Number.isNaN(endDate.getTime()) ||
      endDate <= startDate
    ) {
      return NextResponse.json(
        { error: "بازه زمانی شهریه معتبر نیست." },
        { status: 400 }
      );
    }

    // ایجاد بازه شهریه
    const newPeriod = await prisma.tuitionPeriod.create({
      data: {
        memberId,
        tuitionId,
        startDate,
        endDate,
        totalSessions,
        usedSessions: 0,
        isActive: true,
      },
    });

    return NextResponse.json(newPeriod, {
      status: 201,
    });
  } catch (error) {
    console.error("POST /tuition-periods error:", error);

    return NextResponse.json(
      { error: "خطای سرور" },
      { status: 500 }
    );
  }
}
