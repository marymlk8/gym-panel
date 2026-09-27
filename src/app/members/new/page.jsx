"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ArrowRight, Save, UserPlus } from "lucide-react";

import {
  Alert,
  Button,
  Card,
  Field,
  Input,
  SectionHeader,
} from "@/components/ui";

export default function NewMemberPage() {
  const router = useRouter();

  const [form, setForm] = useState({
    firstname: "",
    lastname: "",
    phone: "",
    nationalCode: "",
    gender: "MALE",
    birthDate: "",
    height: "",
    address: "",
    emergencyContact: "",
    notes: "",
  });

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  function updateField(key, value) {
    setForm((current) => ({
      ...current,
      [key]: value,
    }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    if (!form.firstname.trim() || !form.lastname.trim()) {
      setError("لطفاً نام و نام خانوادگی را وارد کنید.");
      return;
    }

    const payload = {
      firstname: form.firstname.trim(),
      lastname: form.lastname.trim(),
      phone: form.phone.trim() || null,
      nationalCode: form.nationalCode.trim() || null,
      gender: form.gender || "MALE",
      birthDate: form.birthDate ? new Date(form.birthDate) : null,
      height: form.height ? Number(form.height) : null,
      address: form.address.trim() || null,
      emergencyContact: form.emergencyContact.trim() || null,
      notes: form.notes.trim() || null,
    };

    try {
      setSubmitting(true);

      const response = await fetch("/api/members", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data?.error || "ثبت شاگرد با خطا مواجه شد.");
      }

      router.push("/members");
      router.refresh();
    } catch (err) {
      setError(err.message || "خطا در برقراری ارتباط با سرور.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div dir="rtl" className="mx-auto max-w-4xl space-y-6">
      <SectionHeader
        eyebrow="MEMBERS MANAGEMENT"
        title="افزودن شاگرد جدید"
        description="ثبت مشخصات و اطلاعات پرونده شاگرد جدید در سیستم."
        action={
          <Button
            href="/members"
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
              <UserPlus size={18} />
            </div>

            <div>
              <h2 className="text-sm font-black text-neutral-800">
                مشخصات فردی
              </h2>
              <p className="mt-1 text-xs text-neutral-400">
                اطلاعات هویتی و اولیه شاگرد.
              </p>
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Field label="نام" required>
              <Input
                type="text"
                value={form.firstname}
                onChange={(e) => updateField("firstname", e.target.value)}
                placeholder="مثلاً علی"
                required
              />
            </Field>

            <Field label="نام خانوادگی" required>
              <Input
                type="text"
                value={form.lastname}
                onChange={(e) => updateField("lastname", e.target.value)}
                placeholder="مثلاً محمدی"
                required
              />
            </Field>

            <Field label="شماره تماس">
              <Input
                type="tel"
                value={form.phone}
                onChange={(e) => updateField("phone", e.target.value)}
                placeholder="09123456789"
                dir="ltr"
              />
            </Field>

            <Field label="کد ملی">
              <Input
                type="text"
                value={form.nationalCode}
                onChange={(e) => updateField("nationalCode", e.target.value)}
                placeholder="0012345678"
                dir="ltr"
              />
            </Field>

            <Field label="جنسیت">
              <select
                value={form.gender}
                onChange={(e) => updateField("gender", e.target.value)}
                className="w-full rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-800 outline-none transition focus:border-accent-400 focus:ring-4 focus:ring-accent-50"
              >
                <option value="MALE">آقا</option>
                <option value="FEMALE">خانم</option>
              </select>
            </Field>

            <Field label="قد (سانتی‌متر)">
              <Input
                type="number"
                step="0.5"
                min="0"
                value={form.height}
                onChange={(e) => updateField("height", e.target.value)}
                placeholder="مثلاً 175"
              />
            </Field>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            <Field label="شماره تماس اضطراری">
              <Input
                type="tel"
                value={form.emergencyContact}
                onChange={(e) => updateField("emergencyContact", e.target.value)}
                placeholder="مثلاً شماره همراه همسر یا والدین"
                dir="ltr"
              />
            </Field>

            <Field label="آدرس">
              <Input
                type="text"
                value={form.address}
                onChange={(e) => updateField("address", e.target.value)}
                placeholder="شهر، خیابان..."
              />
            </Field>
          </div>

          <div className="mt-4">
            <Field label="توضیحات و سوابق پزشکی / ورزشی">
              <textarea
                value={form.notes}
                onChange={(e) => updateField("notes", e.target.value)}
                rows={3}
                placeholder="آسیب‌دیدگی قبلی، بیماری خاص، هدف تمرینی..."
                className="w-full resize-y rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-sm text-neutral-800 outline-none transition placeholder:text-neutral-400 focus:border-accent-400 focus:ring-4 focus:ring-accent-50"
              />
            </Field>
          </div>
        </Card>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Button href="/members" type="button" variant="secondary">
            انصراف
          </Button>

          <Button type="submit" loading={submitting} icon={<Save size={17} />}>
            ذخیره شاگرد
          </Button>
        </div>
      </form>
    </div>
  );
}
