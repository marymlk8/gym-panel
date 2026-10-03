"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import {
  WalletCards,
  Search,
  RefreshCw,
  UserRound,
  GraduationCap,
  CreditCard,
  CalendarDays,
  Banknote,
  ReceiptText,
  X,
  Pencil,
  Trash2,
  History,
  Save,
  ArrowUpLeft,
  Tag,
} from "lucide-react";
import { formatPersianNumber, formatPersianDate } from "@/lib/formatters";
import { Badge, Card } from "@/components/ui";
import { PaymentMethodBadge, StatCard } from "@/components/payments/PaymentUi";
import DiscountCodeBadge from "@/components/payments/DiscountCodeBadge";

const paymentMethodLabels = {
  CASH: "نقدی",
  ONLINE: "آنلاین",
  POS: "کارتخوان",
};

function DiscountInfo({ payment }) {
  const discount = Number(payment?.discountAmount || 0);
  const discountCode = payment?.discountCode?.code || "";

  if (discount <= 0 && !discountCode) return null;
  const original = Number(payment.amount || 0) + discount;

  return (
    <div className="mt-1.5 space-y-1">
      <div className="text-[11px] font-medium text-neutral-400">
        قبل از تخفیف:{" "}
        <span className="line-through">{formatPersianNumber(original)}</span>
      </div>
      {(Number(payment.discountCoachAmount || 0) > 0 ||
        Number(payment.discountAmount || 0) > 0) && (
        <div className="text-[11px] font-medium text-neutral-400">
          {Number(payment.discountCoachAmount || 0) > 0 &&
            `مربی ${formatPersianNumber(Number(payment.discountCoachAmount))}`}
          {Number(payment.discountCoachAmount || 0) > 0 &&
            discount - Number(payment.discountCoachAmount || 0) > 0 &&
            " · "}
          {discount - Number(payment.discountCoachAmount || 0) > 0 &&
            `آموزشگاه ${formatPersianNumber(discount - Number(payment.discountCoachAmount || 0))}`}
        </div>
      )}
{discount > 0 && (
  <span className="inline-flex items-center gap-1 rounded-full bg-success-50 px-2 py-0.5 text-[11px] font-extrabold text-success-700">
    <Tag size={11} />
    تخفیف {formatPersianNumber(discount)} تومان
  </span>
)}

{discountCode && <DiscountCodeBadge discountCode={payment.discountCode} />}
    </div>
  );
}

const PLAN_ITEM_TYPES = ["WORKOUT_PLAN", "NUTRITION_PLAN"];

// فروش مستقل برنامه: بدون کلاس و همه‌ی ریز اقلام از نوع برنامه
function isPlanSale(payment) {
  return (
    payment?.classId == null &&
    !payment?.class &&
    Array.isArray(payment?.items) &&
    payment.items.length > 0 &&
    payment.items.every((item) => PLAN_ITEM_TYPES.includes(item.type))
  );
}

// «برنامه تمرینی: نام برنامه» برای هر ریز اقلام؛ اگر هنوز اختصاص نیافته همین را می‌نویسد
function planLabel(payment) {
  const periods = payment?.tuitionPeriods || [];

  return (payment?.items || [])
    .map((item) => {
      const isWorkout = item.type === "WORKOUT_PLAN";
      const kind = isWorkout ? "برنامه تمرینی" : "برنامه غذایی";
      const title = isWorkout
        ? item.workoutPlan?.title ||
          periods.flatMap((p) => p.workoutPlans || [])[0]?.title
        : item.nutritionPlan?.title ||
          periods.flatMap((p) => p.nutritionPlans || [])[0]?.title;

      return title ? `${kind}: ${title}` : `${kind} (هنوز اختصاص نیافته)`;
    })
    .join(" + ");
}

function formatAmount(amount) {
  return formatPersianNumber(amount || 0);
}

function formatDate(date) {
  if (!date) return "—";

  return formatPersianDate(date) || "—";
}

function getFullName(person) {
  if (!person) return "—";

  return (
    `${person.firstname || ""} ${person.lastname || ""}`.trim() ||
    "بدون نام"
  );
}

function PaymentStatusBadge({ payment }) {
  if (payment?.deletedAt) return <Badge variant="danger">حذف‌شده</Badge>;
  if (payment?.editedAt) return <Badge variant="warning">ویرایش‌شده</Badge>;
  return null;
}


export default function PaymentsPage() {
  const [tuitions, setTuitions] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [search, setSearch] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("ALL");
  const [showHistory, setShowHistory] = useState(false);
  const [editingPayment, setEditingPayment] = useState(null);

  const [editMethod, setEditMethod] = useState("CASH");
  const [editNote, setEditNote] = useState("");
  const [savingPayment, setSavingPayment] = useState(false);
  const [deletingPaymentId, setDeletingPaymentId] = useState(null);

 async function loadTuitions() { await Promise.resolve();
  try {
    setLoading(true);
    setError("");

    const params = new URLSearchParams();

    // همیشه پرداخت‌های حذف‌شده را هم از API می‌گیریم
    // تا فیلتر تاریخچه در خود صفحه انجام شود.
    params.set("includeDeleted", "true");

    if (search.trim()) {
      params.set("search", search.trim());
    }

    if (paymentMethod !== "ALL") {
      params.set("paymentMethod", paymentMethod);
    }

    const res = await fetch(
      `/api/tuitions?${params.toString()}`,
      {
        method: "GET",
        cache: "no-store",
      }
    );

    const data = await res.json();

    if (!res.ok) {
      throw new Error(
        data?.error || "خطا در دریافت لیست شهریه‌ها"
      );
    }

    setTuitions(
      Array.isArray(data)
        ? data
        : data?.items || []
    );
  } catch (err) {
    console.error("PaymentsPage error:", err);

    setError(
      err?.message ||
        "خطا در دریافت اطلاعات شهریه‌ها"
    );

    setTuitions([]);
  } finally {
    setLoading(false);
  }
}

  useEffect(() => {
    void (async () => {
      await Promise.resolve();
      await loadTuitions();
    })();
  }, [showHistory]);

  const filteredTuitions = useMemo(() => {
  const normalizedSearch = search.trim().toLowerCase();

  return tuitions.filter((item) => {
    const memberName = getFullName(item.member);
    const coachName = getFullName(item.coach);
    const className = item.class?.title || "";

    // در حالت «تاریخچه» همه‌چیز نشون داده می‌شه (فعال، ویرایش‌شده و حذف‌شده)
    // و وضعیت هرکدوم با یه برچسب مشخص می‌شه؛ در حالت عادی (فعال)
    // پرداخت‌های حذف‌شده مثل قبل مخفی می‌مونن.
    const matchesHistory = showHistory
      ? true
      : !item.deletedAt;

    const matchesSearch =
      !normalizedSearch ||
      memberName.toLowerCase().includes(normalizedSearch) ||
      coachName.toLowerCase().includes(normalizedSearch) ||
      className.toLowerCase().includes(normalizedSearch);

    const matchesPaymentMethod =
      paymentMethod === "ALL" ||
      item.paymentMethod === paymentMethod;

    return (
      matchesHistory &&
      matchesSearch &&
      matchesPaymentMethod
    );
  });
}, [
  tuitions,
  search,
  paymentMethod,
  showHistory,
]);
const stats = useMemo(() => {
  const activeTuitions = tuitions.filter(
    (item) => !item.deletedAt
  );

  const total = activeTuitions.reduce(
    (sum, item) => sum + Number(item.amount || 0),
    0
  );

  const cash = activeTuitions
    .filter((item) => item.paymentMethod === "CASH")
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const pos = activeTuitions
    .filter((item) => item.paymentMethod === "POS")
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const online = activeTuitions
    .filter((item) => item.paymentMethod === "ONLINE")
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  const discount = activeTuitions.reduce(
    (sum, item) => sum + Number(item.discountAmount || 0),
    0
  );

  const discountCount = activeTuitions.filter(
    (item) => Number(item.discountAmount || 0) > 0
  ).length;

  const planTotal = activeTuitions
    .filter(isPlanSale)
    .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  return {
    planTotal,
    classTotal: total - planTotal,
    total,
    cash,
    pos,
    online,
    discount,
    discountCount,
    count: activeTuitions.length,
  };
}, [tuitions]);
  // دو جدول جدا: شهریه‌ی کلاس‌ها و فروش برنامه‌ها
  const classPayments = useMemo(
    () => filteredTuitions.filter((item) => !isPlanSale(item)),
    [filteredTuitions]
  );
  const planPayments = useMemo(
    () => filteredTuitions.filter(isPlanSale),
    [filteredTuitions]
  );
  const sumActive = (rows) =>
    rows
      .filter((item) => !item.deletedAt)
      .reduce((sum, item) => sum + Number(item.amount || 0), 0);

  function clearFilters() {
    setSearch("");
    setPaymentMethod("ALL");
  }

  function getUsedSessions(payment) {
    if (!Array.isArray(payment?.tuitionPeriods) || payment.tuitionPeriods.length === 0) {
      return 0;
    }

    return Math.max(
      ...payment.tuitionPeriods.map((period) =>
        Number(period?.usedSessions || 0)
      )
    );
  }

  function canEditPayment(payment) {
    return !payment?.deletedAt && getUsedSessions(payment) === 0;
  }

  function canDeletePayment(payment) {
    return !payment?.deletedAt && getUsedSessions(payment) === 0;
  }

  function openEdit(payment) {
    if (!canEditPayment(payment)) return;
    setEditingPayment(payment);

    setEditMethod(payment.paymentMethod || "CASH");
    setEditNote(payment.note || "");
  }

  async function saveEdit() {
    if (!editingPayment || !canEditPayment(editingPayment)) return;

    try {
      setSavingPayment(true);
      const res = await fetch(`/api/tuitions/${editingPayment.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({

          paymentMethod: editMethod,
          note: editNote,
        }),
      });

      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "ویرایش پرداخت انجام نشد");

      setEditingPayment(null);
      await loadTuitions();
    } catch (err) {
      setError(err.message || "ویرایش پرداخت انجام نشد");
    } finally {
      setSavingPayment(false);
    }
  }

  async function deletePayment(payment) {
    if (!canDeletePayment(payment)) return;

    if (!window.confirm("این پرداخت از لیست اصلی حذف و به تاریخچه منتقل می‌شود. ادامه می‌دهید؟")) return;

    try {
      setDeletingPaymentId(payment.id);
      const res = await fetch(`/api/tuitions/${payment.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok) throw new Error(data?.error || "حذف پرداخت انجام نشد");
      await loadTuitions();
    } catch (err) {
      setError(err.message || "حذف پرداخت انجام نشد");
    } finally {
      setDeletingPaymentId(null);
    }
  }

  const hasFilters =
    search.trim() !== "" ||
    paymentMethod !== "ALL";

  // جدول (دسکتاپ) و کارت‌ها (موبایل) برای یک دسته از پرداخت‌ها
  const renderRows = (rows, kind) => (
    <>
            <div className="hidden overflow-hidden rounded-2xl border border-neutral-200 bg-white shadow-sm lg:block">
              <div className="overflow-x-auto">
                <table className="w-full min-w-[1000px] border-collapse">
                  <thead>
                    <tr className="border-b border-neutral-100 bg-neutral-50/80">
                      <th className="px-5 py-4 text-right text-xs font-extrabold text-neutral-500">
                        شاگرد
                      </th>

                      <th className="px-5 py-4 text-right text-xs font-extrabold text-neutral-500">
                        {kind === "plan" ? "برنامه‌ی خریداری‌شده" : "کلاس"}
                      </th>

                      <th className="px-5 py-4 text-right text-xs font-extrabold text-neutral-500">
                        استاد
                      </th>

                      <th className="px-5 py-4 text-right text-xs font-extrabold text-neutral-500">
                        مبلغ
                      </th>

                      <th className="px-5 py-4 text-right text-xs font-extrabold text-neutral-500">
                        روش پرداخت
                      </th>

                      <th className="px-5 py-4 text-right text-xs font-extrabold text-neutral-500">
                        تاریخ پرداخت
                      </th>

                      <th className="px-5 py-4 text-right text-xs font-extrabold text-neutral-500">
                        توضیح
                      </th>

                      <th className="px-5 py-4 text-center text-xs font-extrabold text-neutral-500">
                        عملیات
                      </th>
                    </tr>
                  </thead>

                  <tbody>
                    {rows.map((payment) => (
                      <tr
                        key={payment.id}
                        className={`border-b border-neutral-100 last:border-b-0 transition hover:bg-neutral-50/70 ${payment.deletedAt ? "bg-danger-50/40" : ""}`}
                      >
                        {/* Member */}
                        <td className="px-5 py-4">
                          <Link
                            href={`/members/${payment.member?.id}`}
                            className="group inline-flex items-center gap-3"
                          >
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary-50 text-primary-600">
                              <UserRound size={18} />
                            </span>

                            <span>
                              <span className="block text-sm font-extrabold text-neutral-800 group-hover:text-primary-600">
                                {getFullName(
                                  payment.member
                                )}
                              </span>

                              <span className="mt-1 block text-[11px] font-medium text-neutral-400">
                                شناسه #{payment.member?.id}
                              </span>
                            </span>
                          </Link>
                        </td>

                        {/* Class */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2">
                            <GraduationCap
                              size={17}
                              className="text-neutral-400"
                            />

                            <span className="text-sm font-bold text-neutral-700">
                              {kind === "plan" ? planLabel(payment) : payment.class?.title || "بدون کلاس"}
                            </span>
                          </div>
                        </td>

                        {/* Coach */}
                        <td className="px-5 py-4">
                          <span className="text-sm font-bold text-neutral-700">
                            {getFullName(
                              payment.coach
                            )}
                          </span>
                        </td>

                        {/* Amount */}
                        <td className="px-5 py-4">
                          <div>
                            <span className="text-sm font-extrabold text-neutral-900">
                              {formatAmount(
                                payment.amount
                              )}
                            </span>

                            <span className="mr-1 text-[11px] font-bold text-neutral-400">
                              تومان
                            </span>
                          </div>
                          <DiscountInfo payment={payment} />
                        </td>

                        {/* Method */}
                        <td className="px-5 py-4">
                          <div className="flex flex-wrap items-center gap-2">
                            <PaymentMethodBadge method={payment.paymentMethod} />
                            <PaymentStatusBadge payment={payment} />
                          </div>
                        </td>

                        {/* Date */}
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-2 text-sm font-bold text-neutral-600">
                            <CalendarDays
                              size={16}
                              className="text-neutral-400"
                            />

                            {formatDate(
                              payment.paidAt
                            )}
                          </div>
                        </td>

                        {/* Note */}
                        <td className="max-w-[220px] px-5 py-4">
                          <span
                            className="block truncate text-xs font-medium text-neutral-500"
                            title={payment.note || ""}
                          >
                            {payment.note || "—"}
                          </span>
                        </td>

                        {/* Details */}
                        <td className="px-5 py-4">
                          <div className="flex items-center justify-center gap-2">
                            <Link
                              href={`/members/${payment.member?.id}`}
                              className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-neutral-100 text-neutral-500 transition hover:bg-primary-50 hover:text-primary-600"
                              aria-label="مشاهده شاگرد"
                              title="مشاهده شاگرد"
                            >
                              <ArrowUpLeft size={17} />
                            </Link>

                            {canEditPayment(payment) && (
                              <button
                                type="button"
                                onClick={() => openEdit(payment)}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-600 transition hover:bg-primary-600 hover:text-white"
                                title="ویرایش پرداخت"
                              >
                                <Pencil size={16} />
                              </button>
                            )}

                            {canDeletePayment(payment) && (
                              <button
                                type="button"
                                onClick={() => deletePayment(payment)}
                                disabled={deletingPaymentId === payment.id}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl bg-danger-50 text-danger-600 transition hover:bg-danger-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                                title="حذف پرداخت"
                              >
                                <Trash2 size={16} />
                              </button>
                            )}

                            {!payment.deletedAt && !canEditPayment(payment) && (
                              <span className="inline-flex items-center gap-1.5 rounded-xl bg-neutral-100 px-3 py-2 text-xs font-bold text-neutral-500">
                                قفل‌شده
                              </span>
                            )}
                          </div>
                        </td>

                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Mobile / Tablet Cards */}
            <div className="grid grid-cols-1 gap-4 lg:hidden">
              {rows.map((payment) => (
                <div
                  key={payment.id}
                  className="
                    rounded-2xl
                    border border-neutral-200
                    bg-white
                    p-4
                    shadow-sm
                  "
                >
                  {/* Member */}
                  <div className="flex items-center justify-between gap-3">
                    <Link
                      href={`/members/${payment.member?.id}`}
                      className="flex min-w-0 items-center gap-3"
                    >
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">
                        <UserRound size={19} />
                      </span>

                      <span className="min-w-0">
                        <span className="block truncate text-sm font-extrabold text-neutral-800">
                          {getFullName(
                            payment.member
                          )}
                        </span>

                        <span className="mt-1 block text-[11px] font-medium text-neutral-400">
                          {kind === "plan" ? planLabel(payment) : payment.class?.title || "بدون کلاس"}
                        </span>
                      </span>
                    </Link>

                    <div className="flex flex-col items-end gap-1.5">
                      <PaymentMethodBadge method={payment.paymentMethod} />
                      <PaymentStatusBadge payment={payment} />
                    </div>
                  </div>

                  {/* Amount */}
                  <div className="mt-4 rounded-2xl bg-neutral-50 p-4">
                    <p className="text-[11px] font-bold text-neutral-400">
                      مبلغ پرداخت
                    </p>

                    <p className="mt-1 text-xl font-extrabold text-neutral-900">
                      {formatAmount(payment.amount)}
                      <span className="mr-1 text-xs font-bold text-neutral-400">
                        تومان
                      </span>
                    </p>
                    <DiscountInfo payment={payment} />
                  </div>

                  {/* Details */}
                  <div className="mt-4 grid grid-cols-2 gap-3">
                    <div className="rounded-2xl border border-neutral-100 p-3">
                      <div className="flex items-center gap-2">
                        <UserRound
                          size={15}
                          className="text-neutral-400"
                        />

                        <span className="text-[11px] font-bold text-neutral-400">
                          استاد
                        </span>
                      </div>

                      <p className="mt-2 truncate text-xs font-extrabold text-neutral-700">
                        {getFullName(payment.coach)}
                      </p>
                    </div>

                    <div className="rounded-2xl border border-neutral-100 p-3">
                      <div className="flex items-center gap-2">
                        <CalendarDays
                          size={15}
                          className="text-neutral-400"
                        />

                        <span className="text-[11px] font-bold text-neutral-400">
                          تاریخ
                        </span>
                      </div>

                      <p className="mt-2 text-xs font-extrabold text-neutral-700">
                        {formatDate(payment.paidAt)}
                      </p>
                    </div>
                  </div>

                  {/* Note */}
                  {payment.note && (
                    <div className="mt-3 rounded-2xl bg-warning-50 px-3 py-2.5">
                      <p className="text-[11px] font-bold text-warning-600">
                        توضیح
                      </p>

                      <p className="mt-1 text-xs font-medium text-warning-800">
                        {payment.note}
                      </p>
                    </div>
                  )}

                  {/* Actions */}
                  <div className="mt-4 flex gap-2">
                    <Link
                      href={`/members/${payment.member?.id}`}
                      className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-neutral-100 px-4 py-3 text-xs font-extrabold text-neutral-600 transition hover:bg-primary-50 hover:text-primary-600"
                    >
                      پرونده شاگرد
                      <ArrowUpLeft size={15} />
                    </Link>

                    {canEditPayment(payment) && (
                      <button
                        type="button"
                        onClick={() => openEdit(payment)}
                        className="inline-flex w-12 items-center justify-center rounded-2xl bg-primary-50 text-primary-600 transition hover:bg-primary-600 hover:text-white"
                        title="ویرایش"
                      >
                        <Pencil size={16} />
                      </button>
                    )}

                    {canDeletePayment(payment) && (
                      <button
                        type="button"
                        onClick={() => deletePayment(payment)}
                        disabled={deletingPaymentId === payment.id}
                        className="inline-flex w-12 items-center justify-center rounded-2xl bg-danger-50 text-danger-600 transition hover:bg-danger-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-50"
                        title="حذف"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}

                    {!payment.deletedAt && !canEditPayment(payment) && (
                      <span className="inline-flex items-center justify-center rounded-2xl bg-neutral-100 px-3 text-xs font-bold text-neutral-500">
                        قفل
                      </span>
                    )}
                  </div>


                </div>
              ))}
            </div>
    </>
  );

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-background px-4 py-6 sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-primary-600 text-white shadow-sm">
                <WalletCards size={23} />
              </div>

              <div>
                <h1 className="text-xl font-extrabold text-neutral-900 sm:text-2xl">
                  شهریه و پرداخت‌ها
                </h1>

                <p className="mt-1 text-xs font-medium text-neutral-400 sm:text-sm">
                  مدیریت و مشاهده شهریه‌ها و فروش برنامه‌های ثبت‌شده شاگردیان (در دو جدول جدا)
                </p>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowHistory((value) => !value)}
              className={`inline-flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-sm font-bold shadow-sm transition ${
                showHistory
                  ? "border-primary-200 bg-primary-50 text-primary-700"
                  : "border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50"
              }`}
            >
              <History size={17} />
              {showHistory ? "پرداخت‌های فعال" : "تاریخچه پرداخت‌ها"}
            </button>

            <button
            type="button"
            onClick={loadTuitions}
            disabled={loading}
            className="
              inline-flex
              items-center
              justify-center
              gap-2
              rounded-2xl
              border border-neutral-200
              bg-white
              px-4
              py-3
              text-sm
              font-bold
              text-neutral-700
              shadow-sm
              transition
              hover:bg-neutral-50
              disabled:cursor-not-allowed
              disabled:opacity-50
            "
          >
            <RefreshCw
              size={17}
              className={loading ? "animate-spin" : ""}
            />

            بروزرسانی
            </button>
          </div>
        </div>

        {/* Error */}
        {error && (
          <div className="mb-6 rounded-2xl border border-danger-200 bg-danger-50 px-4 py-4 text-sm font-bold text-danger-700">
            {error}
          </div>
        )}

        {/* Stats */}
        <section className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
          <StatCard
            title="مجموع پرداخت‌ها"
            value={`${formatAmount(stats.total)} تومان`}
            description={`شهریه ${formatAmount(stats.classTotal)} · برنامه ${formatAmount(stats.planTotal)}`}
            icon={Banknote}
            iconClassName="bg-success-50 text-success-600"
          />

          <StatCard
            title="پرداخت نقدی"
            value={`${formatAmount(stats.cash)} تومان`}
            description="مجموع پرداخت‌های نقدی"
            icon={ReceiptText}
            iconClassName="bg-success-50 text-success-600"
          />

          <StatCard
            title="پرداخت آنلاین"
            value={`${formatAmount(stats.online)} تومان`}
            description="مجموع پرداخت‌های آنلاین"
            icon={CreditCard}
            iconClassName="bg-info-50 text-info-600"
          />

          <StatCard
            title="پرداخت کارتخوان"
            value={`${formatAmount(stats.pos)} تومان`}
            description="مجموع پرداخت‌های کارتخوان"
            icon={WalletCards}
            iconClassName="bg-warning-50 text-warning-600"
          />

          <StatCard
            title="مجموع تخفیف‌ها"
            value={`${formatAmount(stats.discount)} تومان`}
            description={`${formatAmount(stats.discountCount)} پرداخت با تخفیف`}
            icon={Tag}
            iconClassName="bg-success-50 text-success-600"
          />
        </section>

        {/* Filters */}
        <section className="mb-6 rounded-2xl border border-neutral-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-[1fr_220px_auto]">
            {/* Search */}
            <div>
              <label
                htmlFor="payment-search"
                className="mb-2 block text-xs font-extrabold text-neutral-500"
              >
                جستجو
              </label>

              <div className="relative">
                <Search
                  size={18}
                  className="
                    pointer-events-none
                    absolute
                    right-4
                    top-1/2
                    -translate-y-1/2
                    text-neutral-400
                  "
                />

                <input
                  id="payment-search"
                  type="text"
                  value={search}
                  onChange={(e) =>
                    setSearch(e.target.value)
                  }
                  placeholder="نام شاگرد، استاد یا کلاس..."
                  className="
                    w-full
                    rounded-2xl
                    border border-neutral-200
                    bg-neutral-50
                    py-3
                    pr-11
                    pl-4
                    text-sm
                    font-medium
                    text-neutral-800
                    outline-none
                    transition
                    placeholder:text-neutral-400
                    focus:border-primary-400
                    focus:bg-white
                    focus:ring-4
                    focus:ring-primary-50
                  "
                />
              </div>
            </div>

            {/* Payment Method */}
            <div>
              <label
                htmlFor="payment-method"
                className="mb-2 block text-xs font-extrabold text-neutral-500"
              >
                روش پرداخت
              </label>

              <select
                id="payment-method"
                value={paymentMethod}
                onChange={(e) =>
                  setPaymentMethod(e.target.value)
                }
                className="
                  w-full
                  rounded-2xl
                  border border-neutral-200
                  bg-neutral-50
                  px-4
                  py-3
                  text-sm
                  font-bold
                  text-neutral-700
                  outline-none
                  transition
                  focus:border-primary-400
                  focus:bg-white
                  focus:ring-4
                  focus:ring-primary-50
                "
              >
                <option value="ALL">
                  همه روش‌ها
                </option>

                <option value="CASH">
                  نقدی
                </option>

                <option value="ONLINE">
                  آنلاین
                </option>

                <option value="POS">
                  کارتخوان
                </option>
              </select>
            </div>

            {/* Clear */}
            <div className="flex items-end">
              <button
                type="button"
                onClick={clearFilters}
                disabled={!hasFilters}
                className="
                  inline-flex
                  h-[46px]
                  w-full
                  items-center
                  justify-center
                  gap-2
                  rounded-2xl
                  border border-neutral-200
                  bg-white
                  px-4
                  text-sm
                  font-bold
                  text-neutral-600
                  transition
                  hover:bg-neutral-50
                  disabled:cursor-not-allowed
                  disabled:opacity-40
                  lg:w-auto
                "
              >
                <X size={16} />
                پاک کردن فیلتر
              </button>
            </div>
          </div>
        </section>

        {/* Results Header */}
        <div className="mb-3 flex items-center justify-between gap-3 px-1">
          <div>
            <h2 className="text-base font-extrabold text-neutral-800">
              لیست پرداخت‌ها
            </h2>

            <p className="mt-1 text-xs font-medium text-neutral-400">
              {loading
                ? "در حال دریافت اطلاعات..."
                : `${formatAmount(
                    filteredTuitions.length
                  )} مورد`}
            </p>
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className="rounded-2xl border border-neutral-200 bg-white p-10 text-center shadow-sm">
            <RefreshCw
              size={28}
              className="mx-auto animate-spin text-primary-500"
            />

            <p className="mt-4 text-sm font-bold text-neutral-500">
              در حال دریافت لیست شهریه‌ها...
            </p>
          </div>
        )}

        {/* Empty */}
        {!loading && filteredTuitions.length === 0 && (
          <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-12 text-center">
            <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-100 text-neutral-400">
              <WalletCards size={25} />
            </div>

            <h3 className="mt-4 text-base font-extrabold text-neutral-700">
              پرداختی پیدا نشد
            </h3>

            <p className="mt-2 text-sm font-medium text-neutral-400">
              {hasFilters
                ? "با فیلترهای فعلی موردی برای نمایش وجود ندارد."
                : "هنوز هیچ شهریه‌ای ثبت نشده است."}
            </p>

            {hasFilters && (
              <button
                type="button"
                onClick={clearFilters}
                className="
                  mt-5
                  inline-flex
                  items-center
                  gap-2
                  rounded-xl
                  bg-primary-600
                  px-4
                  py-2.5
                  text-sm
                  font-bold
                  text-white
                  transition
                  hover:bg-primary-700
                "
              >
                حذف فیلترها
              </button>
            )}
          </div>
        )}

        {/* دو جدول جدا: شهریه‌ی کلاس‌ها / فروش برنامه‌ها */}
        {!loading && filteredTuitions.length > 0 && (
          <div className="space-y-10">
            <section>
              <div className="mb-3 flex items-center justify-between gap-3 px-1">
                <div>
                  <h2 className="text-base font-extrabold text-neutral-800">
                    شهریه کلاس‌ها
                  </h2>
                  <p className="mt-1 text-xs font-medium text-neutral-400">
                    {formatAmount(classPayments.length)} مورد · مجموع{" "}
                    {formatAmount(sumActive(classPayments))} تومان
                  </p>
                </div>
              </div>

              {classPayments.length > 0 ? (
                renderRows(classPayments, "class")
              ) : (
                <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-8 text-center text-sm font-bold text-neutral-400">
                  شهریه‌ای برای نمایش وجود ندارد.
                </div>
              )}
            </section>

            <section>
              <div className="mb-3 flex items-center justify-between gap-3 px-1">
                <div>
                  <h2 className="text-base font-extrabold text-neutral-800">
                    فروش برنامه‌های تمرینی و غذایی
                  </h2>
                  <p className="mt-1 text-xs font-medium text-neutral-400">
                    {formatAmount(planPayments.length)} مورد · مجموع{" "}
                    {formatAmount(sumActive(planPayments))} تومان
                  </p>
                </div>
              </div>

              {planPayments.length > 0 ? (
                renderRows(planPayments, "plan")
              ) : (
                <div className="rounded-2xl border border-dashed border-neutral-300 bg-white p-8 text-center text-sm font-bold text-neutral-400">
                  فروش برنامه‌ای برای نمایش وجود ندارد.
                </div>
              )}
            </section>
          </div>
        )}
      </div>

      {editingPayment && (
  <div
    className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/40 p-4 backdrop-blur-sm"
    dir="rtl"
  >
    <div className="w-full max-w-lg rounded-2xl border border-neutral-200 bg-white shadow-2xl">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-neutral-100 px-6 py-5">
        <div>
          <h3 className="text-base font-extrabold text-neutral-900">
            ویرایش پرداخت
          </h3>

          <p className="mt-1 text-xs font-medium text-neutral-400">
            فقط روش پرداخت و توضیحات قابل تغییر است.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setEditingPayment(null)}
          disabled={savingPayment}
          className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-neutral-400 hover:bg-neutral-100 disabled:opacity-50"
        >
          <X size={18} />
        </button>
      </div>

      {/* Form */}
      <div className="space-y-4 p-6">
        {/* Payment Method */}
        <div>
          <label className="mb-2 block text-xs font-extrabold text-neutral-500">
            روش پرداخت
          </label>

          <select
            value={editMethod}
            onChange={(e) => setEditMethod(e.target.value)}
            className="w-full rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm font-bold outline-none focus:border-primary-400 focus:bg-white focus:ring-4 focus:ring-primary-50"
          >
            <option value="CASH">نقدی</option>
            <option value="ONLINE">آنلاین</option>
            <option value="POS">کارتخوان</option>
          </select>
        </div>

        {/* Note */}
        <div>
          <label className="mb-2 block text-xs font-extrabold text-neutral-500">
            توضیحات
          </label>

          <textarea
            rows={4}
            value={editNote}
            onChange={(e) => setEditNote(e.target.value)}
            className="w-full resize-none rounded-2xl border border-neutral-200 bg-neutral-50 px-4 py-3 text-sm font-medium outline-none focus:border-primary-400 focus:bg-white focus:ring-4 focus:ring-primary-50"
          />
        </div>

        {/* Actions */}
        <div className="grid grid-cols-2 gap-3 pt-2">
          <button
            type="button"
            onClick={() => setEditingPayment(null)}
            disabled={savingPayment}
            className="rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm font-extrabold text-neutral-600 hover:bg-neutral-50 disabled:opacity-50"
          >
            انصراف
          </button>

          <button
            type="button"
            onClick={saveEdit}
            disabled={savingPayment}
            className="inline-flex items-center justify-center gap-2 rounded-2xl bg-primary-600 px-4 py-3 text-sm font-extrabold text-white hover:bg-primary-700 disabled:opacity-50"
          >
            <Save size={16} />
            {savingPayment ? "در حال ذخیره..." : "ذخیره تغییرات"}
          </button>
        </div>
      </div>
    </div>
  </div>
)}

    </main>
  );
}
