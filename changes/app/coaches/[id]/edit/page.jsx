"use client";

import Image from "next/image";
import Link from "next/link";
import { use, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import moment from "moment-jalaali";
import {
  ArrowRight,
  CreditCard,
  Loader2,
  Phone,
  Save,
  UploadCloud,
  User,
} from "lucide-react";

import { toEnglishDigits } from "@/lib/formatters";
import CoachFinanceFields, {
  EMPTY_COACH_FINANCE,
  coachFinanceToForm,
  coachFinanceToPayload,
} from "@/components/coach/CoachFinanceFields";

const initialForm = {
  firstname: "",
  lastname: "",
  nationalCode: "",
  phone: "",
  education: "",
  fieldOfStudy: "",
  specialization: "",
  teachingYears: "",
  birthDay: "",
  address: "",
  bio: "",
  image: "",
  ...EMPTY_COACH_FINANCE,
};

function getCoachImageUrl(image) {
  if (!image) return "";

  if (image.startsWith("/api/images/")) {
    return image;
  }

  if (image.startsWith("/")) {
    return image;
  }

  return `/api/images/${image}`;
}

function convertGregorianToJalali(value) {
  if (!value) return "";

  const date = moment(value);

  if (!date.isValid()) return "";

  return toEnglishDigits(date.format("jYYYY/jMM/jDD"));
}

function convertJalaliToGregorian(value) {
  if (!value) return null;

  const normalized = toEnglishDigits(value.trim())
    .replace(/-/g, "/")
    .replace(/\s+/g, "");

  const match = normalized.match(
    /^(\d{4})\/(\d{1,2})\/(\d{1,2})$/
  );

  if (!match) return null;

  const [, year, month, day] = match;

  const jalaliDate = moment(
    `${year}/${month.padStart(2, "0")}/${day.padStart(2, "0")}`,
    "jYYYY/jMM/jDD"
  );

  if (!jalaliDate.isValid()) return null;

  if (
    jalaliDate.jYear() !== Number(year) ||
    jalaliDate.jMonth() !== Number(month) - 1 ||
    jalaliDate.jDate() !== Number(day)
  ) {
    return null;
  }

  return jalaliDate.toDate();
}

export default function EditCoachPage({ params }) {
  const { id } = use(params);
  const router = useRouter();

  const [formData, setFormData] = useState(initialForm);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const [selectedFile, setSelectedFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");

  useEffect(() => {
    let active = true;

    async function fetchCoach() {
      try {
        setLoading(true);
        setError("");

        const response = await fetch(`/api/coaches/${id}`, {
          cache: "no-store",
        });

        const result = await response.json().catch(() => ({}));

        if (!response.ok) {
          throw new Error(
            result.error || "خطا در دریافت اطلاعات مربی."
          );
        }

        const coach = result.data || result;

        if (!active) return;

        setFormData({
          firstname: coach.firstname || "",
          lastname: coach.lastname || "",
          nationalCode: coach.nationalCode || "",
          phone: coach.phone || "",
          education: coach.education || "",
          fieldOfStudy: coach.fieldOfStudy || "",
          specialization: coach.specialization || "",
          teachingYears:
            coach.teachingYears === null ||
            coach.teachingYears === undefined
              ? ""
              : String(coach.teachingYears),
          birthDay: convertGregorianToJalali(coach.birthDay),
          address: coach.address || "",
          bio: coach.bio || "",
          image: coach.image || "",
          ...coachFinanceToForm(coach),
        });

        setPreviewUrl(getCoachImageUrl(coach.image));
      } catch (err) {
        if (active) {
          setError(
            err?.message || "خطا در دریافت اطلاعات مربی."
          );
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    if (id) {
      fetchCoach();
    }

    return () => {
      active = false;
    };
  }, [id]);

  function handleChange(event) {
    const { name, value } = event.target;

    setFormData((current) => ({
      ...current,
      [name]: value,
    }));
  }

  function handleImageChange(event) {
    const file = event.target.files?.[0] || null;

    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setError("حجم تصویر نباید بیشتر از ۵ مگابایت باشد.");
      return;
    }

    setSelectedFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError("");
  }

  async function uploadImageFile() {
    if (!selectedFile) {
      return formData.image || null;
    }

    const data = new FormData();

    data.append("file", selectedFile);
    data.append("type", "coach");

    const response = await fetch("/api/upload", {
      method: "POST",
      body: data,
    });

    const result = await response.json().catch(() => ({}));

    if (!response.ok) {
      throw new Error(
        result.error || "خطا در آپلود تصویر مربی."
      );
    }

    // مهم:
    // مقدار pathname در دیتابیس ذخیره می‌شود.
    // مثال: coach/abc123.webp
    return result.pathname || null;
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (submitting) return;

    setSubmitting(true);
    setError("");

    try {
      const firstname = formData.firstname.trim();
      const lastname = formData.lastname.trim();
      const nationalCode = formData.nationalCode.trim();
      const phone = formData.phone.trim();

      if (!firstname || !lastname) {
        throw new Error(
          "نام و نام خانوادگی الزامی است."
        );
      }

      if (!nationalCode) {
        throw new Error("کد ملی الزامی است.");
      }

      if (!phone) {
        throw new Error("شماره موبایل الزامی است.");
      }

      let gregorianDate = null;

      if (formData.birthDay.trim()) {
        const parsedDate = convertJalaliToGregorian(
          formData.birthDay
        );

        if (!parsedDate) {
          throw new Error(
            "تاریخ تولد واردشده معتبر نیست. تاریخ را به صورت ۱۴۰۳/۰۸/۱۴ وارد کنید."
          );
        }

        gregorianDate = parsedDate.toISOString();
      }

      let teachingYears = null;

      if (formData.teachingYears.trim()) {
        const parsedTeachingYears = Number(
          toEnglishDigits(formData.teachingYears.trim())
        );

        if (
          !Number.isInteger(parsedTeachingYears) ||
          parsedTeachingYears < 0
        ) {
          throw new Error(
            "سابقه مربیگری واردشده معتبر نیست."
          );
        }

        teachingYears = parsedTeachingYears;
      }

      const finance = coachFinanceToPayload(formData);

      const finalImage = await uploadImageFile();

      const payload = {
        firstname,
        lastname,
        nationalCode,
        phone,

        education:
          formData.education.trim() || null,

        fieldOfStudy:
          formData.fieldOfStudy.trim() || null,

        specialization:
          formData.specialization.trim() || null,

        teachingYears,

        birthDay: gregorianDate,

        address:
          formData.address.trim() || null,

        bio:
          formData.bio.trim() || null,

        image: finalImage || null,

        ...finance,
      };

      const response = await fetch(
        `/api/coaches/${id}`,
        {
          method: "PUT",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const result = await response
        .json()
        .catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.error ||
            "خطا در بروزرسانی اطلاعات مربی."
        );
      }

      router.push(`/coaches/${id}`);
      router.refresh();
    } catch (err) {
      setError(
        err?.message ||
          "خطا در ذخیره اطلاعات مربی."
      );
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div
        dir="rtl"
        className="flex min-h-[60vh] flex-col items-center justify-center gap-3"
      >
        <Loader2 className="h-10 w-10 animate-spin text-primary" />

        <p className="font-medium text-text-muted">
          در حال بارگذاری اطلاعات مربی...
        </p>
      </div>
    );
  }

  return (
    <div
      dir="rtl"
      className="mx-auto max-w-4xl space-y-6 p-4 sm:p-6 lg:p-8"
    >
      {/* هدر */}
      <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-black text-text">
            ویرایش اطلاعات مربی
          </h1>

          <p className="mt-1 text-sm text-text-muted">
            مشخصات مربی را بروزرسانی کرده و ذخیره نمایید.
          </p>
        </div>

        <Link
          href={`/coaches/${id}`}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-text-muted transition hover:text-primary"
        >
          <span>بازگشت به جزئیات</span>
          <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      {/* خطا */}
      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        className="space-y-6"
      >
        {/* =====================================================
            تصویر
        ====================================================== */}

        <div className="rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <label className="mb-3 block text-sm font-bold text-text">
            عکس پروفایل مربی
          </label>

          <div className="flex flex-col items-start gap-5 sm:flex-row sm:items-center">
            <div className="relative flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-border bg-surface-muted">
              {previewUrl ? (
                <Image
                  src={previewUrl}
                  alt="پیش‌نمایش تصویر مربی"
                  fill
                  sizes="96px"
                  className="object-cover"
                />
              ) : (
                <User className="h-10 w-10 text-text-muted" />
              )}
            </div>

            <div className="space-y-2">
              <label
                htmlFor="image-upload"
                className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-primary/10 px-4 py-2 text-sm font-bold text-primary transition hover:bg-primary/15"
              >
                <UploadCloud className="h-4 w-4" />

                <span>
                  انتخاب تصویر جدید
                </span>

                <input
                  id="image-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  className="hidden"
                  onChange={handleImageChange}
                />
              </label>

              <p className="text-xs text-text-muted">
                فرمت‌های مجاز: JPG, PNG, WEBP, GIF
                — حداکثر ۵ مگابایت
              </p>
            </div>
          </div>
        </div>

        {/* =====================================================
            اطلاعات فردی
        ====================================================== */}

        <div className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="border-b border-border pb-2 text-base font-black text-text">
            اطلاعات فردی
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput
              label="نام"
              name="firstname"
              value={formData.firstname}
              onChange={handleChange}
              required
            />

            <FormInput
              label="نام خانوادگی"
              name="lastname"
              value={formData.lastname}
              onChange={handleChange}
              required
            />

            <FormInput
              label="کد ملی"
              name="nationalCode"
              value={formData.nationalCode}
              onChange={handleChange}
              required
              dir="ltr"
              icon={<CreditCard className="h-4 w-4" />}
            />

            <FormInput
              label="شماره موبایل"
              name="phone"
              value={formData.phone}
              onChange={handleChange}
              required
              dir="ltr"
              icon={<Phone className="h-4 w-4" />}
            />

            <div>
              <label className="mb-1.5 block text-sm font-bold text-text">
                تاریخ تولد
              </label>

              <input
                type="text"
                name="birthDay"
                value={formData.birthDay}
                onChange={handleChange}
                placeholder="۱۴۰۳/۰۸/۱۴"
                inputMode="numeric"
                dir="ltr"
                className="w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-left text-sm text-text outline-none transition placeholder:text-text-muted/60 focus:border-primary focus:ring-2 focus:ring-primary/20"
              />
            </div>
          </div>
        </div>

        {/* =====================================================
            اطلاعات تحصیلی و شغلی
        ====================================================== */}

        <div className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="border-b border-border pb-2 text-base font-black text-text">
            اطلاعات تحصیلی و شغلی
          </h2>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <FormInput
              label="مدرک تحصیلی"
              name="education"
              value={formData.education}
              onChange={handleChange}
              placeholder="مثلاً کارشناسی ارشد"
            />

            <FormInput
              label="رشته تحصیلی"
              name="fieldOfStudy"
              value={formData.fieldOfStudy}
              onChange={handleChange}
              placeholder="مثلاً تربیت بدنی"
            />

            <FormInput
              label="تخصص"
              name="specialization"
              value={formData.specialization}
              onChange={handleChange}
              placeholder="مثلاً پرورش اندام، فیتنس، فانکشنال"
            />

            <FormInput
              label="سابقه مربیگری (سال)"
              name="teachingYears"
              value={formData.teachingYears}
              onChange={handleChange}
              type="text"
              inputMode="numeric"
              dir="ltr"
            />
          </div>
        </div>

        {/* =====================================================
            آدرس و بیوگرافی
        ====================================================== */}

        <div className="space-y-4 rounded-2xl border border-border bg-surface p-6 shadow-sm">
          <h2 className="border-b border-border pb-2 text-base font-black text-text">
            اطلاعات تکمیلی
          </h2>

          <div className="space-y-4">
            <FormTextarea
              label="آدرس"
              name="address"
              value={formData.address}
              onChange={handleChange}
              rows={2}
            />

            <FormTextarea
              label="بیوگرافی و توضیحات"
              name="bio"
              value={formData.bio}
              onChange={handleChange}
              rows={4}
              placeholder="مختصری درباره سوابق، افتخارات یا شیوه تمرین..."
            />
          </div>
        </div>

        <CoachFinanceFields
          values={formData}
          onChange={(name, value) =>
            setFormData((current) => ({ ...current, [name]: value }))
          }
        />

        {/* =====================================================
            دکمه‌ها
        ====================================================== */}

        <div className="flex items-center justify-end gap-3 pt-2">
          <Link
            href={`/coaches/${id}`}
            className="rounded-xl border border-border px-5 py-2.5 text-sm font-bold text-text-muted transition hover:bg-surface-muted"
          >
            انصراف
          </Link>

          <button
  type="submit"
  disabled={submitting}
  style={{
    backgroundColor: "var(--primary-800)",
    color: "#ffffff",
  }}
  className="
    inline-flex items-center gap-2 rounded-xl
    px-6 py-2.5
    text-sm font-bold
    shadow-sm transition-all duration-200
    hover:opacity-90 active:scale-[0.98]
    disabled:cursor-not-allowed disabled:opacity-50
  "
>
  {submitting ? (
    <>
      <Loader2 className="h-4 w-4 animate-spin" />
      <span>در حال ذخیره...</span>
    </>
  ) : (
    <>
      <Save className="h-4 w-4" />
      <span>ذخیره تغییرات</span>
    </>
  )}
</button>

        </div>
      </form>
    </div>
  );
}

function FormInput({
  label,
  name,
  value,
  onChange,
  type = "text",
  placeholder,
  required = false,
  dir,
  inputMode,
  icon,
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-bold text-text">
        {label}
        {required ? " *" : ""}
      </label>

      <div className="relative">
        <input
          type={type}
          name={name}
          value={value}
          onChange={onChange}
          required={required}
          placeholder={placeholder}
          dir={dir}
          inputMode={inputMode}
          className={`w-full rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-text outline-none transition placeholder:text-text-muted/60 focus:border-primary focus:ring-2 focus:ring-primary/20 ${
            icon ? "pl-10" : ""
          }`}
        />

        {icon && (
          <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">
            {icon}
          </span>
        )}
      </div>
    </div>
  );
}

function FormTextarea({
  label,
  name,
  value,
  onChange,
  rows = 3,
  placeholder,
}) {
  return (
    <div>
      <label className="mb-1.5 block text-sm font-bold text-text">
        {label}
      </label>

      <textarea
        name={name}
        rows={rows}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        className="w-full resize-y rounded-xl border border-border bg-surface px-3.5 py-2.5 text-sm text-text outline-none transition placeholder:text-text-muted/60 focus:border-primary focus:ring-2 focus:ring-primary/20"
      />
    </div>
  );
}
