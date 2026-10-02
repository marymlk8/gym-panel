import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import moment from "moment-jalaali";
import { requireAuth } from "@/lib/auth/authGuard";

moment.loadPersian({ dialect: "persian-modern", usePersianDigits: false });

const EDUCATION_LEVELS = new Set([
  "STUDENT",
  "CURRENTLY_STUDYING",
  "DIPLOMA",
  "ASSOCIATE",
  "BACHELOR",
  "MASTER",
  "PHD",
]);

const LEVELS = new Set([
  "BEGINNER",
  "ELEMENTARY",
  "INTERMEDIATE",
  "UPPER_INTERMEDIATE",
  "ADVANCED",
  "PROFESSIONAL",
]);

const GENDERS = new Set(["MALE", "FEMALE"]);

const FITNESS_GOALS = new Set([
  "WEIGHT_LOSS",
  "MUSCLE_GAIN",
  "FAT_LOSS",
  "FITNESS",
  "STRENGTH",
  "ENDURANCE",
  "FLEXIBILITY",
  "REHABILITATION",
  "HEALTH",
  "OTHER",
]);

function normalizeEducationLevel(value) {
  if (!value) return "STUDENT";
  if (value === "MEMBER") return "STUDENT";
  return EDUCATION_LEVELS.has(value) ? value : null;
}

function normalizeTraits(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean).join(", ");
  }

  if (typeof value === "string") return value.trim() || null;
  return null;
}

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function numberOrNull(value) {
  if (value === "" || value === null || value === undefined) return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

export async function POST(request) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;

  try {
    const body = await request.json();

    const firstname = String(body.firstname || "").trim();
    const lastname = String(body.lastname || "").trim();
    const nationalCode = String(body.nationalCode || "").trim();
    const phone = String(body.phone || "").trim();

    if (!firstname || !lastname) {
      return NextResponse.json(
        { error: "نام و نام خانوادگی الزامی است." },
        { status: 400 }
      );
    }

    if (!nationalCode) {
      return NextResponse.json(
        { error: "کد ملی الزامی است." },
        { status: 400 }
      );
    }

    if (!phone) {
      return NextResponse.json(
        { error: "شماره تماس الزامی است." },
        { status: 400 }
      );
    }

    const educationLevel = normalizeEducationLevel(body.educationLevel ?? body.educationLevel);
    if (!educationLevel) {
      return NextResponse.json(
        { error: "مقطع تحصیلی نامعتبر است." },
        { status: 400 }
      );
    }

    const level = body.level || "BEGINNER";
    if (!LEVELS.has(level)) {
      return NextResponse.json(
        { error: "سطح شاگرد نامعتبر است." },
        { status: 400 }
      );
    }

    const gender = body.gender || null;
    if (gender && !GENDERS.has(gender)) {
      return NextResponse.json(
        { error: "جنسیت نامعتبر است." },
        { status: 400 }
      );
    }

    const fitnessGoal = body.fitnessGoal || null;
    if (fitnessGoal && !FITNESS_GOALS.has(fitnessGoal)) {
      return NextResponse.json(
        { error: "هدف ورزشی نامعتبر است." },
        { status: 400 }
      );
    }

    const birthDay = parseDate(body.birthDay ?? body.birthDay);
    if ((body.birthDay || body.birthDay) && !birthDay) {
      return NextResponse.json(
        { error: "تاریخ تولد نامعتبر است." },
        { status: 400 }
      );
    }

    const existing = await prisma.member.findUnique({
      where: { nationalCode },
      select: { id: true },
    });

    if (existing) {
      return NextResponse.json(
        { error: "این کد ملی قبلاً ثبت شده است." },
        { status: 409 }
      );
    }

    const member = await prisma.member.create({
      data: {
        firstname,
        lastname,
        fathername: body.fathername ? String(body.fathername).trim() : null,
        profileImage: body.profileImage || null,
        nationalCode,
        phone,
        emergencyPhone: body.emergencyPhone
          ? String(body.emergencyPhone).trim()
          : null,
        educationLevel,
        educationField: body.educationField
          ? String(body.educationField).trim()
          : null,
        level,
        address: body.address ? String(body.address).trim() : null,
        traits: normalizeTraits(body.traits),
        notes: body.notes ?? body.notes
          ? String(body.notes ?? body.notes).trim()
          : null,
        coachOpinion: body.coachOpinion ?? body.coachOpinion
          ? String(body.coachOpinion ?? body.coachOpinion).trim()
          : null,
        birthDay,
        gender,
        insuranceCode: body.insuranceCode
          ? String(body.insuranceCode).trim()
          : null,
        insuranceExpiryDate: parseDate(body.insuranceExpiryDate),
        initialWeight: numberOrNull(body.initialWeight),
        height: numberOrNull(body.height),
        bodyFat: numberOrNull(body.bodyFat),
        bmi: numberOrNull(body.bmi),
        medicalConditions: body.medicalConditions || null,
        medications: body.medications || null,
        physicalLimitations: body.physicalLimitations || null,
        correctiveExerciseNotes: body.correctiveExerciseNotes || null,
        fitnessGoal,
        fitnessGoalOther: fitnessGoal === "OTHER"
          ? String(body.fitnessGoalOther || "").trim() || null
          : null,
      },
    });

    return NextResponse.json(member, { status: 201 });
  } catch (error) {
    console.error("POST /api/members error:", error);

    if (error?.code === "P2002") {
      return NextResponse.json(
        { error: "این کد ملی قبلاً ثبت شده است." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "خطا در ثبت اطلاعات شاگرد." },
      { status: 500 }
    );
  }
}

export async function GET(request) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";

    const members = await prisma.member.findMany({
      where: search
        ? {
            OR: [
              { firstname: { contains: search } },
              { lastname: { contains: search } },
              { nationalCode: { contains: search } },
              { phone: { contains: search } },
            ],
          }
        : undefined,
      orderBy: { id: "desc" },
    });

    return NextResponse.json(members);
  } catch (error) {
    console.error("GET /api/members error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت اعضا." },
      { status: 500 }
    );
  }
}
