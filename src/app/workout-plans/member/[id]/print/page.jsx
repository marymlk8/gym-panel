"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Printer } from "lucide-react";
import { ExerciseDayTable, DaySummaryBar } from "@/components/workout-plans/ExerciseDayView";

export default function MemberWorkoutPlanPrintPage({ params }) {
  const [id, setId] = useState(null);
  const [plan, setPlan] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const resolved = await params;
      if (cancelled) return;
      setId(resolved.id);
      try {
        const res = await fetch(`/api/workout-plans/member/${resolved.id}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data?.error || "دریافت برنامه انجام نشد.");
        if (!cancelled) setPlan(data);
      } catch (err) {
        if (!cancelled) setError(err?.message || "خطا در دریافت برنامه.");
      }
    })();
    return () => { cancelled = true; };
  }, [params]);

  function printPage() { window.print(); }

  if (error) return <main dir="rtl" className="min-h-screen p-8 text-center font-bold text-red-600">{error}</main>;
  if (!plan) return <main dir="rtl" className="min-h-screen p-8 text-center font-bold text-neutral-500">در حال آماده‌سازی برنامه...</main>;

  const memberName = [plan.member?.firstname, plan.member?.lastname].filter(Boolean).join(" ") || "شاگرد";
  const coachName = [plan.coach?.firstname, plan.coach?.lastname].filter(Boolean).join(" ") || "—";

  return (
    <main dir="rtl" className="min-h-screen bg-neutral-100 px-3 py-5 text-neutral-900 md:px-8 print:bg-white print:p-0">
      <div className="mx-auto max-w-6xl print:max-w-none">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link href={`/workout-plans/member/${id}`} className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-xs font-black"><ArrowRight size={15}/> بازگشت</Link>
          <button onClick={printPage} className="inline-flex h-10 items-center gap-2 rounded-xl bg-neutral-900 px-5 text-xs font-black text-white"><Printer size={15}/> چاپ / ذخیره PDF</button>
        </div>

        <section className="print-sheet rounded-3xl border border-neutral-200 bg-white p-6 shadow-sm md:p-9 print:rounded-none print:border-0 print:p-7 print:shadow-none">
          <header className="border-b-2 border-neutral-900 pb-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-xs font-black text-neutral-500">برنامه تمرینی شاگرد</div>
                <h1 className="mt-1 text-3xl font-black">{plan.title}</h1>
                {plan.goal && <p className="mt-2 text-sm font-bold text-neutral-600">هدف: {plan.goal}</p>}
                {plan.description && <p className="mt-2 max-w-3xl text-sm leading-7 text-neutral-600">{plan.description}</p>}
              </div>
              <div className="text-left text-xs leading-6 text-neutral-500">
                <div>شاگرد: <b className="text-neutral-900">{memberName}</b></div>
                <div>مربی: <b className="text-neutral-900">{coachName}</b></div>
                {plan.tuitionPeriod && (
                  <div>دوره: <b className="text-neutral-900">{new Date(plan.tuitionPeriod.startDate).toLocaleDateString("fa-IR")} تا {new Date(plan.tuitionPeriod.endDate).toLocaleDateString("fa-IR")}</b></div>
                )}
              </div>
            </div>
          </header>

          <div className="mt-6 space-y-8">
            {(plan.days || []).map((day) => (
              <section key={day.id} className="break-inside-avoid">
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 border-b border-neutral-300 pb-2">
                  <h2 className="text-base font-black">روز {day.dayNumber}</h2>
                  <DaySummaryBar exercises={day.exercises || []} />
                </div>
                <div className="overflow-hidden rounded-xl border border-neutral-300">
                  <ExerciseDayTable exercises={day.exercises || []} dense />
                </div>
              </section>
            ))}
          </div>

          <footer className="mt-8 border-t border-neutral-200 pt-4 text-center text-[10px] text-neutral-400">
            این برنامه بر اساس اطلاعات ثبت‌شده در پنل مدیریت باشگاه تهیه شده است. رنگ‌بندی تمرین‌های سوپرست/دراپ‌ست/تری‌ست نشان‌دهنده‌ی اجرای پشت‌سرهم و بدون استراحت میان آن‌هاست.
          </footer>
        </section>
      </div>

      <style jsx global>{`
        @page { size: A4 landscape; margin: 10mm; }
        @media print {
          html, body { background: #fff !important; }
          body { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          .print-sheet { width: 100% !important; }
          table { page-break-inside: auto; }
          tr { page-break-inside: avoid; page-break-after: auto; }
          thead { display: table-header-group; }
        }
      `}</style>
    </main>
  );
}
