"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import {
  Activity,
  ArrowRight,
  Calculator,
  Ruler,
  Save,
  Scale,
  UserRound,
} from "lucide-react";

import {
  Alert,
  Button,
  Card,
  Field,
  Input,
  SectionHeader,
} from "@/components/ui";

const measurementFields = [
  { key: "neck", label: "گردن" },
  { key: "shoulder", label: "سرشانه" },
  { key: "chest", label: "سینه" },
  { key: "waist", label: "کمر" },
  { key: "abdomen", label: "شکم" },
  { key: "hip", label: "باسن" },
  { key: "armRight", label: "بازو راست" },
  { key: "armLeft", label: "بازو چپ" },
  { key: "forearmRight", label: "ساعد راست" },
  { key: "forearmLeft", label: "ساعد چپ" },
  { key: "wristRight", label: "مچ دست راست" },
  { key: "wristLeft", label: "مچ دست چپ" },
  { key: "thighRight", label: "ران راست" },
  { key: "thighLeft", label: "ران چپ" },
  { key: "calfRight", label: "ساق راست" },
  { key: "calfLeft", label: "ساق چپ" },
  { key: "ankleRight", label: "مچ پا راست" },
  { key: "ankleLeft", label: "مچ پا چپ" },
];

const compositionFields = [
  { key: "bodyFat", label: "درصد چربی", suffix: "%" },
  { key: "bmi", label: "BMI", suffix: "" },
  { key: "muscleMass", label: "توده عضلانی", suffix: " kg" },
  { key: "fatMass", label: "توده چربی", suffix: " kg" },
  { key: "bodyWater", label: "آب بدن", suffix: "%" },
];

function emptyForm() {
  return {
    memberId: "",
    tuitionPeriodId: "",
    weight: "",
    bodyFat: "",
    bmi: "",
    neck: "",
    shoulder: "",
    chest: "",
    armRight: "",
    armLeft: "",
    forearmRight: "",
    forearmLeft: "",
    wristRight: "",
    wristLeft: "",
    waist: "",
    abdomen: "",
    hip: "",
    thighRight: "",
    thighLeft: "",
    calfRight: "",
    calfLeft: "",
    ankleRight: "",
    ankleLeft: "",
    muscleMass: "",
    fatMass: "",
    bodyWater: "",
    note: "",
  };
}

function toNumberOrNull(value) {
  if (value === "" || value === null || value === undefined) {
    return null;
  }
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function memberName(member) {
  return (
    `${member?.firstname || ""} ${member?.lastname || ""}`.trim() ||
    `شاگرد ${member?.id ?? ""}`
  );
}

function formatDate(value) {
  if (!value) return "—";
  try {
    return new Intl.DateTimeFormat("fa-IR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(value));
  } catch {
    return "—";
  }
}

function getMembersFromResponse(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.members)) return data.members;
  return [];
}

function getPeriodsFromResponse(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.tuitionPeriods)) return data.tuitionPeriods;
  if (Array.isArray(data?.periods)) return data.periods;
  return [];
}

function NewBodyMeasurementPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialMemberId = searchParams.get("memberId") || "";
  const initialTuitionPeriodId = searchParams.get("tuitionPeriodId") || "";

  const [form, setForm] = useState(() => ({
    ...emptyForm(),
    memberId: initialMemberId,
    tuitionPeriodId: initialTuitionPeriodId,
  }));

  const [members, setMembers] = useState([]);
  const [tuitionPeriods, setTuitionPeriods] = useState([]);

  const [loadingMembers, setLoadingMembers] = useState(true);
  const [loadingPeriods, setLoadingPeriods] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const backHref = initialMemberId
    ? `/members/${initialMemberId}/body-measurements`
    : "/body-measurements";

  const selectedMember = useMemo(
    () => members.find((member) => String(member.id) === String(form.memberId)),
    [members, form.memberId]
  );

  useEffect(() => {
    let active = true;

    async function loadMembers() {
      try {
        setLoadingMembers(true);
        setError("");

        const response = await fetch("/api/members?mode=options", {
          cache: "no-store",
        });

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data?.error || "خطا در دریافت فهرست شاگردها.");
        }

        if (!active) return;
        setMembers(getMembersFromResponse(data));
      } catch (err) {
        if (active) {
          setError(err.message || "خطا در دریافت فهرست شاگردها.");
        }
      } finally {
        if (active) {
          setLoadingMembers(false);
        }
      }
    }

    loadMembers();

    return () => {
      active = false;
    };
  }, []);

useEffect(() => {
  if (!form.memberId) {
    return;
  }

    let active = true;

    async function loadTuitionPeriods() {
      try {
        setLoadingPeriods(true);
        setError("");

        const response = await fetch(
          `/api/tuition-periods?memberId=${form.memberId}`,
          {
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(data?.error || "خطا در دریافت دوره‌های شاگرد.");
        }

        if (!active) return;

        const periods = getPeriodsFromResponse(data);
        setTuitionPeriods(periods);

      } catch (err) {
        if (active) {
          setTuitionPeriods([]);
          setForm((current) => ({
            ...current,
            tuitionPeriodId: "",
          }));

          setError(err.message || "خطا در دریافت دوره‌های فعال شاگرد.");
        }
      } finally {
        if (active) {
          setLoadingPeriods(false);
        }
      }
    }

    loadTuitionPeriods();

    return () => {
      active = false;
    };
  }, [form.memberId]);

  function updateField(key, value) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function calculateBmi() {
    const weight = Number(form.weight);
    const height = Number(selectedMember?.height);

    if (
      !Number.isFinite(weight) ||
      weight <= 0 ||
      !Number.isFinite(height) ||
      height <= 0
    ) {
      setError("برای محاسبه BMI، وزن و قد شاگرد باید به‌صورت معتبر ثبت شده باشد.");
      return;
    }

    const heightInMeters = height / 100;
    const bmi = weight / (heightInMeters * heightInMeters);

    updateField("bmi", bmi.toFixed(1));
    setError("");
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!form.memberId) {
      setError("لطفاً شاگرد را انتخاب کنید.");
      return;
    }

    if (!form.tuitionPeriodId) {
      setError("لطفاً دوره فعال شاگرد را انتخاب کنید.");
      return;
    }

    const payload = {
      memberId: Number(form.memberId),
      tuitionPeriodId: Number(form.tuitionPeriodId),
      weight: toNumberOrNull(form.weight),
      bodyFat: toNumberOrNull(form.bodyFat),
      bmi: toNumberOrNull(form.bmi),
      neck: toNumberOrNull(form.neck),
      shoulder: toNumberOrNull(form.shoulder),
      chest: toNumberOrNull(form.chest),
      armRight: toNumberOrNull(form.armRight),
      armLeft: toNumberOrNull(form.armLeft),
      forearmRight: toNumberOrNull(form.forearmRight),
      forearmLeft: toNumberOrNull(form.forearmLeft),
      wristRight: toNumberOrNull(form.wristRight),
      wristLeft: toNumberOrNull(form.wristLeft),
      waist: toNumberOrNull(form.waist),
      abdomen: toNumberOrNull(form.abdomen),
      hip: toNumberOrNull(form.hip),
      thighRight: toNumberOrNull(form.thighRight),
      thighLeft: toNumberOrNull(form.thighLeft),
      calfRight: toNumberOrNull(form.calfRight),
      calfLeft: toNumberOrNull(form.calfLeft),
      ankleRight: toNumberOrNull(form.ankleRight),
      ankleLeft: toNumberOrNull(form.ankleLeft),
      muscleMass: toNumberOrNull(form.muscleMass),
      fatMass: toNumberOrNull(form.fatMass),
      bodyWater: toNumberOrNull(form.bodyWater),
      note: form.note.trim() || null,
    };

    try {
      setSubmitting(true);

      const response = await fetch("/api/body-measurements", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "ثبت اندازه‌گیری انجام نشد.");
      }

      router.push(backHref);
      router.refresh();
    } catch (err) {
      setError(err.message || "خطا در ثبت اندازه‌گیری.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div dir="rtl" className="mx-auto max-w-6xl space-y-6">
      <SectionHeader
        eyebrow="BODY MEASUREMENTS"
        title="ثبت اندازه‌گیری جدید"
        description="ثبت وزن، ترکیب بدنی و اندازه‌های مختلف بدن شاگرد."
        action={
          <Button
            href={backHref}
            variant="secondary"
            icon={<ArrowRight size={17} />}
          >
            بازگشت
          </Button>
        }
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <form onSubmit={handleSubmit} className="space-y-6">
        <Card>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
              <UserRound size={18} />
            </div>

            <div>
              <h2 className="text-sm font-extrabold text-neutral-800">
                اطلاعات شاگرد
              </h2>
              <p className="mt-1 text-xs text-neutral-400">
                شاگرد و دوره مربوط به این اندازه‌گیری را انتخاب کنید.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="شاگرد" required>
              <select
                value={form.memberId}
                onChange={(event) => {
                  updateField("memberId", event.target.value);
                  updateField("tuitionPeriodId", "");
                }}
                disabled={loadingMembers}
                className="w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-800 outline-none transition focus:border-accent-400 focus:ring-4 focus:ring-accent-50 disabled:cursor-not-allowed disabled:bg-neutral-50"
              >
                <option value="">
                  {loadingMembers
                    ? "در حال دریافت شاگردها..."
                    : "انتخاب شاگرد"}
                </option>

                {members.map((member) => (
                  <option key={member.id} value={member.id}>
                    {memberName(member)}
                  </option>
                ))}
              </select>
            </Field>

            <Field label="دوره پرداخت / عضویت" required>
              <select
                value={form.tuitionPeriodId}
                onChange={(event) =>
                  updateField("tuitionPeriodId", event.target.value)
                }
                disabled={!form.memberId || loadingPeriods}
                className="w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-800 outline-none transition focus:border-accent-400 focus:ring-4 focus:ring-accent-50 disabled:cursor-not-allowed disabled:bg-neutral-50"
              >
                <option value="">
                  {!form.memberId
                    ? "ابتدا شاگرد را انتخاب کنید"
                    : loadingPeriods
                    ? "در حال دریافت دوره‌ها..."
                    : tuitionPeriods.length === 0
                    ? "دوره‌ای پیدا نشد"
                    : "انتخاب دوره"}
                </option>

                {tuitionPeriods.map((period) => (
                  <option key={period.id} value={period.id}>
                    {period.class?.title ||
                      period.title ||
                      period.tuition?.title ||
                      `دوره ${period.id}`}
                    {" — "}
                    {formatDate(period.startDate)}
                    {" تا "}
                    {formatDate(period.endDate)}
                    {" ("}
                    {period.usedSessions ?? 0}
                    {"/"}
                    {period.totalSessions}
                    {" جلسه)"}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          {selectedMember && (
            <div className="mt-5 flex flex-wrap gap-3 rounded-2xl bg-neutral-50 p-4">
              <div className="flex items-center gap-2 text-xs text-neutral-500">
                <UserRound size={14} />
                <span>{memberName(selectedMember)}</span>
              </div>

              {selectedMember.height && (
                <div className="flex items-center gap-2 text-xs text-neutral-500">
                  <Ruler size={14} />
                  <span>قد: {selectedMember.height} cm</span>
                </div>
              )}

              {selectedMember.phone && (
                <div className="text-xs text-neutral-500">
                  تلفن: {selectedMember.phone}
                </div>
              )}
            </div>
          )}
        </Card>

        <Card>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
              <Scale size={18} />
            </div>

            <div>
              <h2 className="text-sm font-extrabold text-neutral-800">
                وزن و ترکیب بدنی
              </h2>
              <p className="mt-1 text-xs text-neutral-400">
                اطلاعات پایه مربوط به وضعیت فعلی بدن.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Field label="وزن (kg)">
              <Input
                type="number"
                step="0.1"
                min="0"
                value={form.weight}
                onChange={(event) =>
                  updateField("weight", event.target.value)
                }
                placeholder="مثلاً 78.5"
              />
            </Field>

            {compositionFields.map((field) => (
              <Field
                key={field.key}
                label={`${field.label}${
                  field.suffix ? ` (${field.suffix.trim()})` : ""
                }`}
              >
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  value={form[field.key]}
                  onChange={(event) =>
                    updateField(field.key, event.target.value)
                  }
                  placeholder="—"
                />
              </Field>
            ))}
          </div>

          <div className="mt-5">
            <Button
              type="button"
              variant="secondary"
              icon={<Calculator size={16} />}
              onClick={calculateBmi}
            >
              محاسبه BMI از روی وزن و قد
            </Button>
          </div>
        </Card>

        <Card>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
              <Ruler size={18} />
            </div>

            <div>
              <h2 className="text-sm font-extrabold text-neutral-800">
                اندازه‌های بدن
              </h2>
              <p className="mt-1 text-xs text-neutral-400">
                اندازه‌ها بر حسب سانتی‌متر ثبت می‌شوند.
              </p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {measurementFields.map((field) => (
              <Field key={field.key} label={field.label}>
                <Input
                  type="number"
                  step="0.1"
                  min="0"
                  value={form[field.key]}
                  onChange={(event) =>
                    updateField(field.key, event.target.value)
                  }
                  placeholder="cm"
                />
              </Field>
            ))}
          </div>
        </Card>

        <Card>
          <div className="mb-5 flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-neutral-100 text-neutral-600">
              <Activity size={18} />
            </div>

            <div>
              <h2 className="text-sm font-extrabold text-neutral-800">یادداشت</h2>
              <p className="mt-1 text-xs text-neutral-400">
                توضیحات مربی درباره وضعیت یا روند اندازه‌گیری.
              </p>
            </div>
          </div>

          <Field label="یادداشت">
            <textarea
              value={form.note}
              onChange={(event) => updateField("note", event.target.value)}
              rows={5}
              placeholder="توضیحات مربوط به این اندازه‌گیری..."
              className="w-full resize-y rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-800 outline-none transition placeholder:text-neutral-400 focus:border-accent-400 focus:ring-4 focus:ring-accent-50"
            />
          </Field>
        </Card>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button
            href={backHref}
            type="button"
            variant="secondary"
          >
            انصراف
          </Button>

          <Button
            type="submit"
            loading={submitting}
            icon={<Save size={17} />}
          >
            ثبت اندازه‌گیری
          </Button>
        </div>
      </form>
    </div>
  );
}

export default function NewBodyMeasurementPage() {
  return (
    <Suspense fallback={<div className="mx-auto max-w-6xl p-6" />}>
      <NewBodyMeasurementPageContent />
    </Suspense>
  );
}
