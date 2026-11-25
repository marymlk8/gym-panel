
"use client";

import GraceExtendControl from "./GraceExtendControl";
import GraceGrantControl from "./GraceGrantControl";
import { useGraceState, hasGraceState } from "./useGraceState";
import { periodExtensionState, PERIOD_EXTENSION_LIMIT_MESSAGE } from "@/lib/periodExtension";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CreditCard,
  CheckCircle2,
  AlertCircle,
  BookOpen,
  FileText,
  Check,
  Coins,
} from "lucide-react";

import {
  toPersianDigits,
  formatPersianNumber,
} from "@/lib/formatters";
import { parseJalali } from "@/lib/financeUi";
import JalaliDateInput from "@/components/finance/JalaliDateInput";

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

  // شهریه قسطی (دو قسط؛ اختیاری)
  const [installmentEnabled, setInstallmentEnabled] = useState(false);
  const [firstAmount, setFirstAmount] = useState("");
  const [dueDate, setDueDate] = useState("");

  const [tuitionPeriods, setTuitionPeriods] =
    useState([]);

  const [periodsLoading, setPeriodsLoading] =
    useState(true);

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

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

  // وضعیت «مهلت پرداخت» این کلاس: یک‌بار خوانده و بین دو بلوک تمدید به اشتراک گذاشته می‌شود.
  // «تمدید مهلت پرداخت» و «تمدید مهلت دوره» دو چیز جدا هستند و نباید با هم نمایش داده شوند.
  const graceState = useGraceState(memberId, classId);
  const hasGrace = hasGraceState(graceState);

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

  // هر دوره فقط یک بار قابل تمدید است؛ بعد از آن فرم تمدید نشان داده نمی‌شود (lib/periodExtension.js)
  const extensionLimitReached = periodExtensionState(visibleExtensions.length).limitReached;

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

    if (extensionLimitReached) {
      setError(PERIOD_EXTENSION_LIMIT_MESSAGE);
      return;
    }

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
    setMessage("");
    setError("");
  };

  /*
   * =========================================================
   * ثبت شهریه
   * =========================================================
   */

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

    // اعتبارسنجی شهریه قسطی
    let installmentPayload = null;

    if (installmentEnabled) {
      const first = Number(String(firstAmount).replace(/[^\d]/g, ""));
      const total = Number(classAmount);

      if (!Number.isInteger(first) || first <= 0 || first >= total) {
        setError(
          "مبلغ قسط اول باید بیشتر از صفر و کمتر از مبلغ کل شهریه باشد."
        );
        return;
      }

      const due = parseJalali(dueDate);
      if (!due) {
        setError("تاریخ سررسید قسط دوم را به شکل ۱۴۰۵/۰۷/۱۲ وارد کنید.");
        return;
      }

      installmentPayload = {
        firstAmount: first,
        // سررسید تا پایان همان روز معتبر است
        dueDate: due.endOf("day").toISOString(),
      };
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

            note:
              note.trim() || null,

            ...(installmentPayload
              ? { installment: installmentPayload }
              : {}),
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
      setNote("");
      setInstallmentEnabled(false);
      setFirstAmount("");
      setDueDate("");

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
   * فرم
   * =========================================================
   */

  return (
    <form
      onSubmit={handleSubmit}
      className="ui-card mb-4 p-5 text-right"
      dir="rtl"
    >
      <div className="mb-5 flex items-center justify-between border-b border-neutral-100 pb-3.5">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-primary-50 text-primary-600">
            <CreditCard size={18} />
          </span>

          <div>
            <h3 className="text-sm font-bold text-neutral-800">
              ثبت پرداخت شهریه
            </h3>

            <p className="text-[11px] text-neutral-400">
              ثبت فیش و ایجاد دوره مالی جدید
            </p>
          </div>
        </div>
      </div>

      {message && (
        <div className="mb-4 flex items-center gap-2 rounded-2xl border border-success-100 bg-success-50/80 p-3 text-xs font-semibold text-success-700">
          <CheckCircle2
            size={16}
            className="shrink-0"
          />

          <span>{message}</span>
        </div>
      )}

      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-2xl border border-danger-100 bg-danger-50/80 p-3 text-xs font-semibold text-danger-700">
          <AlertCircle
            size={16}
            className="mt-0.5 shrink-0"
          />

          <span>{error}</span>
        </div>
      )}

      <div className="mb-4 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
        <div>
          <label
            htmlFor="tuition-class"
            className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-neutral-600"
          >
            <BookOpen
              size={14}
              className="text-neutral-400"
            />

            انتخاب کلاس
          </label>

          <select
            id="tuition-class"
            value={classId}
            onChange={(e) =>
              handleClassChange(
                e.target.value
              )
            }
            disabled={loading}
            required
            className="ui-field w-full px-3 py-2.5 text-xs"
          >
            <option value="">
              -- انتخاب کلاس شاگرد --
            </option>

            {enrollments.map(
              (enrollment) => {
                const currentClassId =
                  enrollment.classId ||
                  enrollment.class?.id;

                if (!currentClassId) {
                  return null;
                }

                const classTitle =
                  enrollment.class
                    ?.title ||
                  enrollment.title ||
                  `کلاس #${currentClassId}`;

                return (
                  <option
                    key={
                      enrollment.id ||
                      currentClassId
                    }
                    value={String(
                      currentClassId
                    )}
                  >
                    {classTitle}
                  </option>
                );
              }
            )}
          </select>
        </div>

        <div>
          <div className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-neutral-600">
            <BookOpen
              size={14}
              className="text-neutral-400"
            />

            مشخصات دوره
          </div>

          {selectedClass ? (
            <div className="grid grid-cols-2 gap-2">
              <div className="ui-card-muted px-3 py-2.5">
                <p className="text-[10px] font-medium text-neutral-400">
                  مبلغ شهریه
                </p>

                <p className="mt-0.5 text-xs font-bold text-neutral-800">
                  {classAmount != null
                    ? `${formatPersianNumber(
                        classAmount
                      )} تومان`
                    : "تعریف نشده"}
                </p>
              </div>

              <div className="ui-card-muted px-3 py-2.5">
                <p className="text-[10px] font-medium text-neutral-400">
                  تعداد جلسات
                </p>

                <p className="mt-0.5 text-xs font-bold text-neutral-800">
                  {Number.isInteger(
                    Number(
                      totalSessions
                    )
                  )
                    ? `${formatPersianNumber(
                        totalSessions
                      )} جلسه`
                    : "تعریف نشده"}
                </p>
              </div>
            </div>
          ) : (
            <div className="ui-card-muted px-3 py-2.5 text-xs">
              ابتدا کلاس را انتخاب کنید.
            </div>
          )}
        </div>
      </div>

      {selectedClass && (
        <div className="mb-4">
          {periodsLoading ? (
            <div className="ui-card-muted p-3 text-xs">
              در حال بررسی وضعیت دوره شهریه...
            </div>
          ) : activePeriod ? (
            <div className="rounded-2xl border border-warning-200 bg-warning-50 p-4 text-xs text-warning-800">
              <div className="flex items-start gap-3">
                <AlertCircle
                  size={18}
                  className="mt-0.5 shrink-0 text-warning-600"
                />

                <div>
                  <p className="font-bold text-warning-900">
                    این شاگرد برای این کلاس دوره شهریه فعال دارد.
                  </p>

                  <p className="mt-1 leading-6">
                    {formatPersianNumber(
                      remainingSessions
                    )}{" "}
                    جلسه از دوره فعلی باقی مانده است.
                  </p>

                  {activePeriod.endDate && (
                    <p className="mt-1 text-warning-700">
                      پایان دوره:{" "}
                      {new Date(
                        activePeriod.endDate
                      ).toLocaleDateString(
                        "fa-IR"
                      )}
                    </p>
                  )}

                  <p className="mt-2 font-bold">
                    تا پایان این دوره امکان ثبت شهریه جدید وجود ندارد.
                  </p>

                  <p className="mt-1 text-warning-700">
                    اگر فقط مهلت بیشتری لازم است، از «تمدید مهلت دوره» در پایین استفاده کنید.
                  </p>
                </div>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-success-200 bg-success-50 p-3 text-xs font-semibold text-success-700">
              برای این کلاس دوره شهریه فعالی وجود ندارد و ثبت شهریه جدید امکان‌پذیر است.
            </div>
          )}

          {/* «مهلت پرداخت»: شهریه‌ی جدید هنوز پرداخت نشده (غیر از «تمدید مهلت دوره» پایین).
              هر کنترل فقط در وضعیت خودش نمایش داده می‌شود:
              بدون مهلت → اعطای مهلت؛ در مهلت/مهلت تمام‌شده → تمدید مهلت پرداخت */}
          {classId && <GraceGrantControl key={`g-${classId}`} memberId={memberId} classId={classId} grace={graceState} />}
          {classId && <GraceExtendControl key={`e-${classId}`} memberId={memberId} classId={classId} grace={graceState} />}

          {/* تا وقتی مهلت پرداخت ثبت است، تمدید مهلت دوره‌ی قبلی نشان داده نمی‌شود (قفل دوطرفه) */}
          {!periodsLoading &&
            extendablePeriod &&
            !hasGrace && (
              <div className="ui-card-muted mt-3 p-4 text-xs">
                <p className="font-bold text-neutral-800">
                  تمدید مهلت دوره (بدون پرداخت)
                </p>

                <p className="mt-1 leading-6">
                  {extendablePeriodExpired
                    ? "مهلت دوره‌ی قبلی تمام شده ولی "
                    : "دوره‌ی فعلی "}
                  {formatPersianNumber(
                    extendablePeriod.remaining
                  )}{" "}
                  جلسه باقی‌مانده دارد.
                  {extendablePeriodExpired
                    ? " اگر باشگاه به شاگرد مهلت می‌دهد، همین‌جا تمدید کنید؛ دوره‌ی جدید ساخته نمی‌شود. با ثبت شهریه‌ی جدید، این جلسات از بین می‌روند."
                    : " در صورت نیاز می‌توانید تاریخ پایان همین دوره را جلو ببرید."}
                </p>

                {extendablePeriod.endDate && (
                  <p className="mt-1 text-neutral-500">
                    پایان دوره:{" "}
                    {new Date(
                      extendablePeriod.endDate
                    ).toLocaleDateString(
                      "fa-IR"
                    )}
                  </p>
                )}

                {extensionLimitReached ? (
                  <p className="mt-3 font-bold leading-6 text-warning-700">
                    {PERIOD_EXTENSION_LIMIT_MESSAGE}
                  </p>
                ) : (
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <select
                    value={extendDays}
                    onChange={(e) =>
                      setExtendDays(
                        e.target.value
                      )
                    }
                    disabled={
                      extending || loading
                    }
                    className="ui-field px-3 py-2 text-xs"
                  >
                    <option value="3">
                      ۳ روز
                    </option>
                    <option value="7">
                      ۷ روز
                    </option>
                    <option value="10">
                      ۱۰ روز
                    </option>
                    <option value="14">
                      ۱۴ روز
                    </option>
                    <option value="30">
                      ۳۰ روز
                    </option>
                  </select>

                  <button
                    type="button"
                    onClick={handleExtend}
                    disabled={
                      extending || loading
                    }
                    className="ui-btn ui-btn-primary inline-flex h-9 items-center justify-center gap-2 px-4 text-xs"
                  >
                    {extending
                      ? "در حال تمدید..."
                      : "تمدید مهلت دوره"}
                  </button>
                </div>
                )}

                {extensions.length > 0 && (
                  <div className="mt-3 border-t border-neutral-200 pt-3">
                    <p className="mb-1 font-bold text-neutral-700">
                      سابقه‌ی تمدیدها (
                      {formatPersianNumber(
                        extensions.length
                      )}
                      )
                    </p>

                    <ul className="space-y-1 text-neutral-600">
                      {visibleExtensions.map(
                        (item) => (
                          <li key={item.id}>
                            {new Date(
                              item.createdAt
                            ).toLocaleDateString(
                              "fa-IR"
                            )}
                            {" — "}
                            {formatPersianNumber(
                              item.days
                            )}{" "}
                            روز، تا{" "}
                            {new Date(
                              item.newEndDate
                            ).toLocaleDateString(
                              "fa-IR"
                            )}
                            {item.createdBy
                              ?.username
                              ? ` (${item.createdBy.username})`
                              : ""}
                          </li>
                        )
                      )}
                    </ul>
                  </div>
                )}
              </div>
            )}
        </div>
      )}

      {/* شهریه قسطی (اختیاری) */}
      <div className="mb-4 rounded-2xl border border-neutral-200 bg-neutral-50/60 p-3.5">
        <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-neutral-700">
          <input
            type="checkbox"
            checked={installmentEnabled}
            disabled={loading || !!activePeriod}
            onChange={(e) => {
              setInstallmentEnabled(e.target.checked);
              setMessage("");
              setError("");
            }}
          />
          پرداخت قسطی (در دو قسط)
        </label>

        {installmentEnabled && (
          <div className="mt-3 space-y-3">
            <div>
              <label
                htmlFor="installment-first"
                className="mb-1.5 block text-[11px] font-bold text-neutral-500"
              >
                مبلغ قسط اول (تومان)
              </label>
              <input
                id="installment-first"
                inputMode="numeric"
                dir="ltr"
                value={firstAmount}
                onChange={(e) => setFirstAmount(e.target.value)}
                disabled={loading}
                placeholder="مثلاً 2000000"
                className="ui-field w-full px-3 py-2.5 text-center text-xs"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-[11px] font-bold text-neutral-500">
                تاریخ سررسید قسط دوم
              </label>
              <JalaliDateInput value={dueDate} onChange={setDueDate} disabled={loading} />
            </div>

            {(() => {
              const total = Number(classAmount);
              const first = Number(String(firstAmount).replace(/[^\d]/g, ""));
              if (!Number.isFinite(total) || !(first > 0) || first >= total) return null;
              return (
                <p className="text-[11px] font-medium leading-relaxed text-neutral-500">
                  قسط اول {formatPersianNumber(first)} تومان همین حالا دریافت و دوره فعال می‌شود.
                  قسط دوم {formatPersianNumber(total - first)} تومان تا سررسید باید پرداخت شود
                  (بعد از سررسید ۷ روز مهلت دارد و سپس حضور و غیاب بسته می‌شود).
                </p>
              );
            })()}
          </div>
        )}
      </div>

      <div className="mb-4">
        <label
          htmlFor="payment-method"
          className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-neutral-600"
        >
          <Coins
            size={14}
            className="text-neutral-400"
          />

          روش پرداخت
        </label>

        <select
          id="payment-method"
          value={paymentMethod}
          onChange={(e) => {
            setPaymentMethod(
              e.target.value
            );
            setMessage("");
            setError("");
          }}
          disabled={
            loading ||
            !!activePeriod
          }
          className="ui-field w-full px-3 py-2.5 text-xs"
        >
          <option value="CASH">
            نقدی
          </option>

          <option value="POS">
            کارتخوان (POS)
          </option>

          <option value="ONLINE">
            درگاه آنلاین / کارت به کارت
          </option>
        </select>
      </div>

      <div className="mb-5">
        <label
          htmlFor="tuition-note"
          className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-neutral-600"
        >
          <FileText
            size={14}
            className="text-neutral-400"
          />

          یادداشت (اختیاری)
        </label>

        <textarea
          id="tuition-note"
          rows={2}
          value={note}
          onChange={(e) => {
            setNote(e.target.value);
            setMessage("");
            setError("");
          }}
          placeholder="شماره پیگیری فیش، شماره ارجاع یا توضیحات..."
          disabled={
            loading ||
            !!activePeriod
          }
          className="ui-field w-full resize-none p-3 text-xs"
        />
      </div>

      <button
        type="submit"
        disabled={
          loading ||
          !classId ||
          periodsLoading ||
          !!activePeriod
        }
        className="ui-btn ui-btn-primary inline-flex h-11 w-full items-center justify-center gap-2 px-5 text-xs"
      >
        {loading ? (
          <span>
            در حال ثبت اطلاعات...
          </span>
        ) : activePeriod ? (
          <>
            <AlertCircle size={16} />
            <span>
              دوره فعلی هنوز فعال است
            </span>
          </>
        ) : (
          <>
            <Check size={16} />
            <span>
              ثبت نهایی شهریه
            </span>
          </>
        )}
      </button>
    </form>
  );
}
