import { AlertTriangle, CheckCircle2, Flame, Info, Plus, Zap } from "lucide-react";

import { Card, Empty, SmallLink } from "./BodyUi";
import { ACTIVITY_LEVELS } from "@/lib/nutrition/bodyCalculator";
import { buildEnergyPicture } from "@/lib/energy/energyPicture";
import { formatPersianDate, formatPersianNumber } from "@/lib/formatters";

const n = formatPersianNumber;
const kcal = (v) => (v == null ? "—" : n(Math.round(v)));

const STORED_GOAL_LABELS = {
  loss: "کاهش وزن",
  gain: "افزایش وزن / حجم",
  maintain: "تثبیت وزن",
};

const VERDICT_STYLE = {
  success: { box: "bg-success-50 text-success-800", icon: CheckCircle2 },
  warning: { box: "bg-warning-50 text-warning-800", icon: AlertTriangle },
  info: { box: "bg-info-50 text-info-800", icon: Info },
};

function Signed({ value, digits = 0 }) {
  if (value == null) return <span>—</span>;
  if (value === 0) return <span>{n(0)}</span>;
  return (
    <span dir="ltr">
      {value > 0 ? "+" : "−"}
      {n(Math.abs(value), { maximumFractionDigits: digits })}
    </span>
  );
}

/** یک ردیف نوار افقی روی مقیاس مشترک کیلوکالری */
function BarRow({ label, value, max, barClass, note }) {
  if (value == null) return null;
  const pct = Math.max(2, Math.min(100, (value / max) * 100));

  return (
    <div>
      <div className="mb-1 flex items-center justify-between gap-2 text-[11px] font-bold">
        <span className="text-neutral-600">{label}</span>
        <span className="t-num text-neutral-900">
          {kcal(value)} <span className="text-[10px] font-bold text-neutral-400">kcal</span>
        </span>
      </div>
      <div className="h-2.5 overflow-hidden rounded-full bg-neutral-100" dir="rtl">
        <div className={`h-full rounded-full ${barClass}`} style={{ width: `${pct}%` }} />
      </div>
      {note && <div className="mt-1 text-[10px] font-medium text-neutral-400">{note}</div>}
    </div>
  );
}

function Stat({ label, children, hint }) {
  return (
    <div className="rounded-2xl border border-neutral-100 bg-neutral-50/60 px-4 py-3">
      <div className="text-[11px] font-semibold text-neutral-400">{label}</div>
      <div className="t-num mt-0.5 text-lg font-extrabold text-neutral-900">{children}</div>
      {hint && <div className="mt-0.5 text-[10px] font-medium leading-5 text-neutral-400">{hint}</div>}
    </div>
  );
}

/**
 * تراز انرژی: محاسبه‌گر ← برنامه‌ی غذایی ← تمرین ← نتیجه‌ی واقعی
 * همه‌ی عددها روی یک مقیاس کنار هم می‌آیند تا مربی ببیند هدف محاسبه‌شده کجای کار استفاده می‌شود.
 */
export default function EnergyBalanceCard({
  memberId,
  savedEnergy = null,
  energy = null,
  nutritionPlan = null,
  workoutPlan = null,
  weeklyRate = null,
  currentWeight = null,
}) {
  const planTarget = energy?.nutrition?.targetCalories ?? nutritionPlan?.targetCalories ?? null;
  const planIntake = energy?.nutrition?.dailyAverageCalories ?? null;
  const workoutWeekly = energy?.workout?.estimate?.weeklyKcal ?? null;

  const pic = buildEnergyPicture({
    saved: savedEnergy,
    planTarget,
    planIntake,
    workoutWeeklyKcal: workoutWeekly?.mid ?? null,
    weeklyRate,
    hasNutritionPlan: Boolean(nutritionPlan),
  });

  const activityLabel = ACTIVITY_LEVELS.find((a) => a.value === savedEnergy?.activityLevel)?.label;
  const weightChangedSinceSave =
    savedEnergy?.basedOnWeight != null &&
    currentWeight != null &&
    Math.abs(Number(currentWeight) - Number(savedEnergy.basedOnWeight)) >= 0.5;

  const scaleMax = Math.max(pic.bmr ?? 0, pic.tdee ?? 0, pic.calcTarget ?? 0, pic.planTarget ?? 0, pic.planIntake ?? 0) * 1.08 || 1;

  // رنگ نوار «دریافت برنامه»: وقتی از نگه‌دارنده بالاتر است و هدف کاهش وزن است، هشدار
  const intakeBar =
    pic.balance != null && pic.calcDelta != null && pic.calcDelta < -100 && pic.balance > 50
      ? "bg-warning-600"
      : "bg-primary-600";

  const missingPlanLinks = (!nutritionPlan || !workoutPlan) && (
    <div className="mt-4 flex flex-wrap gap-2">
      {!nutritionPlan && (
        <SmallLink href={`/nutrition-plans?memberId=${memberId}`} primary>
          <Plus size={14} />
          اختصاص برنامه غذایی
        </SmallLink>
      )}
      {!workoutPlan && (
        <SmallLink href={`/workout-plans?memberId=${memberId}`} primary>
          <Plus size={14} />
          اختصاص برنامه تمرینی
        </SmallLink>
      )}
    </div>
  );

  return (
    <Card
      icon={Zap}
      title="تراز انرژی"
      subtitle="محاسبه‌گر ← برنامه‌ی غذایی ← تمرین ← نتیجه‌ی واقعی"
    >
      {!pic.hasAnything ? (
        <>
          <Empty>
            هنوز داده‌ای برای تراز انرژی نیست. با محاسبه‌گر (پایین) کالری را حساب و «ذخیره نتایج» را بزنید، و برای شاگرد برنامه‌ی غذایی و تمرینی اختصاص دهید.
          </Empty>
          {missingPlanLinks}
        </>
      ) : (
        <div className="space-y-5">
          {/* ۱) نوارهای مقایسه‌ای روی یک مقیاس */}
          <div className="space-y-3.5">
            <BarRow label="متابولیسم پایه (BMR)" value={pic.bmr} max={scaleMax} barClass="bg-neutral-400" />
            <BarRow
              label="نگه‌دارنده (TDEE) — شامل فعالیت و تمرین"
              value={pic.tdee}
              max={scaleMax}
              barClass="bg-info-600"
              note={
                activityLabel
                  ? `سطح فعالیت محاسبه: ${activityLabel}${savedEnergy?.calculatedAt ? ` · ${formatPersianDate(savedEnergy.calculatedAt)}` : ""}`
                  : undefined
              }
            />
            <BarRow
              label={`هدف محاسبه‌شده${savedEnergy?.goalType ? ` (${STORED_GOAL_LABELS[savedEnergy.goalType] || ""})` : ""}`}
              value={pic.calcTarget}
              max={scaleMax}
              barClass="bg-success-600"
              note={
                pic.calcDelta != null
                  ? `${pic.calcDelta === 0 ? "برابر با نگه‌دارنده" : pic.calcDelta < 0 ? "کسری" : "مازاد"} نسبت به نگه‌دارنده: ${n(Math.abs(pic.calcDelta))} kcal`
                  : undefined
              }
            />
            <BarRow
              label="هدف ثبت‌شده در برنامه‌ی غذایی"
              value={pic.planTarget}
              max={scaleMax}
              barClass="bg-success-200"
            />
            <BarRow
              label="غذاهای برنامه (میانگین روزانه)"
              value={pic.planIntake}
              max={scaleMax}
              barClass={intakeBar}
              note={
                pic.intakeGap != null && pic.intakeGap !== 0
                  ? `${n(Math.abs(pic.intakeGap))} kcal ${pic.intakeGap < 0 ? "کمتر" : "بیشتر"} از هدف`
                  : undefined
              }
            />
          </div>

          {!savedEnergy && (
            <p className="rounded-2xl bg-neutral-50 px-4 py-3 text-[11px] font-medium leading-6 text-neutral-500">
              هنوز محاسبه‌ای ذخیره نشده است؛ بدون آن، نگه‌دارنده و هدف محاسبه‌شده نشان داده نمی‌شوند. از محاسبه‌گر پایین «ذخیره نتایج» را بزنید.
            </p>
          )}

          {/* ۲) تمرین + نتیجه */}
          <div className="grid gap-3 sm:grid-cols-3">
            <Stat
              label="کالری تمرین (برآورد)"
              hint={
                workoutPlan
                  ? "جزو نگه‌دارنده است و دوباره جمع نمی‌شود"
                  : "برنامه تمرینی تعیین نشده"
              }
            >
              {pic.workout.daily != null ? (
                <>
                  {kcal(pic.workout.daily)} <span className="text-[11px] font-bold text-neutral-400">kcal/روز</span>
                </>
              ) : (
                "—"
              )}
            </Stat>

            <Stat
              label="تراز پیش‌بینی‌شده"
              hint={
                pic.predictedWeekly != null
                  ? `یعنی حدود ${n(Math.abs(pic.predictedWeekly), { maximumFractionDigits: 2 })} کیلوگرم ${pic.predictedWeekly < 0 ? "کاهش" : "افزایش"} در هفته`
                  : "نیاز به محاسبه‌ی ذخیره‌شده و برنامه‌ی غذایی"
              }
            >
              {pic.balance != null ? (
                <>
                  <Signed value={pic.balance} /> <span className="text-[11px] font-bold text-neutral-400">kcal/روز</span>
                </>
              ) : (
                "—"
              )}
            </Stat>

            <Stat
              label="روند واقعی وزن"
              hint={
                pic.realTdee != null
                  ? `نگه‌دارنده‌ی واقعی تقریباً ${kcal(pic.realTdee)} kcal`
                  : "حداقل دو اندازه‌گیری با فاصله‌ی یک هفته لازم است"
              }
            >
              {pic.actualWeekly != null ? (
                <>
                  <Signed value={pic.actualWeekly} digits={2} />{" "}
                  <span className="text-[11px] font-bold text-neutral-400">kg/هفته</span>
                </>
              ) : (
                "—"
              )}
            </Stat>
          </div>

          {weightChangedSinceSave && (
            <div className="flex items-start gap-2 rounded-2xl bg-warning-50 px-4 py-3 text-[11px] font-bold leading-6 text-warning-800">
              <AlertTriangle size={15} className="mt-0.5 shrink-0" />
              وزن از زمان آخرین محاسبه تغییر کرده است؛ برای عدد دقیق‌تر دوباره محاسبه و ذخیره کنید.
            </div>
          )}

          {/* ۳) نتیجه‌گیری‌ها */}
          {pic.verdicts.length > 0 && (
            <div className="space-y-2">
              {pic.verdicts.map((v, i) => {
                const style = VERDICT_STYLE[v.tone] || VERDICT_STYLE.info;
                const Icon = style.icon;
                return (
                  <div key={i} className={`flex items-start gap-2.5 rounded-2xl px-4 py-3 text-xs font-bold leading-6 ${style.box}`}>
                    <Icon size={15} className="mt-1 shrink-0" />
                    <span>{v.text}</span>
                  </div>
                );
              })}
            </div>
          )}

          {energy?.balance?.warnings?.length > 0 && (
            <div className="space-y-1 rounded-2xl bg-neutral-50 px-4 py-3 text-[10px] font-medium leading-5 text-neutral-500">
              {energy.balance.warnings.map((w) => (
                <div key={w} className="flex gap-1.5">
                  <Flame size={11} className="mt-1 shrink-0" />
                  {w}
                </div>
              ))}
            </div>
          )}

          {missingPlanLinks}

          <p className="text-[10px] font-medium leading-5 text-neutral-400">
            هر ۷۷۰۰ کیلوکالری اختلاف تقریباً معادل یک کیلوگرم تغییر وزن بدن در نظر گرفته شده است. این برآورد فقط وقتی معنی دارد که شاگرد به برنامه پایبند باشد.
          </p>
        </div>
      )}
    </Card>
  );
}
