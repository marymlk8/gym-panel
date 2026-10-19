import prisma from "@/lib/prisma";
import MemberShell from "../components/MemberShell";
import EvaluationsOverview from "../components/EvaluationsOverview";

export default async function MemberEvaluationsPage({ params }) {
  const { id } = await params;
  const memberId = Number(id);

  const [evaluations, presentAttendances] = Number.isInteger(memberId)
    ? await Promise.all([
        prisma.memberEvaluation.findMany({
          where: { memberId },
          include: {
            class: { select: { id: true, title: true } },
            attendance: { select: { id: true, date: true, status: true } },
          },
        }),
        prisma.attendance.findMany({
          where: { memberId, status: "PRESENT", evaluation: null },
          select: { id: true, classId: true, date: true, class: { select: { id: true, title: true } } },
          orderBy: { date: "desc" },
        }),
      ])
    : [[], []];

  // ارزیابی‌های قدیمی بدون جلسه‌ی وصل‌شده (attendanceId = null) هم نشان داده می‌شوند
  const items = evaluations
    .map((e) => ({
      id: e.id,
      classId: e.classId,
      className: e.class?.title || "—",
      date: e.attendance?.date ? e.attendance.date.toISOString() : null,
      grade: e.grade,
      note: e.note || "",
      legacy: e.attendanceId == null,
    }))
    .sort((a, b) => {
      const ta = a.date ? new Date(a.date).getTime() : 0;
      const tb = b.date ? new Date(b.date).getTime() : 0;
      return ta - tb || a.id - b.id; // قدیمی → جدید
    });

  const pending = presentAttendances.map((a) => ({
    attendanceId: a.id,
    classId: a.classId,
    className: a.class?.title || "—",
    date: a.date.toISOString(),
  }));

  const classMap = new Map();
  [...items, ...pending].forEach((x) => classMap.set(x.classId, x.className));
  const classes = [...classMap.entries()].map(([cid, title]) => ({ id: cid, title }));

  return (
    <MemberShell memberId={memberId} activeTab="evaluations">
      <EvaluationsOverview memberId={memberId} classes={classes} items={items} pending={pending} />
    </MemberShell>
  );
}
