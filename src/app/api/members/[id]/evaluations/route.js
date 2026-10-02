import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

const GRADES = new Set(["A_PLUS", "A", "B_PLUS", "B", "C_PLUS", "C", "D"]);

/**
 * برای نقش COACH: مربی فقط به ارزیابی‌های کلاس‌های خودش دسترسی دارد.
 * (قبلاً هر مربی می‌توانست ارزیابی هر شاگردی را بخواند یا برای هر کلاسی ثبت کند.)
 * برای ADMIN/RECEPTION رفتار قبلی حفظ شده است.
 */
async function resolveOwnCoachId(user) {
  if (user.role !== "COACH") return { ownCoachId: null };
  const row = await prisma.user.findUnique({
    where: { id: Number(user.id) },
    select: { coachId: true },
  });
  if (!row?.coachId) {
    return {
      error: NextResponse.json(
        { error: "حساب کاربری به پرونده مربی متصل نشده است." },
        { status: 404 }
      ),
    };
  }
  return { ownCoachId: row.coachId };
}

export async function GET(_request, { params }) {
  const auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
  if (auth.response) return auth.response;
  try {
    const memberId = Number((await params).id);
    if (!Number.isInteger(memberId) || memberId <= 0)
      return NextResponse.json({ error: "شناسه شاگرد نامعتبر است." }, { status: 400 });

    const own = await resolveOwnCoachId(auth.user);
    if (own.error) return own.error;

    const evaluations = await prisma.memberEvaluation.findMany({
      where: {
        memberId,
        ...(own.ownCoachId ? { class: { coachId: own.ownCoachId } } : {}),
      },
      orderBy: { id: "desc" }, // مدل MemberEvaluation فیلد createdAt ندارد
      include: { class: { select: { id: true, title: true, type: true } }, tuitionPeriod: true },
    });
    return NextResponse.json({ evaluations });
  } catch (error) {
    console.error("GET member evaluations error:", error);
    return NextResponse.json({ error: "خطا در دریافت ارزیابی‌های شاگرد." }, { status: 500 });
  }
}

export async function POST(request, { params }) {
  const auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
  if (auth.response) return auth.response;
  try {
    const memberId = Number((await params).id);
    const body = await request.json();
    const classId = Number(body.classId);
    const tuitionPeriodId = Number(body.tuitionPeriodId);
    const attendanceId = Number(body.attendanceId);
    const grade = body.grade;
    const note = typeof body.note === "string" && body.note.trim() ? body.note.trim() : null;
    if (!Number.isInteger(memberId) || !Number.isInteger(classId) || !Number.isInteger(tuitionPeriodId) || !Number.isInteger(attendanceId))
      return NextResponse.json({ error: "پارامترهای ارزیابی نامعتبر است." }, { status: 400 });
    if (!GRADES.has(grade))
      return NextResponse.json({ error: "نمره انتخاب‌شده معتبر نیست." }, { status: 400 });

    const own = await resolveOwnCoachId(auth.user);
    if (own.error) return own.error;

    if (own.ownCoachId) {
      const ownsClass = await prisma.class.findFirst({
        where: { id: classId, coachId: own.ownCoachId },
        select: { id: true },
      });
      if (!ownsClass)
        return NextResponse.json({ error: "این کلاس متعلق به شما نیست." }, { status: 403 });
    }

    const attendance = await prisma.attendance.findFirst({ where: { id: attendanceId, memberId, classId }, select: { id: true } });
    if (!attendance) return NextResponse.json({ error: "جلسه حضور و غیاب پیدا نشد." }, { status: 404 });
    const period = await prisma.tuitionPeriod.findFirst({ where: { id: tuitionPeriodId, memberId, classId }, select: { id: true } });
    if (!period) return NextResponse.json({ error: "دوره شهریه مربوط به شاگرد پیدا نشد." }, { status: 404 });

    const evaluation = await prisma.memberEvaluation.upsert({
      where: { attendanceId },
      update: { grade, note },
      create: { memberId, classId, tuitionPeriodId, attendanceId, grade, note },
    });
    return NextResponse.json({ evaluation }, { status: 201 });
  } catch (error) {
    console.error("POST member evaluations error:", error);
    return NextResponse.json({ error: "ثبت ارزیابی انجام نشد." }, { status: 500 });
  }
}
