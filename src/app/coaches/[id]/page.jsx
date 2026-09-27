"use client";

import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Edit, UserRound } from "lucide-react";
import { use, useEffect, useState } from "react";
import { formatPersianDate } from "@/lib/formatters";
import { Alert, Badge, Button, Card, SectionHeader, StatCard } from "@/components/ui";

export default function CoachDetailsPage({ params }) {
  const { id } = use(params);
  const [coach, setCoach] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch(`/api/coaches/${id}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "خطا در دریافت اطلاعات مربی.");
        if (active) setCoach(data);
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [id]);

  if (loading) return <div dir="rtl" className="py-16 text-center text-sm font-bold text-text-muted">در حال دریافت اطلاعات مربی...</div>;
  if (error) return <div dir="rtl" className="space-y-4"><Button href="/coaches" variant="ghost" icon={<ArrowRight size={17} />}>بازگشت</Button><Alert variant="danger">{error}</Alert></div>;
  if (!coach) return null;

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="flex items-center gap-4">
          {coach.image ? <Image src={coach.image} alt="" width={64} height={64} unoptimized className="h-16 w-16 rounded-2xl object-cover" /> : <div className="flex h-16 w-16 items-center justify-center rounded-2xl bg-surface-muted"><UserRound className="text-text-muted" /></div>}
          <SectionHeader eyebrow="COACH PROFILE" title={`${coach.firstname} ${coach.lastname}`} description="پرونده و اطلاعات حرفه‌ای مربی" />
        </div>
        <Button href={`/coaches/${coach.id}/edit`} icon={<Edit size={17} />}>ویرایش</Button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard title="کلاس‌ها" value={coach._count?.classes?.toLocaleString("fa-IR") || "۰"} />
        <StatCard title="شهریه‌ها" value={coach._count?.tuitions?.toLocaleString("fa-IR") || "۰"} />
        <StatCard title="قالب‌های برنامه" value={coach._count?.WorkoutPlanTemplate?.toLocaleString("fa-IR") || "۰"} />
        <StatCard title="برنامه‌های اختصاصی" value={coach._count?.MemberWorkoutPlan?.toLocaleString("fa-IR") || "۰"} />
      </div>

      <Card>
        <SectionHeader eyebrow="IDENTITY" title="اطلاعات اصلی" />
        <div className="grid gap-5 md:grid-cols-2">
          <Info label="نام" value={coach.firstname} />
          <Info label="نام خانوادگی" value={coach.lastname} />
          <Info label="کد ملی" value={coach.nationalCode} ltr />
          <Info label="شماره موبایل" value={coach.phone} ltr />
          <Info label="تاریخ تولد" value={coach.birthDay ? formatPersianDate(coach.birthDay) : "—"} />
        </div>
      </Card>

      <Card>
        <SectionHeader eyebrow="PROFESSIONAL" title="اطلاعات حرفه‌ای" />
        <div className="grid gap-5 md:grid-cols-2">
          <Info label="تحصیلات" value={coach.education} />
          <Info label="رشته تحصیلی" value={coach.fieldOfStudy} />
          <Info label="تخصص" value={coach.specialization} />
          <Info label="سابقه مربیگری" value={coach.teachingYears == null ? "—" : `${coach.teachingYears.toLocaleString("fa-IR")} سال`} />
        </div>
      </Card>

      <Card>
        <SectionHeader eyebrow="PROFILE" title="اطلاعات تکمیلی" />
        <div className="space-y-5">
          <Info label="آدرس" value={coach.address} />
          <Info label="معرفی / درباره مربی" value={coach.bio} />
        </div>
      </Card>
    </div>
  );
}

function Info({ label, value, ltr = false }) {
  return <div><div className="mb-1 text-xs font-bold text-text-muted">{label}</div><div dir={ltr ? "ltr" : undefined} className="text-sm font-extrabold text-text">{value || "—"}</div></div>;
}
