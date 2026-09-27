"use client";

import Link from "next/link";
import { Plus, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import { Alert, Badge, Button, Card, SectionHeader } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";

export default function CoachesPage() {
  const [coaches, setCoaches] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/coaches", { cache: "no-store" })
      .then(async (response) => {
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || "خطا در دریافت مربی‌ها.");
        if (active) setCoaches(data.coaches || []);
      })
      .catch((err) => active && setError(err.message))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, []);

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <SectionHeader eyebrow="COACHES" title="مربی‌ها" description="مدیریت اطلاعات مربی‌های باشگاه." />
        <Button href="/coaches/new" icon={<Plus size={17} />}>مربی جدید</Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      <Card>
        <SectionHeader eyebrow="LIST" title={`${coaches.length.toLocaleString("fa-IR")} مربی`} />
        {loading ? (
          <div className="py-10 text-center text-sm font-bold text-text-muted">در حال دریافت مربی‌ها...</div>
        ) : coaches.length ? (
          <Table>
            <TableHead>
              <TableRow>
                <TableCell header>نام مربی</TableCell>
                <TableCell header>کد ملی</TableCell>
                <TableCell header>موبایل</TableCell>
                <TableCell header>تخصص</TableCell>
                <TableCell header>تحصیلات</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {coaches.map((coach) => (
                <TableRow key={coach.id}>
                  <TableCell className="font-extrabold">
                    <Link href={`/coaches/${coach.id}`} className="hover:text-primary-700">
                      {coach.firstname} {coach.lastname}
                    </Link>
                  </TableCell>
                  <TableCell dir="ltr" className="text-right">{coach.nationalCode}</TableCell>
                  <TableCell dir="ltr" className="text-right">{coach.phone}</TableCell>
                  <TableCell>{coach.specialization || "—"}</TableCell>
                  <TableCell>{coach.education || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        ) : (
          <div className="py-12 text-center">
            <UserRound className="mx-auto mb-3 text-premium-600" size={28} />
            <p className="text-sm font-extrabold text-text">هنوز مربی‌ای ثبت نشده است.</p>
            <p className="mt-2 text-xs text-text-muted">اولین مربی باشگاه را ثبت کنید.</p>
          </div>
        )}
      </Card>
    </div>
  );
}
