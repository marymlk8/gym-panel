import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireCoach } from "@/lib/auth/coachGuard";

function parsePrice(value, label) {
  if (value === null || value === undefined || String(value).trim() === "") return { value: null };
  const digits = String(value).replace(/[۰-۹]/g, (d) => "۰۱۲۳۴۵۶۷۸۹".indexOf(d)).replace(/[٠-٩]/g, (d) => "٠١٢٣٤٥٦٧٨٩".indexOf(d));
  const amount = Number(digits.replace(/[,٬\s]/g, "").trim());
  if (!Number.isSafeInteger(amount) || amount < 0) return { error: `${label} باید عدد صحیح و نامنفی به تومان باشد.` };
  return { value: amount };
}

export async function PATCH(request) {
  try {
    const { coach, response } = await requireCoach();
    if (response) return response;
    const body = await request.json();
    const workout = parsePrice(body.workoutPlanPrice, "قیمت پیش‌فرض برنامه تمرینی");
    if (workout.error) return NextResponse.json({ error: workout.error }, { status: 400 });
    const nutrition = parsePrice(body.nutritionPlanPrice, "قیمت پیش‌فرض برنامه غذایی");
    if (nutrition.error) return NextResponse.json({ error: nutrition.error }, { status: 400 });
    const prices = await prisma.coach.update({
      where: { id: coach.id },
      data: { workoutPlanPrice: workout.value, nutritionPlanPrice: nutrition.value },
      select: { workoutPlanPrice: true, nutritionPlanPrice: true },
    });
    return NextResponse.json({ prices, message: "قیمت‌های پیش‌فرض ذخیره شدند." });
  } catch (error) {
    console.error("PATCH /api/coach/pricing error:", error);
    return NextResponse.json({ error: "ذخیره قیمت‌های پیش‌فرض انجام نشد." }, { status: 500 });
  }
}
