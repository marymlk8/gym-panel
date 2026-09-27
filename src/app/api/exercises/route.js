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
GET
لیست بانک حرکات؛ با ?q= برای جستجو و ?muscleGroup= برای فیلتر
========================================================= */

export async function GET(request) {
  const auth = await requireAuth(["ADMIN", "COACH"]);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);
    const q = (searchParams.get("q") || "").trim();
    const muscleGroup = searchParams.get("muscleGroup");

    const where = {
      ...(q ? { name: { contains: q, mode: "insensitive" } } : {}),
      ...(muscleGroup && MUSCLE_GROUPS.includes(muscleGroup)
        ? { muscleGroup }
        : {}),
    };

    const exercises = await prisma.exercise.findMany({
      where,
      orderBy: { name: "asc" },
      select: { id: true, name: true, muscleGroup: true },
      take: 200,
    });

    return NextResponse.json(exercises);
  } catch (error) {
    console.error("GET /api/exercises error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت بانک حرکات." },
      { status: 500 }
    );
  }
}

/* =========================================================
POST
افزودن حرکت جدید به بانک — آزاد، بدون نیاز به تأیید ادمین
body: { name, muscleGroup }
========================================================= */

export async function POST(request) {
  const auth = await requireAuth(["ADMIN", "COACH"]);
  if (auth.response) return auth.response;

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

    const existing = await prisma.exercise.findUnique({
      where: { name },
      select: { id: true, name: true, muscleGroup: true },
    });

    if (existing) {
      return NextResponse.json(existing);
    }

    const exercise = await prisma.exercise.create({
      data: {
        name,
        muscleGroup,
        createdById: Number(auth.user.id),
      },
      select: { id: true, name: true, muscleGroup: true },
    });

    return NextResponse.json(exercise, { status: 201 });
  } catch (error) {
    console.error("POST /api/exercises error:", error);
    return NextResponse.json(
      { error: "خطا در ثبت حرکت جدید." },
      { status: 500 }
    );
  }
}
