"use client";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Plus, Ruler } from "lucide-react";
import { Alert, Button, Card, SectionHeader, Select } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";

const fmtDate = (v) => (v ? new Intl.DateTimeFormat("fa-IR").format(new Date(v)) : "—");
const num = (v) => (v === null || v === undefined ? "—" : Number(v).toLocaleString("fa-IR"));

function Inner() {
  const params = useSearchParams();
  const [members, setMembers] = useState([]);
  const [memberId, setMemberId] = useState(params.get("memberId") || "");
  const [measurements, setMeasurements] = useState([]);
  const [loading, setLoading] = useState(false);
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
  if (!memberId) {
    Promise.resolve().then(() => setMeasurements([]));
    return;
  }

  (async () => {
    setLoading(true);
    setError("");

    try {
      const res = await fetch(
        `/api/body-measurements?memberId=${memberId}`,
        { cache: "no-store" }
      );
      const data = await res.json();

      if (!res.ok) {
        throw new Error(data.error || "خطا در دریافت اندازه‌گیری‌ها");
      }

      setMeasurements(data.measurements || []);
    } catch (e) {
      setError(e.message);
      setMeasurements([]);
    } finally {
      setLoading(false);
    }
  })();
}, [memberId]);

  return (
    <div dir="rtl" className="space-y-6">
      <SectionHeader eyebrow="BODY MEASUREMENTS" title="اندازه‌گیری بدن" description="ثبت و مرور اندازه‌گیری‌های شاگردهای کلاس‌های شما." />

      <Card>
        <div className="flex flex-col gap-4 md:flex-row md:items-end">
          <div className="flex-1">
            <label className="mb-2 block text-xs font-bold text-text">شاگرد</label>
            <Select value={memberId} onChange={(e) => setMemberId(e.target.value)}>
              <option value="">انتخاب شاگرد</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>{m.firstname} {m.lastname}</option>
              ))}
            </Select>
          </div>
          <Button href={`/coach/body-measurements/new${memberId ? `?memberId=${memberId}` : ""}`}>
            <Plus size={17} /> ثبت اندازه‌گیری جدید
          </Button>
        </div>
      </Card>

      {error && <Alert variant="danger">{error}</Alert>}

      {memberId && (
        <Card>
          <SectionHeader eyebrow="HISTORY" title={`${measurements.length.toLocaleString("fa-IR")} اندازه‌گیری`} />
          {loading ? (
            <div className="py-10 text-center text-sm font-bold text-text-muted">در حال بارگذاری...</div>
          ) : measurements.length === 0 ? (
            <div className="py-10 text-center text-sm font-bold text-text-muted">
              <Ruler className="mx-auto mb-3" size={24} />
              هنوز اندازه‌گیری‌ای ثبت نشده است.
            </div>
          ) : (
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell header>تاریخ</TableCell>
                  <TableCell header>وزن</TableCell>
                  <TableCell header>چربی %</TableCell>
                  <TableCell header>BMI</TableCell>
                  <TableCell header>کمر</TableCell>
                  <TableCell header></TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {measurements.map((m) => (
                  <TableRow key={m.id}>
                    <TableCell>{fmtDate(m.createdAt)}</TableCell>
                    <TableCell>{num(m.weight)}</TableCell>
                    <TableCell>{num(m.bodyFat)}</TableCell>
                    <TableCell>{num(m.bmi)}</TableCell>
                    <TableCell>{num(m.waist)}</TableCell>
                    <TableCell>
                      <Link href={`/coach/body-measurements/${m.id}`} className="text-xs font-bold text-primary-800">مشاهده / ویرایش</Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      )}
    </div>
  );
}

export default function CoachBodyMeasurementsPage() {
  return (
    <Suspense fallback={null}>
      <Inner />
    </Suspense>
  );
}
