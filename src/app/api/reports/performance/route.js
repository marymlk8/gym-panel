import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

const SCORE = { D: 1, C: 2, C_PLUS: 3, B: 4, B_PLUS: 5, A: 6, A_PLUS: 7 };
const LABEL = { A_PLUS: "A+", A: "A", B_PLUS: "B+", B: "B", C_PLUS: "C+", C: "C", D: "D" };

function avg(values) {
  if (!values.length) return null;
  const n = values.reduce((a, g) => a + (SCORE[g] || 0), 0) / values.length;
  const key = Object.keys(SCORE).sort((a, b) => Math.abs(SCORE[a] - n) - Math.abs(SCORE[b] - n))[0];
  return { score: Number(n.toFixed(2)), label: LABEL[key] };
}

export async function GET(request) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;
  try {
    const { searchParams } = new URL(request.url);
    const start = searchParams.get("start");
    const end = searchParams.get("end");
    const startDate = start ? new Date(start) : new Date(new Date().getFullYear(), new Date().getMonth(), 1);
    const endDate = end ? new Date(end) : new Date();
    const [coaches, classes, attendances, evaluations, payments] = await Promise.all([
      prisma.coach.findMany({ select: { id: true, firstname: true, lastname: true } }),
      prisma.class.findMany({ select: { id: true, title: true, type: true, coachId: true } }),
      prisma.attendance.findMany({ where: { date: { gte: startDate, lte: endDate }, status: { in: ["PRESENT", "ABSENT", "EXCUSED"] } }, select: { id: true, memberId: true, classId: true, status: true, date: true } }),
      prisma.memberEvaluation.findMany({
        // مدل MemberEvaluation فیلد createdAt ندارد؛ بازه از تاریخ حضورِ مرتبط،
        // و اگر حضوری وصل نبود از هم‌پوشانی با بازه‌ی دوره‌ی شهریه تعیین می‌شود.
        where: {
          OR: [
            { attendance: { date: { gte: startDate, lte: endDate } } },
            {
              attendanceId: null,
              tuitionPeriod: { startDate: { lte: endDate }, endDate: { gte: startDate } },
            },
          ],
        },
        select: { id: true, memberId: true, classId: true, grade: true },
      }),
      prisma.tuition.findMany({ where: { paidAt: { gte: startDate, lte: endDate }, deletedAt: null }, select: { id: true, classId: true, amount: true, paidAt: true } }),
    ]);
    const coachMap = new Map(coaches.map((c) => [c.id, `${c.firstname || ""} ${c.lastname || ""}`.trim() || "بدون نام"]));
    const classMap = new Map(classes.map((c) => [c.id, c]));
    const byCoach = new Map(); const byClass = new Map();
    for (const c of classes) byClass.set(c.id, { classId: c.id, className: c.title, coachId: c.coachId, coachName: coachMap.get(c.coachId) || "—", attendance: 0, expected: 0, evaluations: 0, revenue: 0, grades: [] });
    for (const a of attendances) { const row = byClass.get(a.classId); if (!row) continue; row.expected++; if (a.status === "PRESENT") row.attendance++; }
    for (const e of evaluations) { const row = byClass.get(e.classId); if (!row) continue; row.evaluations++; row.grades.push(e.grade); }
    for (const p of payments) { const row = byClass.get(p.classId); if (row) row.revenue += Number(p.amount || 0); }
    for (const row of byClass.values()) { const key = row.coachId; if (!byCoach.has(key)) byCoach.set(key, { coachId: key, coachName: row.coachName, classes: 0, attendance: 0, expected: 0, evaluations: 0, revenue: 0, grades: [] }); const c = byCoach.get(key); c.classes++; c.attendance += row.attendance; c.expected += row.expected; c.evaluations += row.evaluations; c.revenue += row.revenue; c.grades.push(...row.grades); }
    const classesOut = [...byClass.values()].map((r) => ({ ...r, attendanceRate: r.expected ? Number((r.attendance / r.expected * 100).toFixed(1)) : 0, average: avg(r.grades) }));
    const coachesOut = [...byCoach.values()].map((r) => ({ ...r, attendanceRate: r.expected ? Number((r.attendance / r.expected * 100).toFixed(1)) : 0, average: avg(r.grades) }));
    return NextResponse.json({ summary: { classes: classes.length, coaches: coaches.length, sessions: attendances.length, evaluations: evaluations.length, revenue: payments.reduce((s, p) => s + Number(p.amount || 0), 0) }, byClass: classesOut, byCoach: coachesOut, filters: { coaches, classes } });
  } catch (error) {
    console.error("GET /api/reports/performance error:", error);
    return NextResponse.json({ error: "خطا در دریافت گزارش عملکرد." }, { status: 500 });
  }
}
