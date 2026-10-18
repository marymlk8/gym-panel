
"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { ArrowRight, UserPlus } from "lucide-react";
import MemberFitPanel from "@/components/nutrition/MemberFitPanel";

function getInitialMemberId() {
  if (typeof window === "undefined") {
    return "";
  }

  const id = Number(
    new URLSearchParams(window.location.search).get("memberId")
  );

  return Number.isInteger(id) && id > 0 ? String(id) : "";
}

function getInitialLocked() {
  return Boolean(getInitialMemberId());
}

function normalizeTargetValue(value) {
  return value ?? "";
}

export default function AssignNutritionPlanPage({ params }) {
  const router = useRouter();
  const [id, setId] = useState(null);
  const [done, setDone] = useState(false);
  const [data, setData] = useState(null);

  const [memberId, setMemberId] = useState(getInitialMemberId);
  const [periodId, setPeriodId] = useState("");

  const [targetCalories, setTargetCalories] = useState("");
  const [targetProtein, setTargetProtein] = useState("");
  const [targetCarbs, setTargetCarbs] = useState("");
  const [targetFat, setTargetFat] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [unpaidWarning, setUnpaidWarning] = useState(null);

  const [locked, setLocked] = useState(getInitialLocked);

  /*
   * دریافت اطلاعات برنامه و شاگردها
   */
  useEffect(() => {
    let cancelled = false;

    async function loadData() {
      try {
        const resolvedParams = await Promise.resolve(params);
        const routeId = resolvedParams?.id;

        if (!routeId) {
          throw new Error("شناسه برنامه غذایی معتبر نیست.");
        }

        if (cancelled) {
          return;
        }

        setId(routeId);

        const res = await fetch(
          `/api/nutrition-plans/${routeId}/assign`,
          {
            cache: "no-store",
          }
        );

        const json = await res.json().catch(() => null);

        if (res.status === 409 && json?.code === "PLAN_NOT_PAID") {
        setUnpaidWarning({ message: json.error, price: json.price });
        return;
      }

      if (!res.ok) {
          throw new Error(
            json?.error ||
              "دریافت اطلاعات اختصاص انجام نشد."
          );
        }

        if (cancelled) {
          return;
        }

        setData(json);
      } catch (err) {
        if (!cancelled) {
          setError(
            err?.message ||
              "دریافت اطلاعات اختصاص انجام نشد."
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadData();

    return () => {
      cancelled = true;
    };
  }, [params]);

  /*
   * شاگرد انتخاب‌شده
   */
  const selectedMember = useMemo(() => {
    if (!data?.members?.length || !memberId) {
      return null;
    }

    return (
      data.members.find(
        (member) =>
          Number(member.id) === Number(memberId)
      ) || null
    );
  }, [data, memberId]);

  /*
   * اگر memberId از URL آمده باشد و شاگرد در لیست پیدا شود،
   * آن شاگرد قفل می‌شود.
   *
   * توجه:
   * این effect فقط بعد از دریافت اطلاعات سرور اجرا می‌شود.
   * setState داخل callback async انجام می‌شود تا با rule جدید
   * set-state-in-effect تداخل نداشته باشد.
   */
  useEffect(() => {
    if (!data?.members?.length || !memberId) {
      return;
    }

    const preselected = data.members.find(
      (member) =>
        Number(member.id) === Number(memberId)
    );

    if (!preselected) {
      return;
    }

    const singlePeriod =
      preselected.tuitionPeriods?.length === 1
        ? preselected.tuitionPeriods[0]
        : null;

    queueMicrotask(() => {
      setLocked(true);

      if (
        singlePeriod &&
        !periodId
      ) {
        setPeriodId(String(singlePeriod.id));
      }
    });
  }, [data, memberId, periodId]);

  /*
   * مقدارهای هدف تغذیه‌ای قالب.
   *
   * اگر کاربر قبلاً چیزی وارد کرده باشد، آن مقدار دست‌نخورده
   * می‌ماند. فقط مقدار خالی از مقدار قالب پر می‌شود.
   */
  useEffect(() => {
    if (!data?.template) {
      return;
    }

    const template = data.template;
    const avg = data.dailyAverage || {};
    // اگر قالب هدف ثبت‌شده ندارد، میانگین واقعی قالب پیشنهاد اولیه است (قابل ویرایش)
    const pick = (stored, average) =>
      stored != null ? stored : average > 0 ? Math.round(average) : "";

    queueMicrotask(() => {
      setTargetCalories((c) => (c === "" ? pick(template.targetCalories, avg.calories) : c));
      setTargetProtein((c) => (c === "" ? pick(template.targetProtein, avg.protein) : c));
      setTargetCarbs((c) => (c === "" ? pick(template.targetCarbs, avg.carbs) : c));
      setTargetFat((c) => (c === "" ? pick(template.targetFat, avg.fat) : c));
    });
  }, [data]);

  // دکمه‌ی «استفاده از این اعداد» در پنل تناسب: فقط فیلدها را پر می‌کند؛ ثبت با «اختصاص برنامه» است.
  function useSuggestedTargets(values) {
    setTargetCalories(String(values.targetCalories ?? ""));
    setTargetProtein(String(values.targetProtein ?? ""));
    setTargetCarbs(String(values.targetCarbs ?? ""));
    setTargetFat(String(values.targetFat ?? ""));
  }

  function selectMember(value) {
    setMemberId(value);
    setPeriodId("");
    setMessage("");
    setLocked(false);
  }

  /*
   * وقتی فقط یک دوره فعال وجود دارد،
   * آن دوره به‌صورت پیش‌فرض انتخاب می‌شود.
   */
  const availablePeriods =
    selectedMember?.tuitionPeriods || [];

  const effectivePeriodId = periodId
    ? periodId
    : availablePeriods.length === 1
      ? String(availablePeriods[0].id)
      : "";

  const canSubmit = Boolean(
    memberId && effectivePeriodId
  );

  async function assign(event, confirmUnpaid = false) {
    event?.preventDefault?.();

    if (saving || done) {
      return;
    }

    setSaving(true);
    setError("");
    setMessage("");

    try {
      if (!id) {
        throw new Error(
          "شناسه برنامه غذایی مشخص نیست."
        );
      }

      if (!memberId) {
        throw new Error("شاگرد را انتخاب کنید.");
      }

      if (!effectivePeriodId) {
        throw new Error(
          "دوره شهریه فعال را انتخاب کنید."
        );
      }

      const res = await fetch(
        `/api/nutrition-plans/${id}/assign`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            memberId: Number(memberId),
            tuitionPeriodId: Number(
              effectivePeriodId
            ),
            targetCalories,
            targetProtein,
            targetCarbs,
            targetFat,
            confirmUnpaid,
          }),
        }
      );

      const json = await res.json().catch(() => null);

      // هزینه‌ی برنامه پرداخت نشده: به‌جای خطا، کادر تأیید نشان داده می‌شود
      if (res.status === 409 && json?.code === "PLAN_NOT_PAID") {
        setUnpaidWarning({ message: json.error, price: json.price });
        return;
      }

      if (!res.ok) {
        throw new Error(
          json?.error ||
            "اختصاص برنامه انجام نشد."
        );
      }

      setUnpaidWarning(null);
      setDone(true);
      setMessage(
        "برنامه با موفقیت اختصاص داده شد؛ در حال رفتن به برنامه‌ی شاگرد..."
      );
      const createdId = json?.memberPlan?.id;
      router.push(
        `/members/${memberId}/nutrition${createdId ? `?plan=${createdId}` : ""}`
      );
    } catch (err) {
      setError(
        err?.message ||
          "خطا در اختصاص برنامه غذایی."
      );
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <div
        dir="rtl"
        className="p-10 text-center text-sm font-bold"
      >
        در حال دریافت...
      </div>
    );
  }

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-neutral-50 p-4 md:p-8"
    >
      <div className="mx-auto max-w-4xl space-y-6">
        {/* بازگشت */}
        <Link
          href={`/nutrition-plans/${id}`}
          className="inline-flex items-center gap-2 text-xs font-bold text-neutral-500"
        >
          <ArrowRight size={16} />
          بازگشت
        </Link>

        {/* هدر */}
        <section className="rounded-2xl bg-neutral-900 p-6 text-white">
          <div className="text-xs text-white/50">
            اختصاص برنامه غذایی
          </div>

          <h1 className="mt-2 text-2xl font-extrabold">
            {data?.template?.title}
          </h1>

          <p className="mt-2 text-sm text-white/60">
            نسخه مستقل برای شاگرد ساخته می‌شود و
            تغییرات بعدی قالب اصلی روی آن اعمال
            نمی‌شود.
          </p>
        </section>

        {/* خطا */}
        {error && (
          <div className="rounded-2xl bg-danger-50 p-4 text-sm font-bold text-danger-700">
            {error}
          </div>
        )}

        {/* پیام موفقیت */}
        {message && (
          <div className="rounded-2xl bg-success-50 p-4 text-sm font-bold text-success-700">
            {message}
          </div>
        )}

        {/* فرم */}
        {unpaidWarning && (
        <div role="alert" className="rounded-2xl border border-warning-200 bg-warning-50 p-4">
          <p className="text-sm font-extrabold text-warning-800">هزینه‌ی این برنامه پرداخت نشده است.</p>
          <p className="mt-1 text-xs leading-6 text-warning-700">{unpaidWarning.message}</p>
          <div className="mt-3 flex gap-2">
            <button type="button" disabled={saving} onClick={() => assign(null, true)} className="ui-btn ui-btn-primary px-4 py-2 text-xs">ادامه بدون دریافت هزینه</button>
            <button type="button" onClick={() => setUnpaidWarning(null)} className="ui-btn px-4 py-2 text-xs">انصراف</button>
          </div>
        </div>
      )}

      <form
          onSubmit={assign}
          className="ui-card space-y-5 p-6"
        >
          {/* شاگرد */}
          <label className="block space-y-2">
            <span className="text-xs font-extrabold">
              شاگرد
            </span>

            {locked && selectedMember ? (
              <div className="ui-card-muted flex h-12 items-center justify-between px-3 text-sm font-bold">
                <span>
                  {selectedMember.firstname}{" "}
                  {selectedMember.lastname}

                  {selectedMember.nationalCode
                    ? ` — ${selectedMember.nationalCode}`
                    : ""}
                </span>

                <Link
                  href={`/nutrition-plans/${id}/assign`}
                  className="text-xs font-bold text-primary-600"
                >
                  تغییر شاگرد
                </Link>
              </div>
            ) : (
              <select
                className="ui-field h-12 w-full px-3 text-sm"
                value={memberId}
                onChange={(e) =>
                  selectMember(e.target.value)
                }
              >
                <option value="">
                  انتخاب شاگرد
                </option>

                {data?.members?.map((member) => (
                  <option
                    key={member.id}
                    value={member.id}
                  >
                    {member.firstname}{" "}
                    {member.lastname}

                    {member.nationalCode
                      ? ` — ${member.nationalCode}`
                      : ""}
                  </option>
                ))}
              </select>
            )}
          </label>

          {/* دوره شهریه */}
          <label className="block space-y-2">
            <span className="text-xs font-extrabold">
              دوره شهریه فعال
            </span>

            <select
              className="ui-field h-12 w-full px-3 text-sm"
              value={effectivePeriodId}
              onChange={(e) =>
                setPeriodId(e.target.value)
              }
              disabled={!selectedMember}
            >
              <option value="">
                انتخاب دوره
              </option>

              {selectedMember?.tuitionPeriods?.map(
                (period) => (
                  <option
                    key={period.id}
                    value={period.id}
                  >
                    {period.class?.title ||
                      "بدون کلاس"}{" "}
                    — تا{" "}
                    {new Date(
                      period.endDate
                    ).toLocaleDateString(
                      "fa-IR"
                    )}
                  </option>
                )
              )}
            </select>
          </label>

          {/* نیاز محاسبه‌شده‌ی این شاگرد در مقابل میانگین قالب (فقط پیشنهاد) */}
          {selectedMember && (
            <MemberFitPanel
              memberId={selectedMember.id}
              dailyAverage={data?.dailyAverage}
              lockBasis
              onUseTargets={useSuggestedTargets}
            />
          )}

          {/* اهداف تغذیه‌ای */}
          <div className="ui-card-muted space-y-3 p-4">
            <div>
              <div className="text-xs font-extrabold">
                هدف تغذیه‌ای برنامه
              </div>

              <p className="mt-1 text-[11px] leading-5 text-neutral-500">
                در لحظه اختصاص روی نسخه مستقل
                شاگرد ذخیره می‌شود و بعداً قابل
                ویرایش است. اگر قالب هدف داشته
                باشد، به‌صورت پیش‌فرض از قالب پر
                می‌شود.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
              {/* کالری */}
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-neutral-500">
                  کالری
                </span>

                <input
                  type="number"
                  min="800"
                  max="6000"
                  value={targetCalories}
                  onChange={(e) =>
                    setTargetCalories(
                      e.target.value
                    )
                  }
                  className="ui-field h-10 w-full px-3 text-sm"
                  placeholder="اختیاری"
                />
              </label>

              {/* پروتئین */}
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-neutral-500">
                  پروتئین (g)
                </span>

                <input
                  type="number"
                  min="0"
                  max="500"
                  value={targetProtein}
                  onChange={(e) =>
                    setTargetProtein(
                      e.target.value
                    )
                  }
                  className="ui-field h-10 w-full px-3 text-sm"
                  placeholder="اختیاری"
                />
              </label>

              {/* کربوهیدرات */}
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-neutral-500">
                  کربوهیدرات (g)
                </span>

                <input
                  type="number"
                  min="0"
                  max="1000"
                  value={targetCarbs}
                  onChange={(e) =>
                    setTargetCarbs(
                      e.target.value
                    )
                  }
                  className="ui-field h-10 w-full px-3 text-sm"
                  placeholder="اختیاری"
                />
              </label>

              {/* چربی */}
              <label className="space-y-1">
                <span className="text-[11px] font-bold text-neutral-500">
                  چربی (g)
                </span>

                <input
                  type="number"
                  min="0"
                  max="400"
                  value={targetFat}
                  onChange={(e) =>
                    setTargetFat(
                      e.target.value
                    )
                  }
                  className="ui-field h-10 w-full px-3 text-sm"
                  placeholder="اختیاری"
                />
              </label>
            </div>
          </div>

          {/* نبودن دوره */}
          {selectedMember &&
            !selectedMember.tuitionPeriods
              ?.length && (
              <div className="rounded-xl bg-warning-50 p-4 text-xs font-bold text-warning-700">
                این شاگرد دوره شهریه فعال ندارد.
              </div>
            )}

          {/* ثبت */}
          <button
            type="submit"
            disabled={
              saving || done || !canSubmit
            }
            className="ui-btn ui-btn-primary inline-flex h-11 items-center gap-2 px-5 text-sm"
          >
            <UserPlus size={16} />

            {saving
              ? "در حال اختصاص..."
              : "اختصاص برنامه"}
          </button>
        </form>
      </div>
    </main>
  );
}
