import Link from "next/link";
import { CalendarDays, ClipboardCheck, Dumbbell, Users } from "lucide-react";
 import { auth } from "@/lib/auth/auth";
import prisma from "@/lib/prisma";
import { StatCard, Badge, Card, SectionHeader, Button } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";

export const dynamic = "force-dynamic";

export default async function CoachDashboardPage() {
  const session = await auth();
  if (!session?.user || session.user.role !== "COACH") return <div dir="rtl" className="py-16 text-center text-sm font-bold text-danger">این بخش فقط برای حساب مربی در دسترس است.</div>;
  const coach = await prisma.coach.findFirst({ where: { user: { username: session.user.username } }, include: { classes: { include: { _count: { select: { enrollments: true } }, schedules: true } }, _count: { select: { classes: true } } } });
  if (!coach) return <div dir="rtl" className="py-16 text-center text-sm font-bold text-danger">حساب کاربری به پرونده مربی متصل نشده است.</div>;
  const members = await prisma.enrollment.count({ where: { class: { coachId: coach.id }, isActive: true } });
  return <div dir="rtl" className="space-y-6"><div className="rounded-[28px] bg-brand-900 p-6 text-white shadow-lg sm:p-8"><div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between"><div><div className="text-xs font-bold text-white/60">COACH PANEL</div><h1 className="mt-2 text-2xl font-black">سلام، {coach.firstname} {coach.lastname}</h1><p className="mt-2 text-sm text-white/70">پنل اختصاصی مربی باشگاه؛ فقط اطلاعات کلاس‌ها و اعضای خودتان.</p></div><Badge variant="premium">مربی</Badge></div></div>
    <div className="grid gap-4 sm:grid-cols-3"><StatCard label="کلاس‌های من" value={coach._count.classes.toLocaleString("fa-IR")} icon={<Dumbbell size={20}/>} accent="brand"/><StatCard label="اعضای فعال" value={members.toLocaleString("fa-IR")} icon={<Users size={20}/>} accent="accent"/><StatCard label="برنامه‌های هفتگی" value={coach.classes.reduce((s,c)=>s+c.schedules.length+c.memberSchedules.length,0).toLocaleString("fa-IR")} icon={<CalendarDays size={20}/>} accent="premium"/></div>
    <Card><SectionHeader eyebrow="MY CLASSES" title="کلاس‌های من" description="فقط کلاس‌هایی که به این مربی متصل هستند."/><Table><TableHead><TableRow><TableCell header>کلاس</TableCell><TableCell header>نوع</TableCell><TableCell header>اعضا</TableCell><TableCell header>برنامه</TableCell></TableRow></TableHead><TableBody>{coach.classes.map(c=><TableRow key={c.id}><TableCell className="font-extrabold">{c.title}</TableCell><TableCell>{c.type==="PRIVATE"?"خصوصی":"گروهی"}</TableCell><TableCell>{c._count.enrollments.toLocaleString("fa-IR")}</TableCell><TableCell>{(c.schedules.length + c.memberSchedules.length).toLocaleString("fa-IR")}</TableCell></TableRow>)}</TableBody></Table></Card>
    <div className="grid gap-4 md:grid-cols-3"><Button href="/attendances" variant="secondary"><ClipboardCheck size={17}/> حضور و غیاب</Button><Button href="/assessments" variant="secondary"><ClipboardCheck size={17}/> ارزیابی اعضا</Button><Button href="/schedules" variant="secondary"><CalendarDays size={17}/> برنامه کلاس‌ها</Button><Button href="/coach/workout-plans" variant="secondary"><Dumbbell size={17}/> برنامه‌های تمرینی</Button></div></div>;
}
