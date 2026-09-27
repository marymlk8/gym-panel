import Link from "next/link";
import { Plus, Dumbbell } from "lucide-react";
import { auth } from "@/lib/auth/auth";
import prisma from "@/lib/prisma";
import { Badge, Card, SectionHeader, Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function CoachWorkoutPlansPage() {
  const session = await auth();
  if (!session?.user || session.user.role !== "COACH") {
    return <div dir="rtl" className="py-16 text-center text-sm font-bold text-danger">این بخش فقط برای حساب مربی در دسترس است.</div>;
  }

  const coach = await prisma.coach.findFirst({ where: { user: { username: session.user.username } } });
  if (!coach) return <div dir="rtl" className="py-16 text-center text-sm font-bold text-danger">حساب کاربری به پرونده مربی متصل نشده است.</div>;

  const plans = await prisma.workoutPlanTemplate.findMany({
    where: { coachId: coach.id },
    orderBy: { id: "desc" },
    include: { _count: { select: { memberPlans: true } } },
  });

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex flex-col gap-4 rounded-[28px] bg-brand-900 p-6 text-white shadow-lg sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/10"><Dumbbell size={23} /></div>
          <div><h1 className="text-2xl font-black">برنامه‌های تمرینی من</h1><p className="mt-1 text-sm text-white/70">قالب‌هایی که می‌توانید برای اعضا استفاده کنید.</p></div>
        </div>
        <Link href="/coach/workout-plans/new" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-2xl bg-white px-5 text-sm font-black text-brand-900 hover:bg-white/90"><Plus size={17} /> برنامه جدید</Link>
      </div>

      <Card>
        <SectionHeader eyebrow="WORKOUT PLANS" title="قالب‌های برنامه" description="هر قالب متعلق به شماست و بعداً می‌تواند برای اعضا به نسخه مستقل تبدیل شود." />
        {plans.length === 0 ? (
          <div className="py-12 text-center text-sm font-semibold text-muted-foreground">هنوز برنامه تمرینی نساخته‌اید.</div>
        ) : (
          <Table>
            <TableHead><TableRow><TableCell header>عنوان</TableCell><TableCell header>هدف</TableCell><TableCell header>وضعیت</TableCell><TableCell header>استفاده برای اعضا</TableCell><TableCell header>جزئیات</TableCell></TableRow></TableHead>
            <TableBody>{plans.map((plan) => (
              <TableRow key={plan.id}>
                <TableCell className="font-extrabold">{plan.title}</TableCell>
                <TableCell>{plan.goal || "—"}</TableCell>
                <TableCell><Badge variant={plan.isActive ? "success" : "default"}>{plan.isActive ? "فعال" : "غیرفعال"}</Badge></TableCell>
                <TableCell>{plan._count.memberPlans.toLocaleString("fa-IR")}</TableCell>
                <TableCell><Link href={`/coach/workout-plans/${plan.id}`} className="font-bold text-brand-800 hover:underline">مشاهده</Link></TableCell>
              </TableRow>
            ))}</TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
