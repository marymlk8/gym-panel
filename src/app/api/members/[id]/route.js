import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { makeSafeMember } from "@/lib/safeMember";
import { normalizeDigits, validateNationalCode, validatePhone } from "@/lib/validation";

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

function normalizeEducationLevel(value) {
  if (!value) return "STUDENT";
  if (value === "MEMBER") return "STUDENT";
  return EDUCATION_LEVELS.has(value) ? value : null;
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

function normalizeTraits(value) {
  if (Array.isArray(value)) {
    return value.map((item) => String(item).trim()).filter(Boolean).join(", ");
  }
  if (typeof value === "string") return value.trim() || null;
  return null;
}

async function getMember(id) {
  return prisma.member.findUnique({
    where: { id },
    include: {
      attendances: {
        include: {
          class: {
            include: { coach: true },
          },
        },
        orderBy: { date: "desc" },
      },
      evaluations: {
        orderBy: { id: "desc" }, // مدل MemberEvaluation فیلد createdAt ندارد
      },
      enrollments: {
        include: {
          class: {
            include: {
              coach: true,
              schedules: true,
            },
          },
          memberSchedules: true,
        },
        orderBy: { createdAt: "desc" },
      },
      tuitions: {
        include: {
          class: true,
          coach: true,
        },
        orderBy: { paidAt: "desc" },
      },
      tuitionPeriods: {
        orderBy: { startDate: "desc" },
      },
      schedules: true,
    },
  });
}

export async function GET(request, { params }) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;

  try {
    const id = Number((await params).id);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "شناسه شاگرد نامعتبر است." },
        { status: 400 }
      );
    }

    const member = await getMember(id);

    if (!member) {
      return NextResponse.json(
        { error: "شاگرد موردنظر پیدا نشد." },
        { status: 404 }
      );
    }

    return NextResponse.json(makeSafeMember(member));
  } catch (error) {
    console.error("GET /api/members/[id] error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت اطلاعات شاگرد." },
      { status: 500 }
    );
  }
}

export async function PUT(request, { params }) {
  const auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (auth.response) return auth.response;

  try {
    const id = Number((await params).id);

    if (!Number.isInteger(id) || id <= 0) {
      return NextResponse.json(
        { error: "شناسه شاگرد نامعتبر است." },
        { status: 400 }
      );
    }

    const body = await request.json();
    const current = await prisma.member.findUnique({
      where: { id },
      select: { id: true, nationalCode: true, phone: true, emergencyPhone: true },
    });

    if (!current) {
      return NextResponse.json(
        { error: "شاگرد موردنظر پیدا نشد." },
        { status: 404 }
      );
    }

    const firstname = String(body.firstname || "").trim();
    const lastname = String(body.lastname || "").trim();
    // GET ارقام را فارسی برمی‌گرداند و فرم همان را پس می‌فرستد؛ پس قبل از مقایسه نرمال می‌کنیم.
    let nationalCode = normalizeDigits(body.nationalCode ?? current.nationalCode);
    let phone = normalizeDigits(body.phone || "");

    if (!firstname || !lastname || !nationalCode || !phone) {
      return NextResponse.json(
        { error: "نام، نام خانوادگی، کد ملی و شماره تماس الزامی است." },
        { status: 400 }
      );
    }

    // فقط وقتی مقدار تغییر کرده سخت‌گیرانه چک می‌شود تا رکوردهای قدیمی (با داده‌ی ناقص) همچنان قابل ویرایش باشند.
    if (nationalCode !== normalizeDigits(current.nationalCode)) {
      const check = validateNationalCode(nationalCode);
      if (check.error) return NextResponse.json({ error: check.error }, { status: 400 });
      nationalCode = check.value;
    }

    if (phone !== normalizeDigits(current.phone)) {
      const check = validatePhone(phone);
      if (check.error) return NextResponse.json({ error: check.error }, { status: 400 });
      phone = check.value;
    }

    let emergencyPhone;
    if (body.emergencyPhone !== undefined) {
      const raw = String(body.emergencyPhone || "").trim();
      if (!raw) {
        emergencyPhone = null;
      } else if (normalizeDigits(raw) === normalizeDigits(current.emergencyPhone)) {
        emergencyPhone = normalizeDigits(raw);
      } else {
        const check = validatePhone(raw, "شماره اضطراری");
        if (check.error) return NextResponse.json({ error: check.error }, { status: 400 });
        emergencyPhone = check.value;
      }
    }

    const educationLevel = normalizeEducationLevel(
      body.educationLevel ?? body.educationLevel
    );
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

    const birthDay = parseDate(body.birthDay ?? body.birthDay);
    if ((body.birthDay || body.birthDay) && !birthDay) {
      return NextResponse.json(
        { error: "تاریخ تولد نامعتبر است." },
        { status: 400 }
      );
    }

    const duplicate = await prisma.member.findFirst({
      where: {
        nationalCode,
        NOT: { id },
      },
      select: { id: true },
    });

    if (duplicate) {
      return NextResponse.json(
        { error: "این کد ملی متعلق به شاگرد دیگری است." },
        { status: 409 }
      );
    }

    const fitnessGoal = body.fitnessGoal ?? undefined;

    let gender = undefined;
    if (body.gender !== undefined) {
      gender = body.gender || null;
      if (gender && !["MALE", "FEMALE"].includes(gender)) {
        return NextResponse.json({ error: "جنسیت نامعتبر است." }, { status: 400 });
      }
    }

    const member = await prisma.member.update({
      where: { id },
      data: {
        firstname,
        lastname,
        fathername: body.fathername !== undefined
          ? (body.fathername ? String(body.fathername).trim() : null)
          : undefined,
        profileImage: body.profileImage !== undefined
          ? (body.profileImage || null)
          : undefined,
        nationalCode,
        phone,
        emergencyPhone,
        educationLevel,
        educationField: body.educationField !== undefined
          ? (body.educationField ? String(body.educationField).trim() : null)
          : undefined,
        level,
        address: body.address !== undefined
          ? (body.address ? String(body.address).trim() : null)
          : undefined,
        traits: body.traits !== undefined ? normalizeTraits(body.traits) : undefined,
        notes: body.notes !== undefined || body.notes !== undefined
          ? String(body.notes ?? body.notes ?? "").trim() || null
          : undefined,
        coachOpinion: body.coachOpinion !== undefined || body.coachOpinion !== undefined
          ? String(body.coachOpinion ?? body.coachOpinion ?? "").trim() || null
          : undefined,
        birthDay,
        gender,
        insuranceCode: body.insuranceCode !== undefined
          ? (body.insuranceCode ? String(body.insuranceCode).trim() : null)
          : undefined,
        insuranceExpiryDate: body.insuranceExpiryDate !== undefined
          ? parseDate(body.insuranceExpiryDate)
          : undefined,
        initialWeight: body.initialWeight !== undefined
          ? numberOrNull(body.initialWeight)
          : undefined,
        height: body.height !== undefined ? numberOrNull(body.height) : undefined,
        bodyFat: body.bodyFat !== undefined ? numberOrNull(body.bodyFat) : undefined,
        bmi: body.bmi !== undefined ? numberOrNull(body.bmi) : undefined,
        medicalConditions: body.medicalConditions !== undefined
          ? (body.medicalConditions || null)
          : undefined,
        medications: body.medications !== undefined
          ? (body.medications || null)
          : undefined,
        physicalLimitations: body.physicalLimitations !== undefined
          ? (body.physicalLimitations || null)
          : undefined,
        correctiveExerciseNotes: body.correctiveExerciseNotes !== undefined
          ? (body.correctiveExerciseNotes || null)
          : undefined,
        ...(fitnessGoal !== undefined
          ? {
              fitnessGoal: fitnessGoal || null,
              fitnessGoalOther:
                fitnessGoal === "OTHER"
                  ? String(body.fitnessGoalOther || "").trim() || null
                  : null,
            }
          : {}),
      },
    });

    return NextResponse.json(member);
  } catch (error) {
    console.error("PUT /api/members/[id] error:", error);

    if (error?.code === "P2002") {
      return NextResponse.json(
        { error: "این کد ملی قبلاً ثبت شده است." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "خطا در ویرایش اطلاعات شاگرد." },
      { status: 500 }
    );
  }
}
