"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";
import moment from "moment-jalaali";
import { ArrowRight, ImagePlus, Save } from "lucide-react";

import { toEnglishDigits } from "@/lib/formatters";
import CoachFinanceFields, {
  EMPTY_COACH_FINANCE,
  coachFinanceToPayload,
} from "@/components/coach/CoachFinanceFields";

import {
  Alert,
  Button,
  Card,
  Field,
  Input,
  SectionHeader,
  Textarea,
} from "@/components/ui";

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

export default function NewCoachPage() {
  const router = useRouter();

  const [form, setForm] = useState(initialForm);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function change(key, value) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  function selectImage(event) {
    const file = event.target.files?.[0] || null;

    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      setError("حجم تصویر نباید بیشتر از ۵ مگابایت باشد.");
      return;
    }

    setImageFile(file);
    setPreviewUrl(URL.createObjectURL(file));
    setError("");
  }

  async function uploadImage() {
    if (!imageFile) return null;

    const data = new FormData();

    data.append("file", imageFile);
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

    // فقط pathname در دیتابیس ذخیره می‌شود.
    // مثال: coach/abc123.webp
    return result.pathname || null;
  }

  async function submit(event) {
    event.preventDefault();

    if (saving) return;

    setSaving(true);
    setError("");

    try {
      const firstname = form.firstname.trim();
      const lastname = form.lastname.trim();
      const nationalCode = toEnglishDigits(
        form.nationalCode.trim()
      );
      const phone = form.phone.trim();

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

      if (nationalCode.length !== 10) {
        throw new Error(
          "کد ملی باید ۱۰ رقم باشد."
        );
      }

      let gregorianDate = null;

      if (form.birthDay.trim()) {
        const parsedDate = convertJalaliToGregorian(
          form.birthDay
        );

        if (!parsedDate) {
          throw new Error(
            "تاریخ تولد واردشده معتبر نیست. تاریخ را به صورت ۱۴۰۳/۰۸/۱۴ وارد کنید."
          );
        }

        gregorianDate = parsedDate.toISOString();
      }

      let teachingYears = null;

      if (form.teachingYears.trim()) {
        const parsedTeachingYears = Number(
          toEnglishDigits(form.teachingYears.trim())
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

      const finance = coachFinanceToPayload(form);

      const image = await uploadImage();

      const response = await fetch("/api/coaches", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          firstname,
          lastname,
          nationalCode,
          phone,

          education:
            form.education.trim() || null,

          fieldOfStudy:
            form.fieldOfStudy.trim() || null,

          specialization:
            form.specialization.trim() || null,

          teachingYears,

          birthDay: gregorianDate,

          address:
            form.address.trim() || null,

          bio:
            form.bio.trim() || null,

          image: image || null,

          ...finance,
        }),
      });

      const result = await response
        .json()
        .catch(() => ({}));

      if (!response.ok) {
        throw new Error(
          result.error ||
            "خطا در ثبت اطلاعات مربی."
        );
      }

      router.push(`/coaches/${result.id}`);
    } catch (err) {
      setError(
        err?.message ||
          "خطا در ثبت اطلاعات مربی."
      );
      setSaving(false);
    }
  }

  return (
    <div
      dir="rtl"
      className="mx-auto max-w-4xl space-y-6"
    >
      <Button
        href="/coaches"
        variant="ghost"
        icon={<ArrowRight size={17} />}
      >
        بازگشت به مربی‌ها
      </Button>

      <SectionHeader
        eyebrow="NEW COACH"
        title="افزودن مربی جدید"
        description="اطلاعات مربی را بر اساس پرونده باشگاه ثبت کنید."
      />

      {error && (
        <Alert variant="danger">
          {error}
        </Alert>
      )}

      <form
        onSubmit={submit}
        className="space-y-6"
      >
        {/* =====================================================
            اطلاعات اصلی
        ====================================================== */}

        <Card>
          <SectionHeader
            eyebrow="IDENTITY"
            title="اطلاعات اصلی"
            description="اطلاعات هویتی و تماس مربی"
          />

          <div className="grid gap-5 md:grid-cols-2">
            <Field label="نام" required>
              <Input
                value={form.firstname}
                onChange={(e) =>
                  change(
                    "firstname",
                    e.target.value
                  )
                }
                required
              />
            </Field>

            <Field
              label="نام خانوادگی"
              required
            >
              <Input
                value={form.lastname}
                onChange={(e) =>
                  change(
                    "lastname",
                    e.target.value
                  )
                }
                required
              />
            </Field>

            <Field
              label="کد ملی"
              required
              hint="۱۰ رقم کد ملی"
            >
              <Input
                inputMode="numeric"
                maxLength={10}
                value={form.nationalCode}
                onChange={(e) =>
                  change(
                    "nationalCode",
                    toEnglishDigits(
                      e.target.value
                    ).replace(/\D/g, "")
                  )
                }
                required
              />
            </Field>

            <Field
              label="شماره موبایل"
              required
            >
              <Input
                dir="ltr"
                inputMode="tel"
                value={form.phone}
                onChange={(e) =>
                  change(
                    "phone",
                    e.target.value
                  )
                }
                required
              />
            </Field>

            <Field
              label="تاریخ تولد (شمسی)"
              hint="مثال: ۱۴۰۳/۰۸/۱۴"
            >
              <Input
                inputMode="numeric"
                placeholder="۱۴۰۳/۰۸/۱۴"
                value={form.birthDay}
                onChange={(e) =>
                  change(
                    "birthDay",
                    e.target.value
                  )
                }
              />
            </Field>
          </div>
        </Card>

        {/* =====================================================
            اطلاعات حرفه‌ای
        ====================================================== */}

        <Card>
          <SectionHeader
            eyebrow="PROFESSIONAL"
            title="اطلاعات حرفه‌ای"
            description="سوابق و مشخصات مربیگری"
          />

          <div className="grid gap-5 md:grid-cols-2">
            <Field label="تحصیلات">
              <select
                value={form.education}
                onChange={(e) =>
                  change(
                    "education",
                    e.target.value
                  )
                }
                className="w-full rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-text outline-none transition focus:border-primary-500 focus:ring-4 focus:ring-primary-50"
              >
                <option value="">
                  انتخاب مقطع تحصیلی
                </option>

                <option value="STUDENT">
                  دانش‌آموز
                </option>

                <option value="CURRENTLY_STUDYING">
                  دانشجو
                </option>

                <option value="DIPLOMA">
                  دیپلم
                </option>

                <option value="ASSOCIATE">
                  کاردانی
                </option>

                <option value="BACHELOR">
                  کارشناسی
                </option>

                <option value="MASTER">
                  کارشناسی ارشد
                </option>

                <option value="PHD">
                  دکترا
                </option>
              </select>
            </Field>

            <Field label="رشته تحصیلی">
              <Input
                value={form.fieldOfStudy}
                onChange={(e) =>
                  change(
                    "fieldOfStudy",
                    e.target.value
                  )
                }
              />
            </Field>

            <Field label="تخصص">
              <Input
                value={form.specialization}
                onChange={(e) =>
                  change(
                    "specialization",
                    e.target.value
                  )
                }
              />
            </Field>

            <Field
              label="سابقه مربیگری"
              hint="بر حسب سال"
            >
              <Input
                type="number"
                min="0"
                step="1"
                value={form.teachingYears}
                onChange={(e) =>
                  change(
                    "teachingYears",
                    e.target.value
                  )
                }
              />
            </Field>
          </div>
        </Card>

        {/* =====================================================
            اطلاعات تکمیلی
        ====================================================== */}

        <Card>
          <SectionHeader
            eyebrow="PROFILE"
            title="اطلاعات تکمیلی"
            description="آدرس، معرفی و تصویر مربی"
          />

          <div className="space-y-5">
            <Field label="آدرس">
              <Textarea
                rows={3}
                value={form.address}
                onChange={(e) =>
                  change(
                    "address",
                    e.target.value
                  )
                }
              />
            </Field>

            <Field label="معرفی / درباره مربی">
              <Textarea
                rows={5}
                value={form.bio}
                onChange={(e) =>
                  change(
                    "bio",
                    e.target.value
                  )
                }
              />
            </Field>

            <Field
              label="تصویر مربی"
              hint="اختیاری؛ حداکثر ۵ مگابایت"
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <label className="flex h-32 w-32 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-border bg-surface-muted">
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/gif"
                    className="hidden"
                    onChange={selectImage}
                  />

                  {previewUrl ? (
                    <Image
                      src={previewUrl}
                      alt="پیش‌نمایش مربی"
                      width={128}
                      height={128}
                      unoptimized
                      className="h-full w-full object-cover"
                    />
                  ) : (
                    <ImagePlus
                      className="text-text-muted"
                      size={28}
                    />
                  )}
                </label>

                {imageFile && (
                  <span className="text-xs font-bold text-text-muted">
                    {imageFile.name}
                  </span>
                )}
              </div>
            </Field>
          </div>
        </Card>

        <CoachFinanceFields values={form} onChange={change} />

        {/* =====================================================
            دکمه‌ها
        ====================================================== */}

        <div className="flex justify-end gap-3">
          <Button
            href="/coaches"
            variant="secondary"
          >
            انصراف
          </Button>

          <Button
            type="submit"
            loading={saving}
            icon={<Save size={17} />}
          >
            ذخیره مربی
          </Button>
        </div>
      </form>
    </div>
  );
}
