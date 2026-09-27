"use client";

import { useRouter } from "next/navigation";
import { use, useEffect, useState } from "react";
import moment from "moment-jalaali";
import { toEnglishDigits } from "@/lib/formatters";
import { ArrowRight, Save } from "lucide-react";
import { Alert, Button, Card, Field, Input, SectionHeader, Textarea } from "@/components/ui";

export default function EditCoachPage({ params }) {
  const { id } = use(params);
  const router = useRouter();
  const [form, setForm] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    fetch(`/api/coaches/${id}`, { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "خطا در دریافت اطلاعات مربی.");
        setForm({
          ...data,
          birthDay: data.birthDay ? moment(data.birthDay).format("jYYYY/jMM/jDD") : "",
          education: data.education || "",
        });
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  function change(key, value) { setForm((current) => ({ ...current, [key]: value })); }

  async function submit(event) {
    event.preventDefault();
    setSaving(true);
    setError("");
    try {
      let gregorianDate = null;
      if (form.birthDay?.trim()) {
        const cleanBirthDay = toEnglishDigits(form.birthDay.trim());
        const m = moment(cleanBirthDay, "jYYYY/jMM/jDD", true);
        if (!m.isValid()) throw new Error("تاریخ تولد واردشده معتبر نیست.");
        gregorianDate = m.toDate();
      }

      const response = await fetch(`/api/coaches/${id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          birthDay: gregorianDate,
          education: form.education || null,
          teachingYears: form.teachingYears === "" ? null : Number(form.teachingYears),
        }),
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "خطا در ویرایش مربی.");
      router.push(`/coaches/${id}`);
    } catch (err) {
      setError(err.message);
      setSaving(false);
    }
  }

  if (loading) return <div dir="rtl" className="py-16 text-center text-sm font-bold text-text-muted">در حال دریافت اطلاعات مربی...</div>;
  if (!form) return <div dir="rtl"><Alert variant="danger">{error || "مربی پیدا نشد."}</Alert></div>;

  return (
    <div dir="rtl" className="mx-auto max-w-4xl space-y-6">
      <Button href={`/coaches/${id}`} variant="ghost" icon={<ArrowRight size={17} />}>بازگشت به پرونده مربی</Button>
      <SectionHeader eyebrow="EDIT COACH" title="ویرایش مربی" description="اطلاعات ثبت‌شده مربی را ویرایش کنید." />
      {error && <Alert variant="danger">{error}</Alert>}
      <form onSubmit={submit} className="space-y-6">
        <Card>
          <SectionHeader eyebrow="IDENTITY" title="اطلاعات اصلی" />
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="نام" required><Input value={form.firstname} onChange={(e) => change("firstname", e.target.value)} required /></Field>
            <Field label="نام خانوادگی" required><Input value={form.lastname} onChange={(e) => change("lastname", e.target.value)} required /></Field>
            <Field label="کد ملی" required><Input inputMode="numeric" maxLength={10} value={form.nationalCode} onChange={(e) => change("nationalCode", e.target.value.replace(/\D/g, ""))} required /></Field>
            <Field label="شماره موبایل" required><Input dir="ltr" value={form.phone} onChange={(e) => change("phone", e.target.value)} required /></Field>
            <Field label="تاریخ تولد (شمسی)" hint="مثال: ۱۴۰۳/۰۸/۱۴"><Input inputMode="numeric" placeholder="۱۴۰۳/۰۸/۱۴" value={form.birthDay} onChange={(e) => change("birthDay", e.target.value)} /></Field>
          </div>
        </Card>
        <Card>
          <SectionHeader eyebrow="PROFESSIONAL" title="اطلاعات حرفه‌ای" />
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="تحصیلات">
              <select
                value={form.education || ""}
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
            <Field label="رشته تحصیلی"><Input value={form.fieldOfStudy || ""} onChange={(e) => change("fieldOfStudy", e.target.value)} /></Field>
            <Field label="تخصص"><Input value={form.specialization || ""} onChange={(e) => change("specialization", e.target.value)} /></Field>
            <Field label="سابقه مربیگری"><Input type="number" min="0" step="1" value={form.teachingYears ?? ""} onChange={(e) => change("teachingYears", e.target.value)} /></Field>
          </div>
        </Card>
        <Card>
          <SectionHeader eyebrow="PROFILE" title="اطلاعات تکمیلی" />
          <div className="space-y-5">
            <Field label="آدرس"><Textarea rows={3} value={form.address || ""} onChange={(e) => change("address", e.target.value)} /></Field>
            <Field label="معرفی / درباره مربی"><Textarea rows={5} value={form.bio || ""} onChange={(e) => change("bio", e.target.value)} /></Field>
            <Field label="مسیر تصویر"><Input dir="ltr" value={form.image || ""} onChange={(e) => change("image", e.target.value)} /></Field>
          </div>
        </Card>
        <div className="flex justify-end gap-3"><Button href={`/coaches/${id}`} variant="secondary">انصراف</Button><Button type="submit" loading={saving} icon={<Save size={17} />}>ذخیره تغییرات</Button></div>
      </form>
    </div>
  );
}
