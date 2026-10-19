"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowRight, Save } from "lucide-react";
import { Alert, Button, Card, SectionHeader } from "@/components/ui";
import MeasurementFields, { emptyMeasurementForm, formFromMeasurement, measurementPayload } from "@/components/coach/MeasurementFields";

const fmtDate = (v) => (v ? new Intl.DateTimeFormat("fa-IR").format(new Date(v)) : "—");

export default function CoachMeasurementDetailPage() {
  const { id } = useParams();
  const router = useRouter();
  const [measurement, setMeasurement] = useState(null);
  const [form, setForm] = useState(emptyMeasurementForm());
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch(`/api/body-measurements/${id}`, { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "اندازه‌گیری پیدا نشد.");
        setMeasurement(data);
        setForm(formFromMeasurement(data));
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, [id]);

  const setField = (key, value) => {
    setSaved(false);
    setForm((f) => ({ ...f, [key]: value }));
  };

  async function submit(e) {
    e.preventDefault();
    setError("");
    setSaving(true);
    try {
      // PATCH همه‌ی فیلدها را می‌نویسد؛ پس کل فرم را می‌فرستیم.
      const res = await fetch(`/api/body-measurements/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(measurementPayload(form)),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ویرایش انجام نشد.");
      setMeasurement(data);
      setSaved(true);
    } catch (e2) {
      setError(e2.message);
    } finally {
      setSaving(false);
    }
  }

  if (loading) return <div dir="rtl" className="py-16 text-center text-sm font-bold text-text-muted">در حال بارگذاری...</div>;

  const memberBack = measurement?.member?.id ? `/coach/body-measurements?memberId=${measurement.member.id}` : "/coach/body-measurements";

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href={memberBack} className="rounded-xl border border-border p-2"><ArrowRight size={18} /></Link>
        <SectionHeader
          eyebrow="MEASUREMENT"
          title={measurement ? `${measurement.member?.firstname || ""} ${measurement.member?.lastname || ""}` : "اندازه‌گیری"}
          description={measurement ? `ثبت‌شده در ${fmtDate(measurement.createdAt)}` : ""}
        />
      </div>

      {error && <Alert variant="danger">{error}</Alert>}
      {saved && <Alert variant="success">تغییرات ذخیره شد.</Alert>}

      {measurement && (
        <form onSubmit={submit} className="space-y-6">
          <Card><MeasurementFields form={form} onChange={setField} /></Card>
          <div className="flex justify-end gap-3">
            <Button href={memberBack} variant="secondary">بازگشت</Button>
            <Button type="submit" loading={saving}><Save size={17} /> ذخیره تغییرات</Button>
          </div>
        </form>
      )}
    </div>
  );
}
