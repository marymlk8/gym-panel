"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import moment from "moment-jalaali";
import { toast } from "@/components/ui/ToastProvider";
import { toEnglishDigits } from "@/lib/formatters";

moment.loadPersian({
  dialect: "persian-modern",
  usePersianDigits: false,
});

const LEVELS = [
  ["BEGINNER", "مبتدی"],
  ["ELEMENTARY", "مقدماتی"],
  ["INTERMEDIATE", "متوسط"],
  ["UPPER_INTERMEDIATE", "متوسط رو به بالا"],
  ["ADVANCED", "پیشرفته"],
  ["PROFESSIONAL", "حرفه‌ای"],
];

const EDUCATION_LEVELS = [
  ["STUDENT", "دانش‌آموز"],
  ["CURRENTLY_STUDYING", "در حال تحصیل"],
  ["DIPLOMA", "دیپلم"],
  ["ASSOCIATE", "کاردانی"],
  ["BACHELOR", "کارشناسی"],
  ["MASTER", "کارشناسی ارشد"],
  ["PHD", "دکتری"],
];

const FITNESS_GOALS = [
  ["WEIGHT_LOSS", "کاهش وزن"],
  ["MUSCLE_GAIN", "عضله‌سازی"],
  ["FAT_LOSS", "کاهش چربی"],
  ["FITNESS", "تناسب اندام"],
  ["STRENGTH", "افزایش قدرت"],
  ["ENDURANCE", "افزایش استقامت"],
  ["FLEXIBILITY", "افزایش انعطاف‌پذیری"],
  ["REHABILITATION", "توان‌بخشی"],
  ["HEALTH", "سلامتی"],
  ["OTHER", "سایر"],
];

function Field({ label, children, className = "" }) {
  return (
    <div className={className}>
      <label className="mb-2 block text-xs font-bold text-[var(--foreground)]">
        {label}
      </label>
      {children}
    </div>
  );
}

function Input({ className = "", ...props }) {
  return (
    <input
      {...props}
      className={`h-11 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 px-3 text-sm text-[var(--foreground)] outline-none transition placeholder:text-[var(--text-muted)]/50 focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[var(--primary)]/20 ${className}`}
    />
  );
}

function Textarea({ className = "", ...props }) {
  return (
    <textarea
      {...props}
      className={`min-h-24 w-full resize-y rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 px-3 py-3 text-sm leading-7 text-[var(--foreground)] outline-none transition placeholder:text-[var(--text-muted)]/50 focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[var(--primary)]/20 ${className}`}
    />
  );
}

function Section({ title, children }) {
  return (
    <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)]">
      <div className="border-b border-[var(--border-soft)] px-4 py-3">
        <h2 className="text-sm font-black text-[var(--foreground)]">{title}</h2>
      </div>
      <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </section>
  );
}

function jalaliToIso(value) {
  const normalized = toEnglishDigits(value || "")
    .trim()
    .replace(/-/g, "/")
    .replace(/\s+/g, "");

  if (!normalized) return null;

  const match = normalized.match(/^(\\d{4})\/(\\d{1,2})\/(\\d{1,2})$/);
  if (!match) return null;

  const [, year, month, day] = match;
  const date = moment(
    `${year}/${month.padStart(2, "0")}/${day.padStart(2, "0")}`,
    "jYYYY/jMM/jDD"
  );

  if (
    !date.isValid() ||
    date.jYear() !== Number(year) ||
    date.jMonth() !== Number(month) - 1 ||
    date.jDate() !== Number(day)
  ) {
    return null;
  }

  return date.startOf("day").toDate().toISOString();
}

export default function NewMemberPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);

  const [form, setForm] = useState({
    firstname: "",
    lastname: "",
    fathername: "",
    nationalCode: "",
    phone: "",
    emergencyPhone: "",
    birthDay: "",
    gender: "",
    educationLevel: "STUDENT",
    educationField: "",
    level: "BEGINNER",
    address: "",
    initialWeight: "",
    height: "",
    bodyFat: "",
    bmi: "",
    fitnessGoal: "",
    fitnessGoalOther: "",
    insuranceCode: "",
    insuranceExpiryDate: "",
    medicalConditions: "",
    medications: "",
    physicalLimitations: "",
    correctiveExerciseNotes: "",
    traits: "",
    notes: "",
    coachOpinion: "",
  });

  function setField(name, value) {
    setForm((current) => ({ ...current, [name]: value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (!form.firstname.trim() || !form.lastname.trim()) {
      toast.error("نام و نام خانوادگی الزامی است.");
      return;
    }

    if (!form.nationalCode.trim()) {
      toast.error("کد ملی الزامی است.");
      return;
    }

    if (!form.phone.trim()) {
      toast.error("شماره تماس الزامی است.");
      return;
    }

    const birthDay = form.birthDay.trim() ? jalaliToIso(form.birthDay) : null;
    if (form.birthDay.trim() && !birthDay) {
      toast.error("تاریخ تولد نامعتبر است.");
      return;
    }

    const insuranceExpiryDate = form.insuranceExpiryDate.trim()
      ? jalaliToIso(form.insuranceExpiryDate)
      : null;
    if (form.insuranceExpiryDate.trim() && !insuranceExpiryDate) {
      toast.error("تاریخ انقضای بیمه نامعتبر است.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/members", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          firstname: form.firstname.trim(),
          lastname: form.lastname.trim(),
          nationalCode: toEnglishDigits(form.nationalCode.trim()),
          phone: toEnglishDigits(form.phone.trim()),
          emergencyPhone: toEnglishDigits(form.emergencyPhone.trim()),
          birthDay,
          insuranceExpiryDate,
          initialWeight: form.initialWeight || null,
          height: form.height || null,
          bodyFat: form.bodyFat || null,
          bmi: form.bmi || null,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "خطا در ثبت عضو.");
      }

      toast.success("عضو با موفقیت ثبت شد.");
      router.push("/members");
      router.refresh();
    } catch (error) {
      console.error("Create member error:", error);
      toast.error(error?.message || "خطا در ثبت عضو.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-6xl p-4 sm:p-6" dir="rtl">
      <div className="mb-6">
        <h1 className="text-2xl font-black text-[var(--foreground)]">ثبت عضو جدید</h1>
        <p className="mt-1 text-sm text-[var(--text-muted)]">
          اطلاعات پرونده عضو را وارد کنید. موارد ستاره‌دار الزامی هستند.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        <Section title="اطلاعات هویتی">
          <Field label="نام *">
            <Input value={form.firstname} onChange={(e) => setField("firstname", e.target.value)} />
          </Field>

          <Field label="نام خانوادگی *">
            <Input value={form.lastname} onChange={(e) => setField("lastname", e.target.value)} />
          </Field>

          <Field label="نام پدر">
            <Input value={form.fathername} onChange={(e) => setField("fathername", e.target.value)} />
          </Field>

          <Field label="کد ملی *">
            <Input
              value={form.nationalCode}
              onChange={(e) => setField("nationalCode", toEnglishDigits(e.target.value))}
              inputMode="numeric"
              dir="ltr"
            />
          </Field>

          <Field label="شماره تماس *">
            <Input
              value={form.phone}
              onChange={(e) => setField("phone", toEnglishDigits(e.target.value))}
              inputMode="tel"
              dir="ltr"
            />
          </Field>

          <Field label="شماره تماس اضطراری">
            <Input
              value={form.emergencyPhone}
              onChange={(e) => setField("emergencyPhone", toEnglishDigits(e.target.value))}
              inputMode="tel"
              dir="ltr"
            />
          </Field>

          <Field label="تاریخ تولد">
            <Input
              value={form.birthDay}
              onChange={(e) => setField("birthDay", e.target.value)}
              placeholder="مثلاً ۱۴۰۵/۰۶/۲۴"
              inputMode="numeric"
              dir="ltr"
            />
          </Field>

          <Field label="جنسیت">
            <select
              value={form.gender}
              onChange={(e) => setField("gender", e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 px-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20"
            >
              <option value="">انتخاب کنید</option>
              <option value="FEMALE">زن</option>
              <option value="MALE">مرد</option>
            </select>
          </Field>
        </Section>

        <Section title="تحصیلات و سطح">
          <Field label="سطح تحصیلی">
            <select
              value={form.educationLevel}
              onChange={(e) => setField("educationLevel", e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 px-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20"
            >
              {EDUCATION_LEVELS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </Field>

          <Field label="رشته تحصیلی">
            <Input value={form.educationField} onChange={(e) => setField("educationField", e.target.value)} />
          </Field>

          <Field label="سطح شاگرد">
            <select
              value={form.level}
              onChange={(e) => setField("level", e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 px-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20"
            >
              {LEVELS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </Field>

          <Field label="هدف ورزشی">
            <select
              value={form.fitnessGoal}
              onChange={(e) => setField("fitnessGoal", e.target.value)}
              className="h-11 w-full rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 px-3 text-sm text-[var(--foreground)] outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--primary)]/20"
            >
              <option value="">انتخاب هدف</option>
              {FITNESS_GOALS.map(([value, label]) => (
                <option key={value} value={value}>{label}</option>
              ))}
            </select>
          </Field>

          {form.fitnessGoal === "OTHER" && (
            <Field label="هدف ورزشی دیگر">
              <Input value={form.fitnessGoalOther} onChange={(e) => setField("fitnessGoalOther", e.target.value)} />
            </Field>
          )}

          <Field label="آدرس" className="sm:col-span-2 lg:col-span-3">
            <Textarea value={form.address} onChange={(e) => setField("address", e.target.value)} />
          </Field>
        </Section>

        <Section title="اطلاعات جسمانی">
          <Field label="وزن اولیه">
            <Input type="number" min="0" step="0.1" value={form.initialWeight} onChange={(e) => setField("initialWeight", e.target.value)} />
          </Field>

          <Field label="قد">
            <Input type="number" min="0" step="0.1" value={form.height} onChange={(e) => setField("height", e.target.value)} />
          </Field>

          <Field label="درصد چربی">
            <Input type="number" min="0" step="0.1" value={form.bodyFat} onChange={(e) => setField("bodyFat", e.target.value)} />
          </Field>

          <Field label="BMI">
            <Input type="number" min="0" step="0.1" value={form.bmi} onChange={(e) => setField("bmi", e.target.value)} />
          </Field>
        </Section>

        <Section title="بیمه و اطلاعات پزشکی">
          <Field label="کد بیمه">
            <Input value={form.insuranceCode} onChange={(e) => setField("insuranceCode", e.target.value)} />
          </Field>

          <Field label="تاریخ انقضای بیمه">
            <Input
              value={form.insuranceExpiryDate}
              onChange={(e) => setField("insuranceExpiryDate", e.target.value)}
              placeholder="مثلاً ۱۴۰۵/۰۶/۲۴"
              inputMode="numeric"
              dir="ltr"
            />
          </Field>

          <Field label="بیماری‌ها / شرایط پزشکی">
            <Textarea value={form.medicalConditions} onChange={(e) => setField("medicalConditions", e.target.value)} />
          </Field>

          <Field label="داروهای مصرفی">
            <Textarea value={form.medications} onChange={(e) => setField("medications", e.target.value)} />
          </Field>

          <Field label="محدودیت‌های جسمانی">
            <Textarea value={form.physicalLimitations} onChange={(e) => setField("physicalLimitations", e.target.value)} />
          </Field>

          <Field label="یادداشت تمرینات اصلاحی">
            <Textarea value={form.correctiveExerciseNotes} onChange={(e) => setField("correctiveExerciseNotes", e.target.value)} />
          </Field>
        </Section>

        <Section title="یادداشت‌ها">
          <Field label="خصوصیات شاگرد">
            <Textarea value={form.traits} onChange={(e) => setField("traits", e.target.value)} placeholder="موارد را با ویرگول جدا کنید." />
          </Field>

          <Field label="یادداشت مدیریت">
            <Textarea value={form.notes} onChange={(e) => setField("notes", e.target.value)} />
          </Field>

          <Field label="نظر مربی" className="sm:col-span-2 lg:col-span-3">
            <Textarea value={form.coachOpinion} onChange={(e) => setField("coachOpinion", e.target.value)} />
          </Field>
        </Section>

        <div className="flex flex-col-reverse gap-3 border-t border-[var(--border-soft)] pt-5 sm:flex-row sm:justify-end">
          <button
            type="button"
            onClick={() => router.back()}
            disabled={loading}
            className="inline-flex h-11 items-center justify-center rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-5 text-xs font-bold text-[var(--foreground)] transition hover:bg-[var(--surface-muted)] disabled:opacity-50"
          >
            انصراف
          </button>

          <button
            type="submit"
            disabled={loading}
            className="inline-flex h-11 items-center justify-center rounded-xl bg-[var(--primary)] px-6 text-xs font-black text-white shadow-sm transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "در حال ثبت..." : "ثبت عضو"}
          </button>
        </div>
      </form>
    </div>
  );
}
