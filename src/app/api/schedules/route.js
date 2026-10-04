import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
 import { auth } from "@/lib/auth/auth";

const DAYS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه"];

export async function GET(request) {
  try {
    const __auth = await requireAuth(["ADMIN", "RECEPTION", "COACH"]);
    if (__auth.response) return __auth.response;
    const session = __auth.session;
    let ownCoachId = null;
    if (session?.user?.role === "COACH") {
      const coach = await prisma.coach.findFirst({ where: { user: { username: session.user.username } }, select: { id: true } });
      if (!coach) return NextResponse.json({ error: "حساب کاربری به پرونده مربی متصل نشده است." }, { status: 404 });
      ownCoachId = coach.id;
    }
    const { searchParams } = new URL(request.url);
    const coachId = searchParams.get("coachId");
    const classId = searchParams.get("classId");
    const type = searchParams.get("type");
    const date = searchParams.get("date");

    const parsedCoachId = coachId ? Number(coachId) : null;
    const parsedClassId = classId ? Number(classId) : null;

    let requestedDay = null;
    if (date) {
      const parsedDate = new Date(`${date}T00:00:00`);
      if (Number.isNaN(parsedDate.getTime())) {
        return NextResponse.json({ error: "تاریخ نامعتبر است." }, { status: 400 });
      }
      // JS: Sunday=0 ... Saturday=6; application: Saturday=0 ... Friday=6
      requestedDay = (parsedDate.getDay() + 1) % 7;
    }

    if (coachId && (!Number.isInteger(parsedCoachId) || parsedCoachId <= 0)) {
      return NextResponse.json({ error: "شناسه مربی نامعتبر است." }, { status: 400 });
    }

    if (classId && (!Number.isInteger(parsedClassId) || parsedClassId <= 0)) {
      return NextResponse.json({ error: "شناسه کلاس نامعتبر است." }, { status: 400 });
    }

    if (type && !["GROUP", "PRIVATE", "SEMI_PRIVATE"].includes(type)) {
      return NextResponse.json({ error: "نوع کلاس نامعتبر است." }, { status: 400 });
    }

    const effectiveCoachId = ownCoachId || parsedCoachId;
    const classWhere = {
      ...(parsedClassId ? { id: parsedClassId } : {}),
      ...(effectiveCoachId ? { coachId: effectiveCoachId } : {}),
      ...(type ? { type } : {}),
    };

    const [classSchedules, memberSchedules] = await Promise.all([
      type === "PRIVATE"
        ? []
        : prisma.classSchedule.findMany({
            where: {
              ...(parsedClassId ? { classId: parsedClassId } : {}),
              ...(requestedDay !== null ? { dayOfWeek: requestedDay } : {}),
              class: classWhere,
            },
            include: {
              class: {
                select: {
                  id: true,
                  title: true,
                  type: true,
                  isActive: true,
                  coach: { select: { id: true, firstname: true, lastname: true } },
                  _count: {
                    select: { enrollments: { where: { isActive: true } } },
                  },
                },
              },
            },
            orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
          }),
      type === "GROUP"
        ? []
        : prisma.memberSchedule.findMany({
            where: {
              ...(parsedClassId ? { classId: parsedClassId } : {}),
              ...(requestedDay !== null ? { dayOfWeek: requestedDay } : {}),
              class: classWhere,
            },
            include: {
              class: {
                select: {
                  id: true,
                  title: true,
                  type: true,
                  isActive: true,
                  coach: { select: { id: true, firstname: true, lastname: true } },
                },
              },
              member: {
                select: { id: true, firstname: true, lastname: true, phone: true },
              },
              enrollment: { select: { id: true, memberId: true, classId: true } },
            },
            orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }],
          }),
    ]);

    const schedules = [
      ...classSchedules.map((item) => ({
        id: item.id,
        scheduleType: "CLASS",
        type: item.class.type,
        dayOfWeek: item.dayOfWeek,
        dayName: DAYS[item.dayOfWeek] || "نامشخص",
        startTime: item.startTime,
        endTime: item.endTime,
        createdAt: item.createdAt,
        class: item.class,
        coach: item.class.coach,
        member: null,
        enrollment: null,
        isActive: item.class.isActive,
        memberCount: item.class._count?.enrollments ?? 0,
      })),
      ...memberSchedules.map((item) => ({
        id: item.id,
        scheduleType: "MEMBER",
        type: item.class.type,
        dayOfWeek: item.dayOfWeek,
        dayName: DAYS[item.dayOfWeek] || "نامشخص",
        startTime: item.startTime,
        endTime: item.endTime,
        createdAt: item.createdAt,
        class: item.class,
        coach: item.class.coach,
        member: item.member,
        enrollment: item.enrollment,
        isActive: item.class.isActive,
      })),
    ].sort((a, b) =>
      Number(a.dayOfWeek) - Number(b.dayOfWeek) ||
      String(a.startTime).localeCompare(String(b.startTime), "en")
    );

    return NextResponse.json(schedules);
  } catch (error) {
    console.error("GET /api/schedules error:", error);
    return NextResponse.json(
      { error: "خطا در دریافت برنامه‌های زمانی." },
      { status: 500 }
    );
  }
}
