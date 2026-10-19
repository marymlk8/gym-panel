"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight, Save } from "lucide-react";
import { Alert, Button, Card, Field, SectionHeader, Select } from "@/components/ui";
import MeasurementFields, { emptyMeasurementForm, measurementPayload } from "@/components/coach/MeasurementFields";

const fmtDate = (v) => (v ? new Intl.DateTimeFormat("fa-IR").format(new Date(v)) : "—");

function Inner() {
  const router = useRouter();
  const search = useSearchParams();
  const [members, setMembers] = useState([]);
  const [periods, setPeriods] = useState([]);
  const [memberId, setMemberId] = useState(search.get("memberId") || "");
  const [periodId, setPeriodId] = useState("");
  const [form, setForm] = useState(emptyMeasurementForm());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/coach/members", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "خطا در دریافت شاگردها");
        setMembers(data.members || []);
      } catch (e) {
        setError(e.message);
      }
    })();
  }, []);

  useEffect(() => {
  if (!memberId) return;

  (async () => {
    try {
      setPeriodId("");
      setPeriods([]);

      const res = await fetch(`/api/coach/members/${memberId}/periods`, {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در دریافت دوره‌ها");

      const list = data.periods || [];
      setPeriods(list);

      const active = list.find((p) => p.isActive) || list[0];
      if (active) setPeriodId(String(active.id));
    } catch (e) {
      setError(e.message);
    }
  })();
}, [memberId]);
  const setField = (key, value) => setForm((f) => ({ ...f, [key]: value }));

  async function submit(e) {
    e.preventDefault();
    setError("");
    if (!memberId || !periodId) return setError("شاگرد و دوره را انتخاب کنید.");
    setSaving(true);
    try {
      const res = await fetch("/api/body-measurements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: Number(memberId), tuitionPeriodId: Number(periodId), ...measurementPayload(form) }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "ثبت اندازه‌گیری انجام نشد.");
      router.push(`/coach/body-measurements?memberId=${memberId}`);
    } catch (e2) {
      setError(e2.message);
      setSaving(false);
    }
  }

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/coach/body-measurements" className="rounded-xl border border-border p-2"><ArrowRight size={18} /></Link>
        <SectionHeader eyebrow="NEW" title="ثبت اندازه‌گیری جدید" description="برای هر دوره شهریه فقط یک اندازه‌گیری نگه‌داری می‌شود؛ ثبت دوباره، مقدار قبلی همان دوره را به‌روزرسانی می‌کند." />
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      <form onSubmit={submit} className="space-y-6">
        <Card>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="شاگرد" required>
              <Select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
                <option value="">انتخاب شاگرد</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>{m.firstname} {m.lastname}</option>
                ))}
              </Select>
            </Field>
            <Field label="دوره شهریه" required>
              <Select value={periodId} onChange={(e) => setPeriodId(e.target.value)} disabled={!memberId}>
                <option value="">انتخاب دوره</option>
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>{p.class?.title} — تا {fmtDate(p.endDate)}</option>
                ))}
              </Select>
            </Field>
          </div>
        </Card>

        <Card>
          <MeasurementFields form={form} onChange={setField} />
        </Card>

        <div className="flex justify-end gap-3">
          <Button href="/coach/body-measurements" variant="secondary">انصراف</Button>
          <Button type="submit" loading={saving}><Save size={17} /> ذخیره</Button>
        </div>
      </form>
    </div>
  );
}

export default function NewCoachMeasurementPage() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
