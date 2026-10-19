import prisma from "@/lib/prisma";
import MemberShell from "../components/MemberShell";
import AttendanceList from "../components/AttendanceList";

export default async function AttendancePage({ params }) {
  const { id } = await params;
  const memberId = Number(id);

  const attendances = Number.isInteger(memberId)
    ? await prisma.attendance.findMany({
        where: { memberId },
        orderBy: { date: "desc" },
        include: { class: true },
      })
    : [];

  const plain = attendances.map((a) => ({
    id: a.id,
    date: a.date.toISOString(),
    status: a.status,
    classId: a.classId,
    className: a.class?.title || "",
  }));

  return (
    <MemberShell memberId={memberId} activeTab="attendance">
      <AttendanceList attendances={plain} showClass />
    </MemberShell>
  );
}
