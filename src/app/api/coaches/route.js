import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { parseCoachFinance, serializeCoachFinance } from "@/lib/tuitionShare";

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function integerOrNull(value) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isInteger(number) ? number : null;
}

export async function GET() {
  const authResult = await requireAuth(["ADMIN", "RECEPTION"]);
  if (authResult.response) return authResult.response;

  try {
    const coaches = await prisma.coach.findMany({
      orderBy: [{ firstname: "asc" }, { lastname: "asc" }],
      select: {
        id: true,
        firstname: true,
        lastname: true,
        nationalCode: true,
        phone: true,
        education: true,
        fieldOfStudy: true,
        specialization: true,
        teachingYears: true,
        birthDay: true,
        address: true,
        bio: true,
        image: true,
        classShareType: true,
        classShareValue: true,
        planShareType: true,
        planShareValue: true,
        workoutPlanPrice: true,
        nutritionPlanPrice: true,
      },
    });

    return NextResponse.json({ coaches: coaches.map(serializeCoachFinance) });
  } catch (error) {
    console.error("GET /api/coaches error:", error);
    return NextResponse.json({ error: "خطا در دریافت فهرست مربی‌ها." }, { status: 500 });
  }
}

export async function POST(request) {
  const authResult = await requireAuth(["ADMIN", "RECEPTION"]);
  if (authResult.response) return authResult.response;

  try {
    const body = await request.json();

    const firstname = String(body.firstname || "").trim();
    const lastname = String(body.lastname || "").trim();
    const nationalCode = String(body.nationalCode || "").trim();
    const phone = String(body.phone || "").trim();

    if (!firstname || !lastname) {
      return NextResponse.json({ error: "نام و نام خانوادگی الزامی است." }, { status: 400 });
    }

    if (!nationalCode) {
      return NextResponse.json({ error: "کد ملی الزامی است." }, { status: 400 });
    }

    if (!phone) {
      return NextResponse.json({ error: "شماره موبایل الزامی است." }, { status: 400 });
    }

    const birthDay = parseDate(body.birthDay);
    if (body.birthDay && !birthDay) {
      return NextResponse.json({ error: "تاریخ تولد نامعتبر است." }, { status: 400 });
    }

    const teachingYears = integerOrNull(body.teachingYears);
    if (body.teachingYears !== "" && body.teachingYears !== null && body.teachingYears !== undefined) {
      if (teachingYears === null || teachingYears < 0) {
        return NextResponse.json({ error: "سابقه مربیگری نامعتبر است." }, { status: 400 });
      }
    }

    const finance = parseCoachFinance(body);
    if (finance.error) {
      return NextResponse.json({ error: finance.error }, { status: 400 });
    }

    const coach = await prisma.coach.create({
      data: {
        firstname,
        lastname,
        nationalCode,
        phone,
        education: body.education ? String(body.education).trim() : null,
        fieldOfStudy: body.fieldOfStudy ? String(body.fieldOfStudy).trim() : null,
        specialization: body.specialization ? String(body.specialization).trim() : null,
        teachingYears,
        birthDay,
        address: body.address ? String(body.address).trim() : null,
        bio: body.bio ? String(body.bio).trim() : null,
        image: body.image ? String(body.image).trim() : null,
        ...finance.data,
      },
    });

    return NextResponse.json(serializeCoachFinance(coach), { status: 201 });
  } catch (error) {
    console.error("POST /api/coaches error:", error);

    if (error?.code === "P2002") {
      return NextResponse.json({ error: "این کد ملی قبلاً برای یک مربی ثبت شده است." }, { status: 409 });
    }

    return NextResponse.json({ error: "خطا در ثبت اطلاعات مربی." }, { status: 500 });
  }
}
