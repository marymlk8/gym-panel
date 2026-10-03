
"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Check,
  Banknote,
  Landmark,
  ChevronDown,
} from "lucide-react";
import { Alert, Segmented, Select, Field, Input, Textarea } from "@/components/ui";

import {
  toPersianDigits,
  toEnglishDigits,
  formatPersianNumber,
} from "@/lib/formatters";

// تبدیل ورودی قیمت (ارقام فارسی، جداکننده‌ی هزارگان) به تومانِ صحیح؛ نامعتبر = null
function parsePlanPrice(value) {
  const raw = toEnglishDigits(String(value ?? ""))
    .replace(/[,٬\s]/g, "")
    .trim();
  if (raw === "") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export default function TuitionForm({
  memberId,
  enrollments = [],
  onSaved,
}) {
  const router = useRouter();

  const [selectedClassId, setSelectedClassId] =
    useState("");

  const [paymentMethod, setPaymentMethod] =
    useState("CASH");

  const [note, setNote] = useState("");

  // کد تخفیف (پیش‌نمایش فقط برای نمایش است؛ مبلغ نهایی را همیشه سرور حساب می‌کند)
  const [discountCode, setDiscountCode] = useState("");
  const [discountInfo, setDiscountInfo] = useState(null);
  const [discountError, setDiscountError] = useState("");
  const [discountLoading, setDiscountLoading] = useState(false);

  const [tuitionPeriods, setTuitionPeriods] =
    useState([]);

  const [periodsLoading, setPeriodsLoading] =
    useState(true);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  // برنامه‌های اضافه (هزینه‌ی جدا؛ قیمت پیش‌فرض از مربیِ کلاس)
  const [planOptions, setPlanOptions] = useState(null);
  const [workoutOn, setWorkoutOn] = useState(false);
  const [workoutPrice, setWorkoutPrice] = useState("");
  const [nutritionOn, setNutritionOn] = useState(false);
  const [nutritionPrice, setNutritionPrice] = useState("");

  // تمدید مهلت دوره (بدون پرداخت)
  const [extendDays, setExtendDays] = useState("7");
  const [extending, setExtending] = useState(false);
  const [extensions, setExtensions] = useState([]);

  /*
   * =========================================================
   * دریافت دوره‌های شهریه
   * =========================================================
   */

  useEffect(() => {
    let cancelled = false;

    async function fetchTuitionPeriods() {
      if (!memberId) {
        setTuitionPeriods([]);
        setPeriodsLoading(false);
        return;
      }

      setPeriodsLoading(true);

      try {
        const res = await fetch(
          `/api/tuitions?memberId=${encodeURIComponent(
            memberId
          )}`,
          {
            method: "GET",
            cache: "no-store",
          }
        );

        let data = [];

        try {
          data = await res.json();
        } catch {
          data = [];
        }

        if (!res.ok) {
          throw new Error(
            data?.error ||
              "دریافت وضعیت دوره‌های شهریه انجام نشد."
          );
        }

        if (cancelled) return;

        const periods = Array.isArray(data)
          ? data.flatMap(
              (tuition) =>
                Array.isArray(
                  tuition?.tuitionPeriods
                )
                  ? tuition.tuitionPeriods
                  : []
            )
          : [];

        setTuitionPeriods(periods);
        setError("");
      } catch (err) {
        if (cancelled) return;

        console.error(
          "Error fetching tuition periods:",
          err
        );

        setTuitionPeriods([]);

        setError(
          err.message ||
            "دریافت وضعیت دوره‌های شهریه انجام نشد."
        );
      } finally {
        if (!cancelled) {
          setPeriodsLoading(false);
        }
      }
    }

    fetchTuitionPeriods();

    return () => {
      cancelled = true;
    };
  }, [memberId]);

  /*
   * =========================================================
   * کلاس انتخاب‌شده
   * =========================================================
   */

  const classId = useMemo(() => {
    const availableClassIds =
      enrollments
        .map(
          (enrollment) =>
            enrollment?.classId ||
            enrollment?.class?.id
        )
        .filter(Boolean)
        .map(String);

    if (
      selectedClassId &&
      availableClassIds.includes(
        String(selectedClassId)
      )
    ) {
      return String(selectedClassId);
    }

    return availableClassIds[0] || "";
  }, [
    enrollments,
    selectedClassId,
  ]);

  // با تغییر کلاس، قیمت پیش‌فرض برنامه‌های مربیِ همان کلاس بارگذاری و انتخاب‌ها پاک می‌شود
  useEffect(() => {
    setWorkoutOn(false);
    setNutritionOn(false);
    setPlanOptions(null);
    setWorkoutPrice("");
    setNutritionPrice("");

    if (!classId) return;

    let cancelled = false;

    fetch(`/api/tuitions/plan-options?classId=${encodeURIComponent(classId)}`, {
      cache: "no-store",
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (cancelled || !data) return;
        setPlanOptions(data);
        setWorkoutPrice(data.workoutPlanPrice != null ? String(data.workoutPlanPrice) : "");
        setNutritionPrice(data.nutritionPlanPrice != null ? String(data.nutritionPlanPrice) : "");
      })
      .catch(() => {});

    return () => {
      cancelled = true;
    };
  }, [classId]);

  const selectedEnrollment =
    enrollments.find((enrollment) => {
      const currentClassId =
        enrollment.classId ||
        enrollment.class?.id;

      return (
        String(currentClassId) ===
        String(classId)
      );
    });

  const selectedClass =
    selectedEnrollment?.class || null;

  const classAmount =
    selectedClass?.tuitionAmount;

  const totalSessions =
    selectedClass?.totalSessions;

  /*
   * =========================================================
   * دوره فعال کلاس انتخاب‌شده
   * =========================================================
   */

  const activePeriod = useMemo(() => {
    if (!classId) return null;

    const now = new Date();

    return (
      tuitionPeriods.find((period) => {
        if (
          Number(period.classId) !==
          Number(classId)
        ) {
          return false;
        }

        if (!period.isActive) {
          return false;
        }

        const endDate = period.endDate
          ? new Date(period.endDate)
          : null;

        const expired =
          endDate && endDate <= now;

        const sessionsFinished =
          Number(
            period.usedSessions || 0
          ) >=
          Number(
            period.totalSessions || 0
          );

        return (
          !expired &&
          !sessionsFinished
        );
      }) || null
    );
  }, [
    classId,
    tuitionPeriods,
  ]);

  const remainingSessions =
    activePeriod
      ? Math.max(
          Number(
            activePeriod.totalSessions ||
              0
          ) -
            Number(
              activePeriod.usedSessions ||
                0
            ),
          0
        )
      : 0;

  /*
   * =========================================================
   * دوره‌ی قابل تمدید مهلت
   *
   * آخرین دوره‌ی پرداخت‌شده‌ی این کلاس که هنوز جلسه‌ی باقی‌مانده
   * دارد؛ چه مهلتش تمام شده باشد چه هنوز فعال باشد.
   * (لیست دوره‌ها فقط از پرداخت‌های حذف‌نشده ساخته می‌شود.)
   * =========================================================
   */

  const extendablePeriod = useMemo(() => {
    if (!classId) return null;

    const latest = tuitionPeriods
      .filter(
        (period) =>
          Number(period.classId) ===
          Number(classId)
      )
      .sort(
        (a, b) =>
          new Date(b.startDate) -
          new Date(a.startDate)
      )[0];

    if (!latest) return null;

    const remaining =
      Number(latest.totalSessions || 0) -
      Number(latest.usedSessions || 0);

    return remaining > 0
      ? { ...latest, remaining }
      : null;
  }, [classId, tuitionPeriods]);

  const extendablePeriodExpired =
    extendablePeriod?.endDate
      ? new Date(extendablePeriod.endDate) <=
        new Date()
      : false;

  /*
   * سابقه‌ی تمدیدهای دوره‌ی قابل تمدید
   */
  async function loadExtensions(periodId) {
    if (!periodId) {
      setExtensions([]);
      return;
    }

    try {
      const res = await fetch(
        `/api/tuition-periods/${periodId}/extend`,
        { cache: "no-store" }
      );

      if (!res.ok) return;

      const data = await res.json();

      setExtensions(
        Array.isArray(data?.extensions)
          ? data.extensions
          : []
      );
    } catch (loadError) {
      console.error(
        "Error loading extensions:",
        loadError
      );
    }
  }

  const extendablePeriodId =
    extendablePeriod?.id ?? null;

  useEffect(() => {
    if (!extendablePeriodId) return;

    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(
          `/api/tuition-periods/${extendablePeriodId}/extend`,
          { cache: "no-store" }
        );

        if (!res.ok || cancelled) return;

        const data = await res.json();

        if (!cancelled) {
          setExtensions(
            Array.isArray(data?.extensions)
              ? data.extensions
              : []
          );
        }
      } catch (loadError) {
        console.error(
          "Error loading extensions:",
          loadError
        );
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [extendablePeriodId]);

  const visibleExtensions = extendablePeriodId ? extensions : [];

  async function refreshTuitionPeriods() {
    try {
      const res = await fetch(
        `/api/tuitions?memberId=${encodeURIComponent(
          memberId
        )}`,
        { cache: "no-store" }
      );

      if (!res.ok) return;

      const data = await res.json();

      const periods = Array.isArray(data)
        ? data.flatMap((tuition) =>
            Array.isArray(
              tuition?.tuitionPeriods
            )
              ? tuition.tuitionPeriods
              : []
          )
        : [];

      setTuitionPeriods(periods);
    } catch (refreshError) {
      console.error(
        "Error refreshing tuition periods:",
        refreshError
      );
    }
  }

  const handleExtend = async () => {
    if (!extendablePeriod || extending) return;

    setMessage("");
    setError("");
    setExtending(true);

    try {
      const res = await fetch(
        `/api/tuition-periods/${extendablePeriod.id}/extend`,
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            days: Number(extendDays),
          }),
        }
      );

      let data = {};

      try {
        data = await res.json();
      } catch {
        data = {};
      }

      if (!res.ok) {
        throw new Error(
          data.error ||
            "خطا در تمدید مهلت دوره"
        );
      }

      setMessage(
        data.message ||
          "مهلت دوره تمدید شد."
      );

      await refreshTuitionPeriods();
      await loadExtensions(
        extendablePeriod.id
      );
      router.refresh();
    } catch (err) {
      console.error(
        "Error extending tuition period:",
        err
      );

      setError(
        err.message ||
          "خطا در تمدید مهلت دوره"
      );
    } finally {
      setExtending(false);
    }
  };

  /*
   * =========================================================
   * تغییر کلاس
   * =========================================================
   */

  const handleClassChange = (value) => {
    setSelectedClassId(value);
    setDiscountCode("");
    setDiscountInfo(null);
    setDiscountError("");
    setMessage("");
    setError("");
  };

  /*
   * =========================================================
   * ثبت شهریه
   * =========================================================
   */

  const handleApplyDiscount = async () => {
    const code = discountCode.trim();
    if (!code || !classId) return;

    setDiscountLoading(true);
    setDiscountError("");
    setDiscountInfo(null);

    try {
      const res = await fetch("/api/discount-codes/validate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, classId: Number(classId) }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.error || "کد تخفیف معتبر نیست.");
      }

      setDiscountInfo(data);
    } catch (err) {
      setDiscountError(err.message || "خطا در بررسی کد تخفیف.");
    } finally {
      setDiscountLoading(false);
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (loading) return;

    setMessage("");
    setError("");

    const numericMemberId =
      Number(memberId);

    const numericClassId =
      Number(classId);

    if (
      !Number.isInteger(
        numericMemberId
      ) ||
      numericMemberId <= 0
    ) {
      setError(
        "شناسه شاگرد نامعتبر است. لطفاً صفحه را بازخوانی کنید."
      );
      return;
    }

    if (
      !Number.isInteger(
        numericClassId
      ) ||
      numericClassId <= 0
    ) {
      setError(
        "لطفاً کلاس مربوط به این پرداخت را انتخاب کنید."
      );
      return;
    }

    if (!selectedClass) {
      setError(
        "اطلاعات کلاس انتخاب‌شده پیدا نشد."
      );
      return;
    }

    if (activePeriod) {
      setError(
        "برای این شاگرد در این کلاس هنوز یک دوره شهریه فعال وجود دارد."
      );
      return;
    }

    if (
      classAmount === null ||
      classAmount === undefined ||
      Number(classAmount) <= 0
    ) {
      setError(
        "مبلغ شهریه برای این کلاس تعریف نشده است."
      );
      return;
    }

    if (
      !Number.isInteger(
        Number(totalSessions)
      ) ||
      Number(totalSessions) <= 0
    ) {
      setError(
        "تعداد جلسات برای این کلاس تعریف نشده است."
      );
      return;
    }

    for (const plan of selectedPlans) {
      if (!plan.price) {
        setError(`قیمت ${plan.label} را به‌صورت عدد صحیح (تومان) وارد کنید.`);
        return;
      }
    }

    setLoading(true);

    try {
      const res = await fetch(
        "/api/tuitions",
        {
          method: "POST",
          headers: {
            "Content-Type":
              "application/json",
          },
          body: JSON.stringify({
            memberId:
              numericMemberId,

            classId:
              numericClassId,

            paymentMethod,

            discountCode:
              discountInfo?.code || null,

            plans: selectedPlans.map((plan) => ({
              type: plan.type,
              price: plan.price,
            })),

            note:
              note.trim() || null,
          }),
        }
      );

      let data = {};

      try {
        data = await res.json();
      } catch {
        data = {};
      }

      if (!res.ok) {
        throw new Error(
          data.error ||
            data.message ||
            "خطا در ثبت شهریه"
        );
      }

      setMessage(
        "شهریه با موفقیت ثبت شد و دوره جدید ایجاد گردید."
      );

      setError("");
      setPaymentMethod("CASH");
      setWorkoutOn(false);
      setNutritionOn(false);
      setNote("");
      setDiscountCode("");
      setDiscountInfo(null);
      setDiscountError("");

      /*
       * وضعیت دوره را دوباره از API می‌گیریم
       * تا فرم بلافاصله قفل شود.
       */
      try {
        const periodRes =
          await fetch(
            `/api/tuitions?memberId=${encodeURIComponent(
              numericMemberId
            )}`,
            {
              cache: "no-store",
            }
          );

        if (periodRes.ok) {
          const periodData =
            await periodRes.json();

          const periods =
            Array.isArray(
              periodData
            )
              ? periodData.flatMap(
                  (tuition) =>
                    Array.isArray(
                      tuition?.tuitionPeriods
                    )
                      ? tuition.tuitionPeriods
                      : []
                )
              : [];

          setTuitionPeriods(
            periods
          );
        }
      } catch (refreshError) {
        console.error(
          "Error refreshing tuition periods:",
          refreshError
        );
      }

      if (
        typeof onSaved ===
        "function"
      ) {
        onSaved(data);
      }

      router.refresh();
    } catch (err) {
      console.error(
        "Error submitting tuition:",
        err
      );

      setMessage("");

      setError(
        err.message ||
          "خطای شبکه در ثبت شهریه. لطفاً دوباره تلاش کنید."
      );
    } finally {
      setLoading(false);
    }
  };

  /*
   * =========================================================
   * عدم وجود کلاس
   * =========================================================
   */

  if (
    !enrollments ||
    enrollments.length === 0
  ) {
    return (
      <div
        className="flex items-start gap-3 rounded-2xl border border-warning-200/80 bg-warning-50/60 p-4 text-xs font-medium text-warning-800"
        dir="rtl"
      >
        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-warning-100 text-warning-600">
          <AlertCircle size={16} />
        </span>

        <div className="leading-relaxed">
          <p className="font-bold text-warning-900">
            شاگرد در هیچ کلاسی ثبت‌نام نشده است.
          </p>

          <p className="mt-0.5 text-warning-700/90">
            برای ثبت شهریه، ابتدا شاگرد را در یک کلاس فعال ثبت‌نام نمایید.
          </p>
        </div>
      </div>
    );
  }

  /*
   * =========================================================
   * فرم — سه مرحله‌ی واضح: ۱) وضعیت دوره ۲) روش پرداخت ۳) مبلغ و ثبت
   * =========================================================
   */

  const multiple = enrollments.length > 1;
  const fmtDate = (d) => new Date(d).toLocaleDateString("fa-IR");
  const tuitionPayable =
    discountInfo?.finalAmount != null
      ? Number(discountInfo.finalAmount)
      : classAmount != null
      ? Number(classAmount)
      : null;

  const selectedPlans = [
    workoutOn && { type: "WORKOUT_PLAN", label: "برنامه تمرینی", price: parsePlanPrice(workoutPrice) },
    nutritionOn && { type: "NUTRITION_PLAN", label: "برنامه غذایی", price: parsePlanPrice(nutritionPrice) },
  ].filter(Boolean);

  const plansTotal = selectedPlans.reduce((sum, plan) => sum + (plan.price || 0), 0);

  // جمع کل = شهریه‌ی بعد از تخفیف + برنامه‌های انتخاب‌شده (تخفیف فقط روی شهریه‌ی کلاس است)
  const payable = tuitionPayable != null ? tuitionPayable + plansTotal : null;

  const methodOptions = [
    { value: "CASH", label: "نقدی", icon: Banknote },
    { value: "POS", label: "کارتخوان", icon: CreditCard },
    { value: "ONLINE", label: "آنلاین / کارت به کارت", icon: Landmark },
  ];

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-border bg-white p-4 text-right sm:p-5"
      dir="rtl"
    >
      <div className="mb-4 flex items-center gap-3">
        <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
          <CreditCard size={19} />
        </span>
        <div>
          <h3 className="text-sm font-extrabold text-foreground">ثبت پرداخت شهریه</h3>
          <p className="t-caption">{selectedClass?.title || "کلاس را انتخاب کنید"}</p>
        </div>
      </div>

      {message && <Alert variant="success" className="mb-4">{message}</Alert>}
      {error && <Alert variant="danger" className="mb-4">{error}</Alert>}

      {multiple && (
        <Field label="کلاس" htmlFor="tuition-class" className="mb-4">
          <Select
            id="tuition-class"
            value={classId}
            onChange={(e) => handleClassChange(e.target.value)}
            disabled={loading}
            required
            empty="انتخاب کلاس"
          >
            {enrollments.map((enrollment) => {
              const currentClassId = enrollment.classId || enrollment.class?.id;
              if (!currentClassId) return null;
              return (
                <option key={enrollment.id || currentClassId} value={String(currentClassId)}>
                  {enrollment.class?.title || enrollment.title || `کلاس #${currentClassId}`}
                </option>
              );
            })}
          </Select>
        </Field>
      )}

      {/* ۱) وضعیت دوره */}
      {selectedClass && (
        <div className="mb-5">
          {periodsLoading ? (
            <p className="rounded-xl bg-surface-muted px-4 py-3 text-xs font-medium text-text-muted">
              در حال بررسی وضعیت دوره...
            </p>
          ) : activePeriod ? (
            <Alert variant="warning">
              <p className="font-bold">این کلاس دوره‌ی شهریه‌ی فعال دارد؛ پرداخت جدید لازم نیست.</p>
              <p className="mt-1 font-medium">
                {formatPersianNumber(remainingSessions)} جلسه باقی مانده
                {activePeriod.endDate ? ` • پایان دوره: ${fmtDate(activePeriod.endDate)}` : ""}
              </p>
            </Alert>
          ) : (
            <Alert variant="success">دوره‌ی فعالی نیست؛ می‌توانید پرداخت جدید ثبت کنید.</Alert>
          )}

          {!periodsLoading && extendablePeriod && (
            <div className="mt-3 rounded-xl border border-border bg-surface-muted/60 p-4 text-xs text-text-secondary">
              <p className="font-bold text-foreground">تمدید مهلت (بدون پرداخت)</p>
              <p className="mt-1 leading-6">
                {extendablePeriodExpired ? "مهلت دوره‌ی قبلی تمام شده ولی " : "دوره‌ی فعلی "}
                {formatPersianNumber(extendablePeriod.remaining)} جلسه باقی‌مانده دارد.
                {extendablePeriod.endDate ? ` پایان: ${fmtDate(extendablePeriod.endDate)}.` : ""}
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <div className="w-32">
                  <Select
                    value={extendDays}
                    onChange={(e) => setExtendDays(e.target.value)}
                    disabled={extending || loading}
                    aria-label="تعداد روز تمدید"
                    className="py-2"
                  >
                    {["3", "7", "10", "14", "30"].map((d) => (
                      <option key={d} value={d}>{toPersianDigits(d)} روز</option>
                    ))}
                  </Select>
                </div>
                <button
                  type="button"
                  onClick={handleExtend}
                  disabled={extending || loading}
                  className="inline-flex min-h-10 items-center justify-center rounded-xl border border-primary-700 bg-white px-4 text-xs font-bold text-primary-900 transition-colors hover:bg-primary-50 disabled:opacity-50"
                >
                  {extending ? "در حال تمدید..." : "تمدید مهلت"}
                </button>
              </div>

              {extensions.length > 0 && (
                <details className="mt-3 border-t border-border pt-3">
                  <summary className="cursor-pointer font-bold text-text-secondary">
                    سابقه‌ی تمدیدها ({formatPersianNumber(extensions.length)})
                  </summary>
                  <ul className="mt-2 space-y-1">
                    {visibleExtensions.map((item) => (
                      <li key={item.id}>
                        {fmtDate(item.createdAt)} — {formatPersianNumber(item.days)} روز، تا {fmtDate(item.newEndDate)}
                        {item.createdBy?.username ? ` (${item.createdBy.username})` : ""}
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </div>
          )}
        </div>
      )}

      {/* فقط وقتی پرداخت ممکن است، فیلدها را نشان بده (نه فیلد غیرفعال) */}
      {selectedClass && !activePeriod && !periodsLoading && (
        <>
          <div className="mb-5">
            <p className="mb-2 text-xs font-bold text-neutral-700">روش پرداخت</p>
            <Segmented
              name="payment-method"
              value={paymentMethod}
              onChange={(v) => {
                setPaymentMethod(v);
                setMessage("");
                setError("");
              }}
              options={methodOptions}
              disabled={loading}
            />
          </div>

          <div className="mb-5 grid gap-3">
            <details className="group rounded-xl border border-border" open={Boolean(discountCode || discountInfo)}>
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-xs font-bold text-text-secondary [&::-webkit-details-marker]:hidden">
                کد تخفیف دارید؟
                <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
              </summary>
              <div className="border-t border-border-soft p-4">
                <div className="flex gap-2">
                  <Input
                    id="discount-code"
                    dir="ltr"
                    value={discountCode}
                    onChange={(e) => {
                      setDiscountCode(e.target.value.toUpperCase());
                      setDiscountInfo(null);
                      setDiscountError("");
                    }}
                    disabled={loading || !classId}
                    placeholder="مثلاً OFF20"
                  />
                  <button
                    type="button"
                    onClick={handleApplyDiscount}
                    disabled={discountLoading || !discountCode.trim() || !classId}
                    className="shrink-0 rounded-xl border border-primary-700 bg-white px-5 text-xs font-bold text-primary-900 transition-colors hover:bg-primary-50 disabled:opacity-50"
                  >
                    {discountLoading ? "..." : "اعمال"}
                  </button>
                </div>
                {discountError && <p className="mt-2 text-xs font-semibold text-danger-700">{discountError}</p>}
              </div>
            </details>

            <details className="group rounded-xl border border-border" open={workoutOn || nutritionOn}>
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-xs font-bold text-text-secondary [&::-webkit-details-marker]:hidden">
                برنامه‌ی تمرینی / غذایی (هزینه‌ی جدا)
                <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
              </summary>
              <div className="space-y-3 border-t border-border-soft p-4">
                <p className="text-[11px] font-medium leading-5 text-text-muted">
                  اگر شاگرد برنامه را جدا از شهریه می‌خرد، تیک بزنید. قیمت پیش‌فرض را
                  {planOptions?.coachName ? ` «${planOptions.coachName}»` : " مربی"} تعیین کرده و قابل تغییر است.
                  تخفیف فقط روی شهریه‌ی کلاس اعمال می‌شود.
                </p>

                {[
                  { key: "workout", label: "برنامه تمرینی", on: workoutOn, setOn: setWorkoutOn, price: workoutPrice, setPrice: setWorkoutPrice },
                  { key: "nutrition", label: "برنامه غذایی", on: nutritionOn, setOn: setNutritionOn, price: nutritionPrice, setPrice: setNutritionPrice },
                ].map((row) => (
                  <div key={row.key} className="flex flex-wrap items-center gap-3">
                    <label className="flex min-w-36 items-center gap-2 text-xs font-bold text-text-secondary">
                      <input
                        type="checkbox"
                        checked={row.on}
                        disabled={loading}
                        onChange={(e) => {
                          row.setOn(e.target.checked);
                          setMessage("");
                          setError("");
                        }}
                        className="h-4 w-4 rounded border-border accent-primary-700"
                      />
                      {row.label}
                    </label>

                    {row.on && (
                      <div className="flex items-center gap-2">
                        <div className="w-40">
                          <Input
                            dir="ltr"
                            inputMode="numeric"
                            value={row.price}
                            disabled={loading}
                            onChange={(e) => row.setPrice(e.target.value)}
                            placeholder="قیمت"
                            aria-label={`قیمت ${row.label}`}
                          />
                        </div>
                        <span className="text-[11px] font-bold text-text-muted">تومان</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </details>

            <details className="group rounded-xl border border-border" open={Boolean(note)}>
              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-xs font-bold text-text-secondary [&::-webkit-details-marker]:hidden">
                یادداشت / شماره پیگیری
                <ChevronDown size={16} className="transition-transform group-open:rotate-180" />
              </summary>
              <div className="border-t border-border-soft p-4">
                <Textarea
                  id="tuition-note"
                  rows={2}
                  value={note}
                  onChange={(e) => {
                    setNote(e.target.value);
                    setMessage("");
                    setError("");
                  }}
                  placeholder="شماره پیگیری فیش، شماره ارجاع یا توضیحات..."
                  disabled={loading}
                />
              </div>
            </details>
          </div>

          {/* ۳) مبلغ قابل پرداخت */}
          <div className="mb-4 rounded-xl bg-primary-50 px-4 py-3.5">
            <dl className="space-y-1.5 text-xs">
              <div className="flex items-center justify-between text-text-secondary">
                <dt>شهریه‌ی دوره{Number.isInteger(Number(totalSessions)) ? ` (${formatPersianNumber(totalSessions)} جلسه)` : ""}</dt>
                <dd className="t-num font-bold">
                  {classAmount != null ? `${formatPersianNumber(discountInfo?.originalAmount ?? classAmount)} تومان` : "تعریف نشده"}
                </dd>
              </div>
              {discountInfo && (
                <div className="flex items-center justify-between text-success-800">
                  <dt>تخفیف</dt>
                  <dd className="t-num font-bold">− {formatPersianNumber(discountInfo.discountAmount)} تومان</dd>
                </div>
              )}
              {selectedPlans.map((plan) => (
                <div key={plan.type} className="flex items-center justify-between text-text-secondary">
                  <dt>{plan.label}</dt>
                  <dd className="t-num font-bold">
                    {plan.price ? `${formatPersianNumber(plan.price)} تومان` : "قیمت وارد نشده"}
                  </dd>
                </div>
              ))}
              <div className="flex items-center justify-between border-t border-primary-100 pt-2 text-sm font-extrabold text-primary-950">
                <dt>مبلغ قابل پرداخت</dt>
                <dd className="t-num">{payable != null ? `${formatPersianNumber(payable)} تومان` : "—"}</dd>
              </div>
            </dl>
          </div>
        </>
      )}

      <button
        type="submit"
        disabled={loading || !classId || periodsLoading || !!activePeriod}
        className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-xl bg-primary-800 px-5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-primary-900 disabled:cursor-not-allowed disabled:bg-neutral-200 disabled:text-neutral-500 disabled:shadow-none"
      >
        {loading ? (
          "در حال ثبت..."
        ) : activePeriod ? (
          <>
            <AlertCircle size={17} /> دوره‌ی فعلی هنوز فعال است
          </>
        ) : (
          <>
            <Check size={17} /> ثبت پرداخت{payable != null ? ` — ${formatPersianNumber(payable)} تومان` : ""}
          </>
        )}
      </button>
    </form>
  );
}
