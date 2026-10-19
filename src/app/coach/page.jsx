import { CalendarDays, ClipboardCheck, Dumbbell, Users, ClipboardList, ListChecks, Apple, Ruler, Gift, WalletCards } from "lucide-react";
import Link from "next/link";
import { auth } from "@/lib/auth/auth";
import prisma from "@/lib/prisma";
import { StatCard, Badge, Card, SectionHeader, Button } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";
import AttendanceAlertsWidget from "@/components/dashboard/AttendanceAlertsWidget";
import CoachPricingSettings from "@/components/coach/CoachPricingSettings";
import { PLAN_TYPES, purchaseInclude, serializePurchase } from "@/lib/planPurchases";
import { getCoachBalances } from "@/lib/finance";
import { formatToman } from "@/lib/formatters";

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

  const [activeMembers, activeByClass, purchaseRows, balanceRows] = await Promise.all([
    prisma.enrollment.count({
      where: { class: { coachId: coach.id }, isActive: true },
    }),
    // شمارش شاگردهای هر کلاس فقط از ثبت‌نام‌های فعال (قبلاً غیرفعال‌ها هم شمرده می‌شدند)
    prisma.enrollment.groupBy({
      by: ["classId"],
      where: { isActive: true, class: { coachId: coach.id } },
      _count: { _all: true },
    }),
    // خریدهای مستقل برنامه از همین مربی
    prisma.tuitionItem.findMany({
      where: {
        type: { in: PLAN_TYPES },
        tuition: { deletedAt: null, classId: null, coachId: coach.id },
      },
      include: purchaseInclude,
    }),
    // مانده‌ی طلب خودِ مربی (فقط coachId نشست)
    getCoachBalances(prisma, { coachId: coach.id }),
  ]);
  const myBalance = balanceRows[0]?.balance ?? 0;
  const activeCountByClass = new Map(activeByClass.map((r) => [r.classId, r._count._all]));
  const awaitingPurchases = purchaseRows
    .map(serializePurchase)
    .filter((p) => p.status === "AWAITING_ASSIGNMENT").length;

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

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <StatCard label="کلاس‌های من" value={coach._count.classes.toLocaleString("fa-IR")} icon={<Dumbbell size={20} />} accent="brand" />
        <StatCard label="شاگردهای فعال" value={activeMembers.toLocaleString("fa-IR")} icon={<Users size={20} />} accent="accent" />
        <StatCard label="جلسه‌های هفتگی" value={weeklySlots.toLocaleString("fa-IR")} icon={<CalendarDays size={20} />} accent="premium" />
        <StatCard
          label="مانده‌ی طلب من"
          value={formatToman(myBalance)}
          icon={<WalletCards size={20} />}
          href="/coach/finance"
        />
        <Link href="/coach/plan-purchases" className="block">
          <StatCard label="خرید برنامه، منتظر اختصاص" value={awaitingPurchases.toLocaleString("fa-IR")} icon={<Gift size={20} />} accent="brand" />
        </Link>
      </div>

      <CoachPricingSettings initialWorkoutPrice={coach.workoutPlanPrice} initialNutritionPrice={coach.nutritionPlanPrice} />

      <AttendanceAlertsWidget isCoach />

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
                <TableCell>{(activeCountByClass.get(c.id) ?? 0).toLocaleString("fa-IR")}</TableCell>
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
        <Button href="/coach/plan-purchases" variant="secondary"><Gift size={17} /> خرید برنامه‌ی شاگردان</Button>
        <Button href="/coach/body-measurements" variant="secondary"><Ruler size={17} /> اندازه‌گیری بدن</Button>
        <Button href="/coach/exercises" variant="secondary"><ListChecks size={17} /> بانک حرکات</Button>
        <Button href="/coach/finance" variant="secondary"><WalletCards size={17} /> مالی من</Button>
      </div>
    </div>
  );
}
