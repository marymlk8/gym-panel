"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Dumbbell, Users } from "lucide-react";
import { Alert, Badge, Card, SectionHeader } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";

const TYPE_LABELS = { GROUP: "گروهی", PRIVATE: "خصوصی", SEMI_PRIVATE: "نیمه‌خصوصی" };

export default function CoachClassesPage() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/coach", { cache: "no-store" });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "خطا در دریافت کلاس‌ها");
        setClasses(data.classes || []);
      } catch (e) {
        setError(e.message);
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  return (
    <div dir="rtl" className="space-y-6">
      <SectionHeader eyebrow="MY CLASSES" title="کلاس‌های من" description="کلاس‌هایی که به شما اختصاص داده شده است." />
      {error && <Alert variant="danger">{error}</Alert>}
      <Card>
        {loading ? (
          <div className="py-10 text-center text-sm font-bold text-text-muted">در حال بارگذاری...</div>
        ) : classes.length === 0 ? (
          <div className="py-10 text-center text-sm font-bold text-text-muted">
            <Dumbbell className="mx-auto mb-3" size={24} />
            کلاسی برای شما ثبت نشده است.
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableCell header>کلاس</TableCell>
                <TableCell header>نوع</TableCell>
                <TableCell header>شاگردها</TableCell>
                <TableCell header>وضعیت</TableCell>
                <TableCell header></TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {classes.map((c) => (
                <TableRow key={c.id}>
                  <TableCell className="font-extrabold">{c.title}</TableCell>
                  <TableCell>{TYPE_LABELS[c.type] || c.type}</TableCell>
                  <TableCell>{(c._count?.enrollments ?? 0).toLocaleString("fa-IR")}</TableCell>
                  <TableCell>
                    <Badge variant={c.isActive ? "success" : "neutral"}>{c.isActive ? "فعال" : "غیرفعال"}</Badge>
                  </TableCell>
                  <TableCell>
                    <Link href={`/coach/members?classId=${c.id}`} className="inline-flex items-center gap-1 text-xs font-bold text-primary-800">
                      <Users size={14} /> شاگردها
                    </Link>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
