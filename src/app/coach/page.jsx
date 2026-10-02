import { CalendarDays, ClipboardCheck, Dumbbell, Users, ClipboardList, ListChecks, Apple, Ruler } from "lucide-react";
import { auth } from "@/lib/auth/auth";
import prisma from "@/lib/prisma";
import { StatCard, Badge, Card, SectionHeader, Button } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";

export const dynamic = "force-dynamic";

function Notice({ children }) {
  return (
    <div dir="rtl" className="py-16 text-center text-sm font-bold text-danger">
      {children}
    </div>
  );
}

export default async function CoachDashboardPage() {
  const session = await auth();
  if (!session?.user || session.user.role !== "COACH") {
    return <Notice>این بخش فقط برای حساب مربی در دسترس است.</Notice>;
  }

  // مربی از روی userId توکن پیدا می‌شود (نه username)
  const user = await prisma.user.findUnique({
    where: { id: Number(session.user.id) },
    select: { isActive: true, coachId: true },
  });
  if (!user?.isActive) return <Notice>حساب کاربری غیرفعال است.</Notice>;
  if (!user.coachId) return <Notice>حساب کاربری به پرونده مربی متصل نشده است.</Notice>;

  const coach = await prisma.coach.findUnique({
    where: { id: user.coachId },
    include: {
      classes: {
        orderBy: { id: "desc" },
        include: {
          _count: { select: { enrollments: true } },
          schedules: true,
          memberSchedules: true, // قبلاً include نشده بود و صفحه خطا می‌داد
        },
      },
      _count: { select: { classes: true } },
    },
  });
  if (!coach) return <Notice>پرونده مربی پیدا نشد.</Notice>;

  const activeMembers = await prisma.enrollment.count({
    where: { class: { coachId: coach.id }, isActive: true },
  });

  const weeklySlots = coach.classes.reduce(
    (sum, c) => sum + c.schedules.length + c.memberSchedules.length,
    0
  );

  return (
    <div dir="rtl" className="space-y-6">
      <div className="rounded-2xl bg-brand-900 p-6 text-white shadow-lg sm:p-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <div className="text-xs font-bold text-white/60">COACH PANEL</div>
            <h1 className="mt-2 text-2xl font-extrabold">
              سلام، {coach.firstname} {coach.lastname}
            </h1>
            <p className="mt-2 text-sm text-white/70">
              پنل اختصاصی مربی؛ فقط اطلاعات کلاس‌ها و شاگردهای خودتان.
            </p>
          </div>
          <Badge variant="premium">مربی</Badge>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="کلاس‌های من" value={coach._count.classes.toLocaleString("fa-IR")} icon={<Dumbbell size={20} />} accent="brand" />
        <StatCard label="شاگردهای فعال" value={activeMembers.toLocaleString("fa-IR")} icon={<Users size={20} />} accent="accent" />
        <StatCard label="جلسه‌های هفتگی" value={weeklySlots.toLocaleString("fa-IR")} icon={<CalendarDays size={20} />} accent="premium" />
      </div>

      <Card>
        <SectionHeader eyebrow="MY CLASSES" title="کلاس‌های من" description="فقط کلاس‌هایی که به شما اختصاص داده شده." />
        <Table>
          <TableHead>
            <TableRow>
              <TableCell header>کلاس</TableCell>
              <TableCell header>نوع</TableCell>
              <TableCell header>شاگردها</TableCell>
              <TableCell header>جلسه در هفته</TableCell>
            </TableRow>
          </TableHead>
          <TableBody>
            {coach.classes.map((c) => (
              <TableRow key={c.id}>
                <TableCell className="font-extrabold">{c.title}</TableCell>
                <TableCell>{c.type === "PRIVATE" ? "خصوصی" : c.type === "SEMI_PRIVATE" ? "نیمه‌خصوصی" : "گروهی"}</TableCell>
                <TableCell>{c._count.enrollments.toLocaleString("fa-IR")}</TableCell>
                <TableCell>{(c.schedules.length + c.memberSchedules.length).toLocaleString("fa-IR")}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Card>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <Button href="/coach/attendance" variant="secondary"><ClipboardCheck size={17} /> حضور و غیاب</Button>
        <Button href="/coach/assessments" variant="secondary"><ClipboardList size={17} /> ارزیابی شاگردها</Button>
        <Button href="/coach/schedule" variant="secondary"><CalendarDays size={17} /> برنامه کلاس‌ها</Button>
        <Button href="/coach/workout-plans" variant="secondary"><Dumbbell size={17} /> برنامه‌های تمرینی</Button>
        <Button href="/coach/members" variant="secondary"><Users size={17} /> شاگردهای من</Button>
        <Button href="/nutrition-plans" variant="secondary"><Apple size={17} /> برنامه‌های غذایی</Button>
        <Button href="/coach/body-measurements" variant="secondary"><Ruler size={17} /> اندازه‌گیری بدن</Button>
        <Button href="/coach/exercises" variant="secondary"><ListChecks size={17} /> بانک حرکات</Button>
      </div>
    </div>
  );
}
