"use client";

import { useMemo, useState } from "react";
import { Flame, Info } from "lucide-react";
import { estimatePlan, suggestActivityLabel } from "@/lib/workout/energyEstimate";
import { formatPersianNumber } from "@/lib/formatters";

/**
 * برآورد انرژی مصرفی برنامه‌ی تمرین شاگرد (تقریبی، روش MET).
 * روی همان برنامه‌ی در حال ویرایش محاسبه می‌شود، پس با تغییر حرکت‌ها زنده به‌روز می‌شود.
 */
export default function WorkoutEnergyCard({ days = [], defaultWeight = null }) {
  const n = formatPersianNumber;
  const [weight, setWeight] = useState(defaultWeight != null ? String(defaultWeight) : "");
  const estimate = useMemo(() => estimatePlan(days, weight), [days, weight]);

  if (estimate.sessionsPerWeek === 0) return null;

  const range = (k) => (k ? `${n(k.low)} تا ${n(k.high)}` : "—");
  const activity = suggestActivityLabel(estimate.sessionsPerWeek);

  return (
    <section className="ui-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
            <Flame size={18} />
          </span>
          <div>
            <h2 className="t-section-title">برآورد انرژی مصرفی برنامه</h2>
            <p className="text-[11px] font-medium text-neutral-400">تقریبی؛ بر اساس ست، تکرار، استراحت و شدت تمرین</p>
          </div>
        </div>
        <label className="flex items-center gap-2 text-[11px] font-bold text-neutral-500">
          وزن شاگرد
          <input
            type="number"
            inputMode="decimal"
            min="20"
            max="300"
            value={weight}
            onChange={(e) => setWeight(e.target.value)}
            placeholder="کیلوگرم"
            className="h-10 w-24 rounded-xl border border-neutral-200 bg-white px-3 text-xs font-bold text-neutral-800 outline-none focus:border-primary-500 focus:ring-2 focus:ring-primary-100"
          />
        </label>
      </div>

      {!estimate.weeklyKcal ? (
        <p className="rounded-2xl bg-neutral-50 px-4 py-4 text-center text-xs font-medium text-neutral-400">
          برای برآورد کالری، وزن شاگرد را وارد کنید.
        </p>
      ) : (
        <>
          <div className="overflow-hidden rounded-2xl border border-neutral-100">
            <table className="w-full text-xs">
              <thead className="bg-neutral-50 text-[11px] font-bold text-neutral-400">
                <tr>
                  <th className="px-4 py-2.5 text-right">روز</th>
                  <th className="px-4 py-2.5 text-right">مدت تقریبی</th>
                  <th className="px-4 py-2.5 text-right">کالری (کیلوکالری)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-100">
                {estimate.perDay.map((d, i) =>
                  d.minutes == null ? null : (
                    <tr key={d.dayNumber ?? i}>
                      <td className="px-4 py-2.5 font-extrabold text-neutral-800">روز {n(d.dayNumber)}</td>
                      <td className="px-4 py-2.5 font-medium text-neutral-600">{n(d.minutes)} دقیقه</td>
                      <td className="px-4 py-2.5 font-bold text-neutral-800">{range(d.kcal)}</td>
                    </tr>
                  )
                )}
              </tbody>
              <tfoot className="bg-primary-50/60">
                <tr>
                  <td className="px-4 py-3 font-extrabold text-primary-800">جمع هفتگی</td>
                  <td className="px-4 py-3 font-bold text-primary-800">{n(estimate.weeklyMinutes)} دقیقه</td>
                  <td className="px-4 py-3 font-extrabold text-primary-800">{range(estimate.weeklyKcal)}</td>
                </tr>
              </tfoot>
            </table>
          </div>

          {activity && (
            <p className="mt-3 text-[11px] font-bold leading-6 text-neutral-600">
              با {n(estimate.sessionsPerWeek)} روز تمرین در هفته، در کارت کالری پرونده‌ی شاگرد سطح «{activity}» متناسب است.
            </p>
          )}
        </>
      )}

      <div className="mt-3 flex items-start gap-2 text-[10px] font-medium leading-5 text-neutral-400">
        <Info size={13} className="mt-0.5 shrink-0" />
        <p>
          برآورد با فرض اجرای هر روز تمرین یک‌بار در هفته و بدون گرم‌کردن و سرد‌کردن است؛ دقت آن حدود ±۲۰ تا ۳۰٪ است.
          ضریب فعالیت کارت کالری همین انرژی را از قبل در خود دارد، پس این عدد را روی کالری هدف اضافه نکنید.
          {estimate.assumed && " برای بعضی حرکت‌ها ست، تکرار یا استراحت ثبت نشده و مقدار معمول (۳ ست، ۱۰ تکرار، ۷۵ ثانیه) فرض شده است."}
        </p>
      </div>
    </section>
  );
}
