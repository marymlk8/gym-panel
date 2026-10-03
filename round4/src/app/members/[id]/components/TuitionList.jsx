
"use client";

import React, { useMemo, useState } from "react";
import ClassFilter from "./ClassFilter";
import DiscountCodeBadge from "@/components/payments/DiscountCodeBadge";
import {
  AlertCircle,
  Banknote,
  CalendarDays,
  CheckCircle2,
  CreditCard,
  GraduationCap,
  UserRound,
} from "lucide-react";

import {
  toPersianDigits,
  formatPersianNumber,
  formatPersianDate,
} from "@/lib/formatters";

// عنوان ردیف پرداخت: کلاس، یا «خرید برنامه» برای خرید مستقل (بدون کلاس)
function tuitionTitle(t) {
  if (t.class?.title) return t.class.title;
  if ((t.items || []).some((i) => i.type === "WORKOUT_PLAN" || i.type === "NUTRITION_PLAN")) return "خرید برنامه";
  return "کلاس نامشخص";
}

// خطوط توضیح هر برنامه‌ی خریداری‌شده: «برنامه تمرینی: عنوان»
// عنوان فقط برای خرید مستقل برنامه ثبت می‌شود؛ برنامه‌ی همراه شهریه‌ی کلاس عنوان ندارد و خطی برایش نمی‌آید.
function planLines(t) {
  return (t.items || [])
    .filter((i) => i.type === "WORKOUT_PLAN" || i.type === "NUTRITION_PLAN")
    .map((i) => {
      const label = i.type === "WORKOUT_PLAN" ? "برنامه تمرینی" : "برنامه غذایی";
      if (i.planTitle) return `${label}: ${i.planTitle}`;
      return t.class ? null : `${label}: سفارشی`;
    })
    .filter(Boolean);
}

const PAYMENT_METHOD_LABELS = {
  CASH: "نقدی",
  POS: "کارتخوان",
  ONLINE: "درگاه آنلاین",
};

function formatAmount(value) {
  return `${formatPersianNumber(value)} تومان`;
}
function getRemainingSessions(period) {
  if (!period) return 0;

  return Math.max(
    0,
    Number(period.totalSessions || 0) -
      Number(period.usedSessions || 0)
  );
}
function canExtendPeriod(period) {
  if (!period?.id || !period.endDate) return false;

  const remaining = getRemainingSessions(period);
  const endDate = new Date(period.endDate);

  return remaining > 0 && endDate < new Date();
}
function formatDate(dateValue) {
  if (!dateValue) return "—";

  const formatted = formatPersianDate(dateValue);

  return formatted || "تاریخ نامعتبر";
}

function getPaymentMethodLabel(method) {
  return PAYMENT_METHOD_LABELS[method] || method || "نامشخص";
}

function getCoachName(coach) {
  if (!coach) return "—";

  const fullName = [
    coach.firstname,
    coach.lastname,
  ]
    .filter(Boolean)
    .join(" ")
    .trim();

  return fullName || "—";
}

function StatCard({
  icon: Icon,
  label,
  value,
  tone = "indigo",
}) {
  const tones = {
    indigo: {
      wrapper: "border-primary-100 bg-primary-50/70",
      icon: "bg-primary-100 text-primary-600",
      value: "text-primary-700",
    },
    emerald: {
      wrapper: "border-success-100 bg-success-50/70",
      icon: "bg-success-100 text-success-600",
      value: "text-success-700",
    },
    slate: {
      wrapper: "border-neutral-100 bg-neutral-50/80",
      icon: "bg-neutral-100 text-neutral-600",
      value: "text-neutral-700",
    },
  };

  const selectedTone = tones[tone] || tones.indigo;

  return (
    <div
      className={`rounded-2xl border p-4 shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:shadow-md ${selectedTone.wrapper}`}
    >
      <div className="flex items-center justify-between gap-3" dir="rtl">
        <div className="min-w-0 text-right">
          <p className="text-[11px] font-bold text-neutral-500">
            {label}
          </p>

          <strong
            className={`mt-1 block truncate text-lg font-extrabold ${selectedTone.value}`}
          >
            {value}
          </strong>
        </div>

        <span
          className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${selectedTone.icon}`}
        >
          <Icon size={19} />
        </span>
      </div>
    </div>
  );
}

function PeriodStatus({ period, onExtend, extending }) {
  if (!period) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-[11px] font-bold text-neutral-400">
        <AlertCircle size={13} />
        نامشخص
      </span>
    );
  }

  const now = new Date();

  const endDate = period.endDate
    ? new Date(period.endDate)
    : null;

  const expired =
    endDate && now > endDate;

  const sessionsFinished =
    Number(period.usedSessions || 0) >=
    Number(period.totalSessions || 0);

  // اگر تاریخ گذشته باشد یا جلسات تمام شده باشد،
  // دوره دیگر فعال محسوب نمی‌شود.
  const shouldBeInactive =
    expired || sessionsFinished;

  const isActuallyActive =
    period.isActive && !shouldBeInactive;
    const extendable = canExtendPeriod(period);

  if (isActuallyActive) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-xl border border-success-100 bg-success-50 px-2.5 py-1.5 text-[11px] font-bold text-success-700">
        <CheckCircle2 size={13} />
        فعال
      </span>
    );
  }
if (extendable) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="text-sm font-medium text-amber-600">
        منقضی شده
      </span>

      <span className="text-xs text-gray-500">
        {getRemainingSessions(period)} جلسه باقی‌مانده
      </span>

      <button
        type="button"
        onClick={() => onExtend?.(period)}
        disabled={extending}
        className="mt-1 inline-flex h-8 items-center justify-center rounded-xl border border-amber-200 bg-amber-50 px-3 text-[11px] font-bold text-amber-700 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {extending ? "در حال تمدید..." : "تمدید مهلت"}
      </button>
    </div>
  );
}
  return (
    <span className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-neutral-50 px-2.5 py-1.5 text-[11px] font-bold text-neutral-500">
      <CalendarDays size={13} />
      پایان‌یافته
    </span>
  );
}

export default function TuitionList({
  tuitions = [],
  tuitionPeriods = [],
}) {
  const validTuitions = useMemo(() => {
    if (!Array.isArray(tuitions)) return [];
    return tuitions.filter(Boolean);
  }, [tuitions]);

  const [classFilter, setClassFilter] = useState("all");
  const [showAll, setShowAll] = useState(false);
  const [extendingPeriodId, setExtendingPeriodId] = useState(null);

  const validPeriods = useMemo(() => {
    if (!Array.isArray(tuitionPeriods)) return [];

    return tuitionPeriods.filter(Boolean);
  }, [tuitionPeriods]);

  const classOptions = useMemo(() => {
    const map = new Map();
    validTuitions.forEach((t) => {
      if (t.class?.id && !map.has(t.class.id)) map.set(t.class.id, { id: t.class.id, title: t.class.title });
    });
    return [...map.values()];
  }, [validTuitions]);

  const filteredTuitions = useMemo(
    () =>
      classFilter === "all"
        ? validTuitions
        : validTuitions.filter((t) => String(t.class?.id) === classFilter),
    [validTuitions, classFilter]
  );

  const displayedTuitions = showAll ? filteredTuitions : filteredTuitions.slice(0, 5);

  const totalAmount = useMemo(() => {
    return filteredTuitions.reduce(
      (sum, tuition) => sum + Number(tuition.amount || 0),
      0
    );
  }, [filteredTuitions]);

  const lastPayment = useMemo(() => {
    return (
      [...filteredTuitions]
        .filter((tuition) => tuition.paidAt)
        .sort(
          (first, second) =>
            new Date(second.paidAt).getTime() -
            new Date(first.paidAt).getTime()
        )[0]?.paidAt || null
    );
  }, [filteredTuitions]);

  const getTuitionPeriod = (tuitionId) => {
    return validPeriods.find(
      (period) =>
        Number(period.tuitionId) === Number(tuitionId)
    );
  };
  const extendPeriod = async (period) => {
  const input = window.prompt(
    "چند روز به مهلت این دوره اضافه شود؟ (مثلاً 3، 5 یا 7)"
  );

  if (input === null) return;

  const days = Number(input);

  if (!Number.isInteger(days) || days < 1 || days > 30) {
    window.alert("تعداد روز باید یک عدد صحیح بین 1 تا 30 باشد.");
    return;
  }

  try {
    setExtendingPeriodId(period.id);

    const response = await fetch(
      `/api/tuition-periods/${period.id}/extend`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ days }),
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || "خطا در تمدید دوره."
      );
    }

    window.alert(
      data.message || `دوره ${days} روز تمدید شد.`
    );

    window.location.reload();
  } catch (error) {
    window.alert(
      error.message || "خطا در تمدید دوره."
    );
  } finally {
    setExtendingPeriodId(null);
  }
};

  if (validTuitions.length === 0) {
    return (
      <div
        className="mt-4 flex items-start gap-3 rounded-2xl border border-neutral-100 bg-white p-5 text-right shadow-sm"
        dir="rtl"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-500">
          <CreditCard size={19} />
        </span>

        <div>
          <h3 className="text-sm font-bold text-neutral-800">
            پرداختی ثبت نشده است
          </h3>

          <p className="mt-1 text-xs leading-6 text-neutral-500">
            هنوز هیچ پرداخت شهریه‌ای برای این شاگرد ثبت نشده است.
          </p>
        </div>
      </div>
    );
  }

  return (
    <section className="mt-6 space-y-4" dir="rtl">
      {/* عنوان بخش */}
      <div className="flex items-center gap-2.5">
        <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">
          <CreditCard size={18} />
        </span>

        <div>
          <h2 className="text-sm font-bold text-neutral-800">
            سوابق پرداخت شهریه
          </h2>

          <p className="mt-1 text-[11px] text-neutral-400">
            گزارش پرداخت‌ها و وضعیت دوره‌های آموزشی
          </p>
        </div>
      </div>

      <ClassFilter
        classes={classOptions}
        value={classFilter}
        onChange={(v) => {
          setClassFilter(v);
          setShowAll(false);
        }}
      />

      {/* کارت‌های آماری */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          icon={CreditCard}
          label="تعداد پرداخت‌ها"
          value={toPersianDigits(filteredTuitions.length)}
          tone="indigo"
        />

        <StatCard
          icon={Banknote}
          label="مجموع پرداخت"
          value={formatAmount(totalAmount)}
          tone="emerald"
        />

        <StatCard
          icon={CalendarDays}
          label="آخرین پرداخت"
          value={formatDate(lastPayment)}
          tone="slate"
        />
      </div>

      {/* جدول */}
      <div className="overflow-hidden rounded-2xl border border-neutral-100 bg-white shadow-sm">
        {/* هدر جدول */}
        <div className="flex items-center justify-between border-b border-neutral-100 px-5 py-4">
          <div>
            <h3 className="text-sm font-bold text-neutral-800">
              لیست پرداخت‌های شهریه
            </h3>

            <p className="mt-1 text-[11px] text-neutral-400">
              نمایش {toPersianDigits(displayedTuitions.length)} از {toPersianDigits(filteredTuitions.length)} پرداخت
            </p>
          </div>

          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-neutral-50 text-neutral-500">
            <Banknote size={17} />
          </span>
        </div>

        {/* جدول دسکتاپ */}
        <div className="hidden overflow-x-auto sm:block">
          <table className="w-full min-w-[800px] text-right text-xs">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50/80 text-neutral-500">
                <th className="px-5 py-3 font-bold">
                  کلاس
                </th>

                <th className="px-5 py-3 font-bold">
                  مبلغ
                </th>

                <th className="px-5 py-3 font-bold">
                  استاد
                </th>

                <th className="px-5 py-3 font-bold">
                  روش پرداخت
                </th>

                <th className="px-5 py-3 font-bold">
                  تاریخ پرداخت
                </th>

                <th className="px-5 py-3 font-bold">
                  وضعیت دوره
                </th>
              </tr>
            </thead>

            <tbody>
              {displayedTuitions.map((tuition, index) => {
                const period = getTuitionPeriod(tuition.id);

                return (
                  <tr
                    key={tuition.id || `tuition-${index}`}
                    className="border-b border-neutral-50 transition-colors last:border-b-0 hover:bg-primary-50/30"
                  >
                    {/* کلاس */}
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-2">
                        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                          <GraduationCap size={15} />
                        </span>

                        <span className="font-bold text-neutral-700">
                          {tuitionTitle(tuition)}
                          {planLines(tuition).map((line) => (
                            <span key={line} className="mt-0.5 block text-[11px] font-medium text-neutral-400">
                              {line}
                            </span>
                          ))}
                        </span>
                      </div>
                    </td>

                    {/* مبلغ */}
                    <td className="px-5 py-4 font-bold text-neutral-700">
                      <div className="whitespace-nowrap">{formatAmount(tuition.amount)}</div>
                      {tuition.discountCode && (
                        <DiscountCodeBadge discountCode={tuition.discountCode} className="mt-1.5 font-normal" />
                      )}
                    </td>

                    {/* استاد */}
                    <td className="whitespace-nowrap px-5 py-4 text-neutral-600">
                      <div className="flex items-center gap-1.5">
                        <UserRound
                          size={14}
                          className="text-neutral-400"
                        />

                        {getCoachName(tuition.coach)}
                      </div>
                    </td>

                    {/* روش پرداخت */}
                    <td className="px-5 py-4">
                      <span className="inline-flex items-center rounded-xl border border-primary-100 bg-primary-50 px-2.5 py-1.5 text-[11px] font-bold text-primary-700">
                        {getPaymentMethodLabel(
                          tuition.paymentMethod
                        )}
                      </span>
                    </td>

                    {/* تاریخ */}
                    <td className="whitespace-nowrap px-5 py-4 text-neutral-600">
                      {formatDate(tuition.paidAt)}
                    </td>

                    {/* وضعیت دوره */}
                    <td className="px-5 py-4">
                      <PeriodStatus
  period={period}
  onExtend={extendPeriod}
  extending={extendingPeriodId === period?.id}
/>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* کارت‌های موبایل */}
        <div className="divide-y divide-neutral-100 sm:hidden">
          {displayedTuitions.map((tuition, index) => {
            const period = getTuitionPeriod(tuition.id);

            return (
              <article
                key={
                  tuition.id ||
                  `tuition-mobile-${index}`
                }
                className="space-y-3 p-4"
              >
                {/* عنوان و مبلغ */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                        <GraduationCap size={15} />
                      </span>

                      <h4 className="truncate text-xs font-bold text-neutral-800">
                        {tuitionTitle(tuition)}
                      </h4>
                      {planLines(tuition).map((line) => (
                        <p key={line} className="mt-0.5 truncate text-[11px] font-medium text-neutral-400">
                          {line}
                        </p>
                      ))}
                    </div>

                    <p className="mt-2 text-[11px] text-neutral-400">
                      پرداخت شماره{" "}
                      {toPersianDigits(index + 1)}
                    </p>
                  </div>

                  <strong className="shrink-0 text-xs font-extrabold text-primary-700">
                    {formatAmount(tuition.amount)}
                  </strong>
                </div>

                {tuition.discountCode && (
                  <DiscountCodeBadge discountCode={tuition.discountCode} />
                )}

                {/* جزئیات */}
                <div className="grid grid-cols-2 gap-2 rounded-2xl bg-neutral-50/80 p-3 text-[11px]">
                  <div>
                    <span className="block text-neutral-400">
                      استاد
                    </span>

                    <span className="mt-1 block font-bold text-neutral-700">
                      {getCoachName(tuition.coach)}
                    </span>
                  </div>

                  <div>
                    <span className="block text-neutral-400">
                      روش پرداخت
                    </span>

                    <span className="mt-1 block font-bold text-neutral-700">
                      {getPaymentMethodLabel(
                        tuition.paymentMethod
                      )}
                    </span>
                  </div>

                  <div>
                    <span className="block text-neutral-400">
                      تاریخ پرداخت
                    </span>

                    <span className="mt-1 block font-bold text-neutral-700">
                      {formatDate(tuition.paidAt)}
                    </span>
                  </div>

                  <div>
                    <span className="block text-neutral-400">
                      وضعیت دوره
                    </span>

                    <div className="mt-1">
                      <PeriodStatus
  period={period}
  onExtend={extendPeriod}
  extending={extendingPeriodId === period?.id}
/>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>

        {filteredTuitions.length > 5 && (
          <div className="border-t border-neutral-100 p-4 text-center">
            <button
              type="button"
              onClick={() => setShowAll((v) => !v)}
              className="inline-flex h-10 items-center justify-center rounded-2xl border border-primary-100 bg-primary-50 px-4 text-xs font-bold text-primary-600 transition hover:bg-primary-600 hover:text-white"
            >
              {showAll ? "نمایش کمتر" : "نمایش همه پرداخت‌ها"}
            </button>
          </div>
        )}
      </div>
    </section>
  );
}
