"use client";

import Link from "next/link";
import { ArrowRight, Printer } from "lucide-react";
import { mealLabel } from "@/lib/nutrition/nutritionPlan";
import {
  calculateDayTotals,
  calculateItemNutrition,
  UNIT_LABELS,
} from "@/lib/nutrition/calculator";
import { formatPersianDate } from "@/lib/formatters";

function fa(n) {
  if (n == null || Number.isNaN(Number(n))) return "—";
  return new Intl.NumberFormat("fa-IR", { maximumFractionDigits: 1 }).format(n);
}

/**
 * برگه‌ی چاپ «برنامه غذایی اختصاص‌یافته به شاگرد».
 * plan باید شامل days/meals/items(+food)، totals و shoppingList باشد (خروجی withTotals + toPlain).
 */
export default function NutritionPrintSheet({ plan, backHref }) {
  const memberName =
    [plan.member?.firstname, plan.member?.lastname].filter(Boolean).join(" ") || "—";
  const coachName =
    [plan.coach?.firstname, plan.coach?.lastname].filter(Boolean).join(" ") || "—";
  const period = plan.tuitionPeriod
    ? `${formatPersianDate(plan.tuitionPeriod.startDate)} تا ${formatPersianDate(plan.tuitionPeriod.endDate)}`
    : null;

  const average = plan.totals?.dailyAverage;
  const summary = average
    ? [
        ["کالری", average.calories, plan.targetCalories, "kcal"],
        ["پروتئین", average.protein, plan.targetProtein, "g"],
        ["کربوهیدرات", average.carbs, plan.targetCarbs, "g"],
        ["چربی", average.fat, plan.targetFat, "g"],
        ["فیبر", average.fiber, null, "g"],
      ]
    : [];

  const days = (plan.days || []).map((day) => ({
    ...day,
    rows: (day.meals || []).flatMap((meal) =>
      (meal.items || []).map((item) => ({ meal, item }))
    ),
  }));

  return (
    <main
      dir="rtl"
      data-theme="emerald"
      className="min-h-screen bg-neutral-100 px-3 py-5 text-neutral-900 md:px-8 print:bg-white print:p-0"
    >
      <div className="mx-auto max-w-5xl print:max-w-none">
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-2 print:hidden">
          <Link
            href={backHref}
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-xs font-extrabold"
          >
            <ArrowRight size={15} /> بازگشت به پرونده‌ی شاگرد
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="ui-btn ui-btn-primary inline-flex h-10 items-center gap-2 px-5 text-xs"
          >
            <Printer size={15} /> چاپ / ذخیره PDF
          </button>
        </div>

        <section className="print-sheet rounded-2xl border border-neutral-200 bg-white p-6 shadow-sm md:p-9 print:rounded-none print:border-0 print:p-7 print:shadow-none">
          <header className="border-b-2 border-neutral-900 pb-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="text-xs font-extrabold text-neutral-500">برنامه غذایی اختصاصی</div>
                <h1 className="mt-1 text-3xl font-extrabold">{plan.title}</h1>
                {plan.description && (
                  <p className="mt-2 max-w-3xl text-sm leading-7 text-neutral-600">{plan.description}</p>
                )}
              </div>
              <div className="text-left text-xs leading-6 text-neutral-500">
                <div>شاگرد: <b className="text-neutral-900">{memberName}</b></div>
                <div>مربی: <b className="text-neutral-900">{coachName}</b></div>
                {plan.tuitionPeriod?.class?.title && (
                  <div>کلاس: <b className="text-neutral-900">{plan.tuitionPeriod.class.title}</b></div>
                )}
                {period && <div>دوره: <b className="text-neutral-900">{period}</b></div>}
              </div>
            </div>
          </header>

          {summary.length > 0 && (
            <section className="mt-6 break-inside-avoid rounded-xl border border-neutral-300 p-4">
              <h2 className="mb-2 text-sm font-extrabold">
                خلاصه‌ی تغذیه‌ای (میانگین روزانه){plan.targetCalories != null ? " در مقایسه با هدف شاگرد" : ""}
              </h2>
              <div className="grid grid-cols-5 gap-2 text-center text-xs">
                {summary.map(([label, value, target, unit]) => (
                  <div key={label} className="rounded-lg bg-neutral-50 p-2">
                    <div className="font-extrabold">{fa(value)}</div>
                    <div className="text-[11px] text-neutral-500">{label} ({unit})</div>
                    {target != null && (
                      <div className="text-[11px] text-neutral-400">هدف: {fa(target)}</div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          )}

          <div className="mt-6 space-y-7">
            {days.map((day) => {
              const dayTotals = calculateDayTotals(day);
              return (
                <section key={day.id} className="break-inside-avoid">
                  <div className="mb-2 flex items-center justify-between border-b border-neutral-300 pb-2">
                    <h2 className="text-base font-extrabold">روز {fa(day.dayNumber)}</h2>
                    <span className="text-[11px] text-neutral-500">
                      {fa(day.rows.length)} مورد غذایی · {fa(dayTotals.calories)} kcal
                    </span>
                  </div>
                  <div className="overflow-hidden rounded-xl border border-neutral-300">
                    <table className="ui-table w-full border-collapse text-right text-sm">
                      <thead className="bg-neutral-100 print:bg-neutral-100">
                        <tr className="border-b border-neutral-300">
                          <th className="w-[18%] px-3 py-2.5 font-extrabold">وعده</th>
                          <th className="w-[30%] px-3 py-2.5 font-extrabold">ماده غذایی</th>
                          <th className="w-[16%] px-3 py-2.5 font-extrabold">مقدار</th>
                          <th className="w-[14%] px-3 py-2.5 font-extrabold">کالری</th>
                          <th className="px-3 py-2.5 font-extrabold">توضیحات</th>
                        </tr>
                      </thead>
                      <tbody>
                        {day.rows.length ? (
                          day.rows.map(({ meal, item }) => {
                            const nutrition = calculateItemNutrition(item.food, item.quantity, item.unit);
                            return (
                              <tr key={item.id} className="border-b border-neutral-200 last:border-b-0">
                                <td className="px-3 py-2.5 align-top font-bold">{mealLabel(meal.type)}</td>
                                <td className="px-3 py-2.5 align-top font-extrabold">{item.food?.name || item.name || "—"}</td>
                                <td className="px-3 py-2.5 align-top font-bold">
                                  {fa(item.quantity)} {UNIT_LABELS[item.unit] || ""}
                                </td>
                                <td className="px-3 py-2.5 align-top font-bold">{nutrition ? fa(nutrition.calories) : "—"}</td>
                                <td className="px-3 py-2.5 align-top text-neutral-600">{item.note || meal.note || "—"}</td>
                              </tr>
                            );
                          })
                        ) : (
                          <tr>
                            <td colSpan="5" className="px-3 py-5 text-center text-xs text-neutral-400">
                              برای این روز ماده غذایی ثبت نشده است.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>
              );
            })}
          </div>

          {plan.shoppingList?.length > 0 && (
            <section className="mt-7 break-inside-avoid">
              <h2 className="mb-2 border-b border-neutral-300 pb-2 text-base font-extrabold">لیست خرید هفتگی</h2>
              <div className="space-y-4">
                {plan.shoppingList.map((week) => (
                  <div key={week.weekNumber}>
                    <h3 className="mb-1 text-xs font-extrabold text-neutral-600">هفته {fa(week.weekNumber)}</h3>
                    <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
                      {week.items.map((item) => (
                        <div
                          key={item.foodId}
                          className="flex items-center justify-between rounded-lg border border-neutral-200 px-2 py-1.5 text-xs"
                        >
                          <span className="font-bold">{item.name}</span>
                          <span className="text-neutral-500">
                            {fa(item.amount)} {item.baseUnit === "GRAM" ? "گرم" : "میلی‌لیتر"}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <footer className="mt-8 border-t border-neutral-200 pt-4 text-center text-[11px] text-neutral-400">
            این برنامه بر اساس اطلاعات ثبت‌شده در پنل مدیریت باشگاه و برای همین شاگرد تهیه شده است.
          </footer>
        </section>
      </div>

      <style jsx global>{`
        @page { size: A4 portrait; margin: 12mm; }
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
