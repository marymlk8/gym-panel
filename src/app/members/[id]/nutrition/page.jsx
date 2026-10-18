import Link from "next/link";
import { Pencil, Printer, Utensils } from "lucide-react";
import { auth } from "@/lib/auth/auth";
import { Button } from "@/components/ui";
import MemberShell from "../components/MemberShell";
import { mealLabel } from "@/lib/nutrition/nutritionPlan";
import {
  UNIT_LABELS,
  calculateDayTotals,
  calculateMealTotals,
  calculatePlanTotals,
} from "@/lib/nutrition/calculator";
import { findMemberPlan } from "@/lib/nutrition/memberNutritionPlan";
import { notFound } from "next/navigation";
import { coachCanAccessMemberPlan } from "@/lib/plans/activePlan";
import { getSessionCoach, coachOwnsPeriod } from "@/lib/auth/coachGuard";
import { formatPersianDate, formatPersianNumber } from "@/lib/formatters";
import MemberFitPanel from "@/components/nutrition/MemberFitPanel";

export default async function MemberNutritionPage({ params, searchParams }) {
  const { id } = await params;
  const query = (await searchParams) || {};
  const memberId = Number(id);
  const requestedPlanId = Number(query.plan);

  const [plan, session] = await Promise.all([
    Number.isInteger(memberId)
      ? findMemberPlan(memberId, Number.isInteger(requestedPlanId) && requestedPlanId > 0 ? requestedPlanId : null)
      : null,
    auth(),
  ]);

  // منشی فقط می‌بیند و چاپ می‌گیرد؛ ویرایش برای ادمین و مربی است (چک واقعی در API)
  const role = session?.user?.role;

  // مربی فقط برنامه‌ی متعلق به خودش را می‌بیند.
  if (plan && role === "COACH") {
    const me = await getSessionCoach();
    if (!me || !(await coachCanAccessMemberPlan(me.coachId, plan, coachOwnsPeriod))) notFound();
  }
  const canEdit = role === "ADMIN" || role === "COACH";

  const n = formatPersianNumber;
  const dailyAverage = plan ? calculatePlanTotals(plan).dailyAverage : null;
  const avg = dailyAverage ? Math.round(dailyAverage.calories) : 0;
  const target = plan?.targetCalories ?? null;
  const diff = target != null && avg > 0 ? avg - target : null;
  const calorieOk = diff != null && Math.abs(diff) <= target * 0.1;
  const macroRows = [
    { label: "پروتئین", target: plan?.targetProtein ?? null, avg: dailyAverage?.protein ?? 0 },
    { label: "کربوهیدرات", target: plan?.targetCarbs ?? null, avg: dailyAverage?.carbs ?? 0 },
    { label: "چربی", target: plan?.targetFat ?? null, avg: dailyAverage?.fat ?? 0 },
  ];
  const SOURCE_LABELS = { template: "از قالب برنامه", manual: "ثبت‌شده توسط مربی", calculator: "از محاسبه‌گر بدنی" };
  const sourceText =
    target != null && plan?.targetSource
      ? `${SOURCE_LABELS[plan.targetSource] || ""}${plan.targetSetAt ? ` · ${formatPersianDate(plan.targetSetAt)}` : ""}`
      : null;

  return (
    <MemberShell memberId={memberId} activeTab="nutrition" nutritionPlanId={plan?.id ?? null}>
      {!plan ? (
        <div className="ui-card px-5 py-12 text-center">
          <Utensils className="mx-auto mb-3 text-text-muted" size={26} />
          <p className="text-sm font-bold text-foreground">برنامه غذایی‌ای برای این شاگرد تعیین نشده است</p>
          <p className="mt-1.5 text-xs text-text-muted">از بخش برنامه‌های غذایی، یک قالب را به این شاگرد اختصاص بدهید.</p>
          <Link href={`/nutrition-plans?memberId=${memberId}`} className="mt-4 inline-flex rounded-xl bg-primary-800 px-4 py-2 text-xs font-bold text-white hover:bg-primary-900">
            رفتن به برنامه‌های غذایی
          </Link>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="ui-card p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-base font-extrabold text-foreground">{plan.title}</h2>
                {plan.description && <p className="mt-1.5 text-xs leading-6 text-text-secondary">{plan.description}</p>}
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                {canEdit && (
                  <Button
                    href={`/members/${memberId}/nutrition/edit?plan=${plan.id}`}
                    size="sm"
                    icon={<Pencil size={15} />}
                  >
                    ویرایش برنامه
                  </Button>
                )}
                <Button
                  href={`/members/${memberId}/nutrition/print?plan=${plan.id}`}
                  size="sm"
                  variant="secondary"
                  icon={<Printer size={15} />}
                >
                  چاپ برنامه
                </Button>
              </div>
            </div>

            <p className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-text-muted">
              {plan.coach && <span>مربی: {plan.coach.firstname} {plan.coach.lastname}</span>}
              {plan.tuitionPeriod?.class?.title && <span>کلاس: {plan.tuitionPeriod.class.title}</span>}
              {plan.tuitionPeriod && (
                <span>
                  دوره: {formatPersianDate(plan.tuitionPeriod.startDate)} تا {formatPersianDate(plan.tuitionPeriod.endDate)}
                </span>
              )}
            </p>

            {plan.template?.id && (
              <Link
                href={`/nutrition-plans/${plan.template.id}?memberId=${memberId}`}
                className="mt-3 inline-flex rounded-xl border border-border-soft px-3 py-1.5 text-[11px] font-bold text-primary-800 hover:bg-primary-50"
              >
                مشاهده قالب اصلی با کالری هدف این شاگرد
              </Link>
            )}
          </div>

          {/* یک کارت خلاصه: «هدف ثبت‌شده روی برنامه» در برابر «میانگین برنامه» */}
          <div className="ui-card p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="text-xs font-extrabold text-foreground">هدف ثبت‌شده و میانگین برنامه</p>
              {sourceText && <p className="text-[11px] font-medium text-text-muted">{sourceText}</p>}
            </div>

            <div className="mt-3 grid grid-cols-3 gap-3">
              <div className="rounded-2xl bg-primary-50 px-4 py-3">
                <div className="text-[11px] font-semibold text-primary-800/70">هدف کالری</div>
                <div className="mt-0.5 text-lg font-extrabold text-primary-800">{target != null ? n(target) : "ثبت نشده"}</div>
              </div>
              <div className="rounded-2xl bg-neutral-50 px-4 py-3">
                <div className="text-[11px] font-semibold text-neutral-400">میانگین برنامه</div>
                <div className="mt-0.5 text-lg font-extrabold text-neutral-900">{avg > 0 ? n(avg) : "—"}</div>
              </div>
              <div className={`rounded-2xl px-4 py-3 ${diff == null ? "bg-neutral-50" : calorieOk ? "bg-success-50" : "bg-warning-50"}`}>
                <div className="text-[11px] font-semibold text-neutral-400">اختلاف</div>
                <div className="mt-0.5 text-lg font-extrabold text-neutral-900" dir="ltr">
                  {diff == null ? "—" : `${diff > 0 ? "+" : diff < 0 ? "−" : ""}${n(Math.abs(diff))}`}
                </div>
              </div>
            </div>

            {macroRows.some((r) => r.target != null) && (
              <div className="mt-3 grid grid-cols-3 gap-3">
                {macroRows.map((r) => (
                  <div key={r.label} className="rounded-2xl bg-neutral-50 px-4 py-2.5">
                    <div className="text-[11px] font-semibold text-neutral-400">{r.label} (گرم)</div>
                    <div className="mt-0.5 text-sm font-extrabold text-neutral-900">
                      {r.avg > 0 ? n(Math.round(r.avg)) : "—"}
                      {r.target != null && <span className="mr-1 text-[11px] font-medium text-text-muted">از {n(r.target)}</span>}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* فقط یک جمله‌ی وضعیت */}
            {target == null ? (
              <p className="mt-3 text-[11px] font-medium text-text-muted">
                برای این برنامه هدفی ثبت نشده است.
                {canEdit && (
                  <>
                    {" "}
                    <Link href={`/members/${memberId}/nutrition/edit?plan=${plan.id}`} className="font-bold text-primary-800 underline underline-offset-2">
                      ثبت هدف
                    </Link>
                  </>
                )}
              </p>
            ) : diff == null ? null : calorieOk ? (
              <p className="mt-3 text-[11px] font-bold text-success-700">میانگین کالری برنامه در محدوده‌ی ±۱۰٪ هدف است.</p>
            ) : (
              <p className="mt-3 flex flex-wrap items-center gap-2 text-[11px] font-bold text-warning-800">
                میانگین کالری برنامه {n(Math.abs(diff))} کیلوکالری {diff > 0 ? "بیشتر" : "کمتر"} از هدف است (بیش از ۱۰٪)؛ مقدار یا نوع وعده‌ها را تنظیم کنید.
                {canEdit && (
                  <Link href={`/members/${memberId}/nutrition/edit?plan=${plan.id}`} className="underline underline-offset-2">
                    رفتن به ویرایش
                  </Link>
                )}
              </p>
            )}
          </div>

          {/* مقایسه‌ی همه‌ی خروجی‌های محاسبه‌گر بدنی (کالری، ماکروها، فیبر، سطح) با میانگین برنامه */}
          <MemberFitPanel
            memberId={memberId}
            dailyAverage={dailyAverage}
            lockBasis
            applyToPlan
            canApply={canEdit}
            collapsible
            planTargetCalories={target}
          />

          {plan.days.length === 0 ? (
            <p className="ui-card px-5 py-8 text-center text-xs font-medium text-text-muted">این برنامه هنوز روزی ندارد.</p>
          ) : (
            plan.days.map((day) => {
              const dayTotals = calculateDayTotals(day);
              return (
                <section key={day.id} className="ui-card overflow-hidden">
                  <h3 className="flex items-center justify-between gap-3 border-b border-border-soft px-5 py-3 text-sm font-extrabold text-foreground">
                    <span>روز {n(day.dayNumber)}</span>
                    {dayTotals.calories > 0 && (
                      <span className="text-[11px] font-bold text-text-muted">
                        {n(Math.round(dayTotals.calories))} kcal · پروتئین {n(Math.round(dayTotals.protein))} · کربو {n(Math.round(dayTotals.carbs))} · چربی {n(Math.round(dayTotals.fat))}
                      </span>
                    )}
                  </h3>
                  <div className="divide-y divide-border-soft">
                    {day.meals.map((meal) => {
                      const mealTotals = calculateMealTotals(meal);
                      return (
                        <div key={meal.id} className="px-5 py-3.5">
                          <p className="flex items-center justify-between gap-3 text-xs font-extrabold text-primary-800">
                            <span>{mealLabel(meal.type)}</span>
                            {mealTotals.calories > 0 && (
                              <span className="text-[11px] font-bold text-text-muted">
                                {n(Math.round(mealTotals.calories))} kcal · پروتئین {n(Math.round(mealTotals.protein))}
                              </span>
                            )}
                          </p>
                          {meal.items.length === 0 ? (
                            <p className="mt-1 text-[11px] text-text-muted">موردی ثبت نشده است.</p>
                          ) : (
                            <ul className="mt-2 space-y-1.5">
                              {meal.items.map((item) => (
                                <li key={item.id} className="flex items-baseline justify-between gap-3 text-xs">
                                  <span className="font-bold text-foreground">
                                    {item.name}
                                    {item.note && <span className="mr-2 font-medium text-text-muted">{item.note}</span>}
                                  </span>
                                  <span className="shrink-0 font-medium text-text-secondary">
                                    {n(item.quantity)} {UNIT_LABELS[item.unit] || item.unit}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          )}
                          {meal.note && <p className="mt-2 text-[11px] text-text-secondary">{meal.note}</p>}
                        </div>
                      );
                    })}
                    {day.meals.length === 0 && (
                      <p className="px-5 py-5 text-center text-[11px] text-text-muted">وعده‌ای برای این روز ثبت نشده است.</p>
                    )}
                  </div>
                </section>
              );
            })
          )}
        </div>
      )}
    </MemberShell>
  );
}
