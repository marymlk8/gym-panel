"use client";

import { useRouter } from "next/navigation";
import Image from "next/image";
import { useState } from "react";
import moment from "moment-jalaali";
import { toEnglishDigits } from "@/lib/formatters";
import { ArrowRight, ImagePlus, Save } from "lucide-react";
import { Alert, Button, Card, Field, Input, SectionHeader, Textarea } from "@/components/ui";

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
};

export default function NewCoachPage() {
  const router = useRouter();
  const [form, setForm] = useState(initialForm);
  const [imageFile, setImageFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  function change(key, value) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  function selectImage(event) {
    const file = event.target.files?.[0] || null;
    setImageFile(file);
    setPreviewUrl(file ? URL.createObjectURL(file) : "");
  }

  async function uploadImage() {
    if (!imageFile) return null;
    const data = new FormData();
    data.append("file", imageFile);
    data.append("type", "coach");
    const response = await fetch("/api/upload", { method: "POST", body: data });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "خطا در آپلود تصویر مربی.");
    return result.url || (result.pathname ? `/api/images/${result.pathname}` : null);
  }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");

    try {
      const image = await uploadImage();

      let gregorianDate = null;
      if (form.birthDay.trim()) {
        const cleanBirthDay = toEnglishDigits(form.birthDay.trim());
        const datePattern = /^\d{4}\/\d{1,2}\/\d{1,2}$/;

        if (!datePattern.test(cleanBirthDay)) {
          throw new Error("لطفاً تاریخ تولد را به صورت ۱۴۰۳/۰۸/۱۴ وارد کنید.");
        }

        const [jy, jm, jd] = cleanBirthDay.split("/");
        const padded = `${jy}/${jm.padStart(2, "0")}/${jd.padStart(2, "0")}`;
        const m = moment(padded, "jYYYY/jMM/jDD", true);

        if (!m.isValid()) {
          throw new Error("تاریخ تولد واردشده معتبر نیست.");
        }

        gregorianDate = m.format("YYYY-MM-DD");
      }

      const response = await fetch("/api/coaches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          education: form.education || null,
          birthDay: gregorianDate,
          teachingYears: form.teachingYears === "" ? null : Number(form.teachingYears),
          image: image || form.image || null,
        }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error || "خطا در ثبت اطلاعات مربی.");
      router.push(`/coaches/${result.id}`);
    } catch (err) {
      setError(err.message || "خطا در ثبت اطلاعات مربی.");
      setSaving(false);
    }
  }

  return (
    <div dir="rtl" className="mx-auto max-w-4xl space-y-6">
      <Button href="/coaches" variant="ghost" icon={<ArrowRight size={17} />}>
        بازگشت به مربی‌ها
      </Button>

      <SectionHeader
        eyebrow="NEW COACH"
        title="افزودن مربی جدید"
        description="اطلاعات مربی را بر اساس پرونده باشگاه ثبت کنید."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <form onSubmit={submit} className="space-y-6">
        <Card>
          <SectionHeader eyebrow="IDENTITY" title="اطلاعات اصلی" description="اطلاعات هویتی و تماس مربی" />
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="نام" required>
              <Input value={form.firstname} onChange={(e) => change("firstname", e.target.value)} required />
            </Field>
            <Field label="نام خانوادگی" required>
              <Input value={form.lastname} onChange={(e) => change("lastname", e.target.value)} required />
            </Field>
            <Field label="کد ملی" required hint="۱۰ رقم کد ملی">
              <Input inputMode="numeric" maxLength={10} value={form.nationalCode} onChange={(e) => change("nationalCode", e.target.value.replace(/\D/g, ""))} required />
            </Field>
            <Field label="شماره موبایل" required>
              <Input dir="ltr" inputMode="tel" value={form.phone} onChange={(e) => change("phone", e.target.value)} required />
            </Field>
            <Field label="تاریخ تولد (شمسی)" hint="مثال: ۱۴۰۳/۰۸/۱۴">
              <Input
                inputMode="numeric"
                placeholder="۱۴۰۳/۰۸/۱۴"
                value={form.birthDay}
                onChange={(e) => change("birthDay", e.target.value)}
              />
            </Field>
          </div>
        </Card>

        <Card>
          <SectionHeader eyebrow="PROFESSIONAL" title="اطلاعات حرفه‌ای" description="سوابق و مشخصات مربیگری" />
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="تحصیلات">
              <select
                value={form.education}
                onChange={(e) => change("education", e.target.value)}
                className="w-full rounded-2xl border border-border bg-surface px-4 py-3 text-sm text-text outline-none transition focus:border-primary-500 focus:ring-4 focus:ring-primary-50"
              >
                <option value="">انتخاب مقطع تحصیلی</option>
                <option value="STUDENT">دانش‌آموز</option>
                <option value="CURRENTLY_STUDYING">دانشجو</option>
                <option value="DIPLOMA">دیپلم</option>
                <option value="ASSOCIATE">کاردانی</option>
                <option value="BACHELOR">کارشناسی</option>
                <option value="MASTER">کارشناسی ارشد</option>
                <option value="PHD">دکترا</option>
              </select>
            </Field>
            <Field label="رشته تحصیلی">
              <Input value={form.fieldOfStudy} onChange={(e) => change("fieldOfStudy", e.target.value)} />
            </Field>
            <Field label="تخصص">
              <Input value={form.specialization} onChange={(e) => change("specialization", e.target.value)} />
            </Field>
            <Field label="سابقه مربیگری" hint="بر حسب سال">
              <Input type="number" min="0" step="1" value={form.teachingYears} onChange={(e) => change("teachingYears", e.target.value)} />
            </Field>
          </div>
        </Card>

        <Card>
          <SectionHeader eyebrow="PROFILE" title="اطلاعات تکمیلی" description="آدرس، معرفی و تصویر مربی" />
          <div className="space-y-5">
            <Field label="آدرس">
              <Textarea rows={3} value={form.address} onChange={(e) => change("address", e.target.value)} />
            </Field>
            <Field label="معرفی / درباره مربی">
              <Textarea rows={5} value={form.bio} onChange={(e) => change("bio", e.target.value)} />
            </Field>
            <Field label="تصویر مربی" hint="اختیاری؛ حداکثر ۵ مگابایت">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <label className="flex h-32 w-32 cursor-pointer items-center justify-center overflow-hidden rounded-2xl border-2 border-dashed border-border bg-surface-muted">
                  <input type="file" accept="image/jpeg,image/png,image/webp,image/gif" className="hidden" onChange={selectImage} />
                  {previewUrl ? <Image src={previewUrl} alt="پیش‌نمایش مربی" width={128} height={128} unoptimized className="h-full w-full object-cover" /> : <ImagePlus className="text-text-muted" size={28} />}
                </label>
                {imageFile && <span className="text-xs font-bold text-text-muted">{imageFile.name}</span>}
              </div>
            </Field>
          </div>
        </Card>

        <div className="flex justify-end gap-3">
          <Button href="/coaches" variant="secondary">انصراف</Button>
          <Button type="submit" loading={saving} icon={<Save size={17} />}>ذخیره مربی</Button>
        </div>
      </form>
    </div>
  );
}
