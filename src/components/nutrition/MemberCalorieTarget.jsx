
"use client";

import { useEffect, useMemo, useState } from "react";
import { Target } from "lucide-react";
import {
  ACTIVITY_LEVELS,
  GOAL_OPTIONS,
  calcPlan,
  defaultGoalFor,
} from "@/lib/nutrition/bodyCalculator";

const fa = (n) =>
  n == null || Number.isNaN(n)
    ? "—"
    : Number(n).toLocaleString("fa-IR", {
        maximumFractionDigits: 0,
      });

const selectClass =
  "h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm outline-none focus:border-emerald-500";

/**
 * هنگام چیدمان برنامه‌ی غذایی، کالری و ماکروی هدفِ یک شاگرد را
 * (با همان فرمول محاسبه‌گر کالری) کنار میانگین روزانه‌ی برنامه نشان می‌دهد
 * تا مربی مقدارها را با هدف تنظیم کند.
 *
 * dailyAverage: { calories, protein, carbs, fat } میانگین روزانه‌ی همین برنامه
 * initialMemberId: وقتی از صفحه‌ی شاگرد آمده‌ایم، شاگرد از قبل انتخاب شده است
 */
export default function MemberCalorieTarget({
  dailyAverage,
  initialMemberId,
}) {
  const [members, setMembers] = useState([]);
  const [memberId, setMemberId] = useState(
    initialMemberId ? String(initialMemberId) : ""
  );
  const [profile, setProfile] = useState(null);
  const [activity, setActivity] = useState("LIGHT");
  const [goal, setGoal] = useState("MAINTAIN");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [available, setAvailable] = useState(true);

  // فهرست شاگردها
  useEffect(() => {
    let cancelled = false;

    async function loadMembers() {
      try {
        const res = await fetch(
          "/api/nutrition-plans/calc-profile",
          {
            cache: "no-store",
          }
        );

        if (res.status === 401 || res.status === 403) {
          if (!cancelled) {
            setAvailable(false);
          }
          return;
        }

        const data = await res.json();

        if (!res.ok) {
          throw new Error(
            data?.error || "دریافت فهرست شاگردها انجام نشد."
          );
        }

        if (!cancelled) {
          setMembers(data.members || []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(
            err?.message || "خطا در دریافت فهرست شاگردها."
          );
        }
      }
    }

    loadMembers();

    return () => {
      cancelled = true;
    };
  }, []);

  // اطلاعات بدنی شاگرد انتخاب‌شده
  useEffect(() => {
    let cancelled = false;

    async function loadProfile() {
      if (!memberId) {
        return;
      }

      setLoading(true);
      setError("");

      try {
        const res = await fetch(
          `/api/nutrition-plans/calc-profile?memberId=${memberId}`,
          {
            cache: "no-store",
          }
        );

        const data = await res.json();

        if (!res.ok) {
          throw new Error(
            data?.error || "دریافت اطلاعات شاگرد انجام نشد."
          );
        }

        if (cancelled) return;

        setProfile(data);
        setActivity(
          data.profile?.suggestedActivity || "LIGHT"
        );
        setGoal(
          defaultGoalFor(data.profile?.fitnessGoal)
        );
      } catch (err) {
        if (!cancelled) {
          setProfile(null);
          setError(
            err?.message || "خطا در دریافت اطلاعات شاگرد."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadProfile();

    return () => {
      cancelled = true;
    };
  }, [memberId]);

  /*
   * وقتی memberId خالی می‌شود، profile باید null باشد.
   *
   * این کار را خارج از useEffect انجام نمی‌دهیم چون setState در render
   * هم می‌تواند باعث رندرهای زنجیره‌ای شود.
   *
   * در عوض، profile مؤثر را محاسبه می‌کنیم.
   */
  const effectiveProfile = memberId ? profile : null;

  const result = useMemo(() => {
    const p = effectiveProfile?.profile;

    if (!p) return null;

    return calcPlan({
      sex: p.sex || null,
      weightKg: p.weightKg,
      heightCm: p.heightCm,
      age: p.age,
      bodyFat: p.bodyFat,
      activity,
      goal,
    });
  }, [effectiveProfile, activity, goal]);

  if (!available) return null;

  const missing = [];

  if (effectiveProfile?.profile) {
    const p = effectiveProfile.profile;

    if (!p.sex) missing.push("جنسیت");
    if (p.weightKg == null) missing.push("وزن");
    if (p.heightCm == null) missing.push("قد");
    if (p.age == null) missing.push("سن");
  }

  const complete = result?.tdee != null;

  const rows = complete
    ? [
        ["کالری", dailyAverage?.calories, result.target, "kcal"],
        [
          "پروتئین",
          dailyAverage?.protein,
          result.macros.protein,
          "g",
        ],
        [
          "کربوهیدرات",
          dailyAverage?.carbs,
          result.macros.carbs,
          "g",
        ],
        ["چربی", dailyAverage?.fat, result.macros.fat, "g"],
      ]
    : [];

  return (
    <section className="space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/40 p-4 shadow-sm md:p-5">
      <div className="flex items-center gap-2">
        <Target size={18} className="text-emerald-700" />

        <h2 className="text-sm font-extrabold text-neutral-900">
          کالری هدف شاگرد (برای چیدمان برنامه)
        </h2>
      </div>

      <div className="grid gap-3 md:grid-cols-3">
        <label className="block space-y-1 md:col-span-1">
          <span className="text-[11px] font-extrabold text-neutral-600">
            شاگرد
          </span>

          <select
            className={selectClass}
            value={memberId}
            onChange={(e) => setMemberId(e.target.value)}
          >
            <option value="">انتخاب شاگرد...</option>

            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.firstname} {m.lastname}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-extrabold text-neutral-600">
            هدف
          </span>

          <select
            className={selectClass}
            value={goal}
            onChange={(e) => setGoal(e.target.value)}
            disabled={!effectiveProfile}
          >
            {GOAL_OPTIONS.map((g) => (
              <option key={g.value} value={g.value}>
                {g.label}
              </option>
            ))}
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[11px] font-extrabold text-neutral-600">
            سطح فعالیت
          </span>

          <select
            className={selectClass}
            value={activity}
            onChange={(e) => setActivity(e.target.value)}
            disabled={!effectiveProfile}
          >
            {ACTIVITY_LEVELS.map((a) => (
              <option key={a.value} value={a.value}>
                {a.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      {error && (
        <p className="text-xs font-bold text-red-600">
          {error}
        </p>
      )}

      {loading && (
        <p className="text-xs font-bold text-neutral-500">
          در حال دریافت اطلاعات شاگرد...
        </p>
      )}

      {!memberId && !loading && (
        <p className="text-[11px] font-medium text-neutral-500">
          شاگرد را انتخاب کنید تا کالری مورد نیازش بر اساس هدف و
          فعالیت محاسبه و با میانگین این برنامه مقایسه شود.
        </p>
      )}

      {effectiveProfile && missing.length > 0 && (
        <p className="text-xs font-bold text-amber-700">
          برای محاسبه این اطلاعات شاگرد ثبت نشده است:{" "}
          {missing.join("، ")}.
        </p>
      )}

      {effectiveProfile?.profile?.hasMedicalFlags && (
        <p className="text-xs font-bold text-amber-700">
          برای این شاگرد سابقه یا داروی پزشکی ثبت شده؛ عدد را با
          نظر متخصص تنظیم کنید.
        </p>
      )}

      {complete && (
        <>
          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {rows.map(([label, avg, target, unit]) => {
              const off =
                avg > 0 &&
                (avg > target * 1.1 ||
                  avg < target * 0.9);

              const diff =
                avg > 0
                  ? Math.round(avg - target)
                  : null;

              return (
                <div
                  key={label}
                  className="rounded-2xl border border-neutral-200 bg-white p-3 text-center"
                >
                  <div className="text-[11px] font-bold text-neutral-500">
                    {label} ({unit})
                  </div>

                  <div className="mt-1 text-lg font-extrabold text-emerald-700">
                    هدف: {fa(target)}
                  </div>

                  <div className="mt-0.5 text-[11px] font-bold text-neutral-500">
                    میانگین برنامه:{" "}
                    {avg > 0 ? fa(avg) : "—"}
                  </div>

                  {diff != null && (
                    <div
                      className={`mt-1 text-[11px] font-extrabold ${
                        off
                          ? "text-amber-600"
                          : "text-emerald-600"
                      }`}
                      dir="ltr"
                    >
                      {diff > 0
                        ? "+"
                        : diff < 0
                        ? "−"
                        : ""}
                      {fa(Math.abs(diff))}
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          <p className="text-[11px] font-medium text-neutral-500">
            نیاز روزانه (TDEE): {fa(result.tdee)} kcal — این عدد
            فقط یک برآورد است و تغییری در برنامه یا اطلاعات شاگرد
            ذخیره نمی‌کند.
          </p>

          {(result.warnings || []).map((w) => (
            <p
              key={w}
              className="text-[11px] font-bold text-amber-700"
            >
              {w}
            </p>
          ))}
        </>
      )}
    </section>
  );
}
