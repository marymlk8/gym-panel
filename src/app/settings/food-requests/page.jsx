"use client";

import { useEffect, useState } from "react";
import { Alert, Button, PageHeader } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";
import BackToSettings from "@/components/settings/BackToSettings";

export default function FoodRequestsPage() {
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState(null);
  const [error, setError] = useState("");

  async function loadPending() {
    try {
      setLoading(true);
      setError("");
      const res = await fetch("/api/nutrition-foods?status=pending", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "دریافت لیست انجام نشد.");
      }
      setPending(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.message || "خطا در دریافت لیست.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPending();
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  async function handleAction(id, action) {
    if (
      !confirm(
        action === "APPROVE"
          ? "آیا این ماده غذایی تأیید و وارد بانک سراسری شود؟"
          : "آیا این مورد رد شود؟"
      )
    )
      return;

    try {
      setActingId(id);
      const res = await fetch(`/api/nutrition-foods/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "خطا در انجام عملیات");
      setPending((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      alert(err.message || "خطای ارتباط با سرور");
    } finally {
      setActingId(null);
    }
  }

  return (
    <div dir="rtl" className="space-y-6">
      <PageHeader
        back={<BackToSettings />}
        title="درخواست‌های غذایی"
        description="مربیان حین ساخت برنامه‌ی غذایی می‌توانند ماده‌ی جدید اضافه کنند که بلافاصله در همان برنامه قابل استفاده است. اینجا تأیید می‌کنید تا در بانک سراسری (برای همه‌ی مربی‌ها) هم قرار بگیرد."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <Table>
        <TableHead>
          <TableRow>
            <TableCell header>نام</TableCell>
            <TableCell header>ثبت‌کننده</TableCell>
            <TableCell header>تاریخ ثبت</TableCell>
            <TableCell header className="text-center">عملیات</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {loading ? (
            <TableRow>
              <TableCell colSpan={4} className="py-8 text-center text-[var(--text-muted)]">در حال بارگذاری...</TableCell>
            </TableRow>
          ) : pending.length === 0 ? (
            <TableRow>
              <TableCell colSpan={4} className="py-8 text-center text-[var(--text-muted)]">هیچ موردی در انتظار تأیید نیست.</TableCell>
            </TableRow>
          ) : (
            pending.map((item) => (
              <TableRow key={item.id}>
                <TableCell className="font-bold text-[var(--foreground)]">{item.name}</TableCell>
                <TableCell>{item.createdBy?.username || "مربی"}</TableCell>
                <TableCell className="text-xs">
                  {item.createdAt ? new Date(item.createdAt).toLocaleDateString("fa-IR") : "—"}
                </TableCell>
                <TableCell>
                  <div className="flex items-center justify-center gap-2">
                    <Button size="sm" disabled={actingId === item.id} onClick={() => handleAction(item.id, "APPROVE")}>
                      تأیید و افزودن
                    </Button>
                    <Button size="sm" variant="secondary" disabled={actingId === item.id} onClick={() => handleAction(item.id, "REJECT")}>
                      رد
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))
          )}
        </TableBody>
      </Table>
    </div>
  );
}
