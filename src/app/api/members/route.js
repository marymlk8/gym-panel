import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import moment from "moment-jalaali";
import { requireAuth } from "@/lib/auth/authGuard";
import { validateNationalCode, validatePhone } from "@/lib/validation";
import { parsePagination } from "@/lib/finance";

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
    const rawNationalCode = String(body.nationalCode || "").trim();
    const rawPhone = String(body.phone || "").trim();

    if (!firstname || !lastname) {
      return NextResponse.json(
        { error: "نام و نام خانوادگی الزامی است." },
        { status: 400 }
      );
    }

    if (!rawNationalCode) {
      return NextResponse.json(
        { error: "کد ملی الزامی است." },
        { status: 400 }
      );
    }

    if (!rawPhone) {
      return NextResponse.json(
        { error: "شماره تماس الزامی است." },
        { status: 400 }
      );
    }

    const nationalCodeCheck = validateNationalCode(rawNationalCode);
    if (nationalCodeCheck.error) {
      return NextResponse.json({ error: nationalCodeCheck.error }, { status: 400 });
    }
    const nationalCode = nationalCodeCheck.value;

    const phoneCheck = validatePhone(rawPhone);
    if (phoneCheck.error) {
      return NextResponse.json({ error: phoneCheck.error }, { status: 400 });
    }
    const phone = phoneCheck.value;

    let emergencyPhone = null;
    if (body.emergencyPhone && String(body.emergencyPhone).trim()) {
      const emergencyCheck = validatePhone(body.emergencyPhone, "شماره اضطراری");
      if (emergencyCheck.error) {
        return NextResponse.json({ error: emergencyCheck.error }, { status: 400 });
      }
      emergencyPhone = emergencyCheck.value;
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
        emergencyPhone,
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

// فقط ستون‌های لازم برای لیست و جست‌وجو؛ آدرس، اطلاعات پزشکی، یادداشت‌ها و ... برنمی‌گردند.
const LIST_SELECT = {
  id: true,
  firstname: true,
  lastname: true,
  fathername: true,
  phone: true,
  nationalCode: true,
  profileImage: true,
  level: true,
  createdAt: true,
};

// برای dropdownها فقط همین چند ستون
const OPTIONS_SELECT = {
  id: true,
  firstname: true,
  lastname: true,
  phone: true,
};
const OPTIONS_LIMIT = 5000;

/**
 * GET /api/members?search=&page=1&pageSize=50
 *   → { members, total, page, pageSize, totalPages }   (pageSize حداکثر ۲۰۰)
 *
 * GET /api/members?mode=options[&search=]
 *   → { members, total, truncated }
 *   لیست سبک (id، نام، تلفن) بدون صفحه‌بندی، فقط برای انتخابگرهای dropdown.
 *   حداکثر ۵۰۰۰ رکورد؛ اگر بیشتر بود truncated=true می‌شود.
 */
export async function GET(request) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search")?.trim() || "";
    const optionsMode = searchParams.get("mode") === "options";

    // هر کلمه باید در یکی از فیلدها باشد؛ پس «علی رضایی» (نام + نام خانوادگی) هم پیدا می‌شود.
    // ی/ک عربی (ي ك) به فارسی تبدیل می‌شوند تا با کیبوردهای مختلف جواب بدهد.
    const tokens = search
      .replace(/ي/g, "ی")
      .replace(/ك/g, "ک")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 5);

    const where = tokens.length
      ? {
          AND: tokens.map((token) => ({
            OR: [
              { firstname: { contains: token } },
              { lastname: { contains: token } },
              { nationalCode: { contains: token } },
              { phone: { contains: token } },
            ],
          })),
        }
      : undefined;

    if (optionsMode) {
      const [rows, total] = await Promise.all([
        prisma.member.findMany({
          where,
          select: OPTIONS_SELECT,
          orderBy: { id: "desc" },
          take: OPTIONS_LIMIT,
        }),
        prisma.member.count({ where }),
      ]);
      return NextResponse.json({ members: rows, total, truncated: total > rows.length });
    }

    const { page, pageSize, skip } = parsePagination(searchParams);

    const [members, total] = await Promise.all([
      prisma.member.findMany({
        where,
        select: LIST_SELECT,
        orderBy: { id: "desc" },
        skip,
        take: pageSize,
      }),
      prisma.member.count({ where }),
    ]);

    return NextResponse.json({
      members,
      total,
      page,
      pageSize,
      totalPages: Math.max(1, Math.ceil(total / pageSize)),
    });
  } catch (error) {
    console.error("GET /api/members error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت اعضا." },
      { status: 500 }
    );
  }
}
