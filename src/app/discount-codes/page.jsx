"use client";

import { useCallback, useEffect, useState } from "react";
import { Plus, Tag, Trash2 } from "lucide-react";
import { Alert, Badge, Button, Card, SectionHeader } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";
import { formatPersianNumber } from "@/lib/formatters";

const EMPTY_FORM = {
  code: "",
  type: "PERCENT",
  value: "",
  bearer: "CLUB",
  coachId: "",
  coachSharePercent: "50",
  maxUses: "",
  expiresAt: "",
};

const BEARER_LABELS = { CLUB: "آموزشگاه", COACH: "مربی", SHARED: "مشترک" };

function bearerText(item) {
  if (item.bearer === "SHARED")
    return `مشترک (مربی ${formatPersianNumber(item.coachSharePercent)}٪ · آموزشگاه ${formatPersianNumber(100 - item.coachSharePercent)}٪)`;
  return BEARER_LABELS[item.bearer] || "آموزشگاه";
}

const inputClass =
  "w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/60 px-3 py-2.5 text-sm font-bold text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[var(--primary)]/15 placeholder:text-[var(--text-muted)]/60";

function coachName(coach) {
  return coach ? `${coach.firstname} ${coach.lastname}`.trim() : "";
}

function randomCode() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  let out = "";
  for (let i = 0; i < 8; i++) out += chars[Math.floor(Math.random() * chars.length)];
  return out;
}

function getStatus(item) {
  if (!item.isActive) return { label: "غیرفعال", variant: "neutral" };
  if (item.expiresAt && new Date() > new Date(item.expiresAt))
    return { label: "منقضی", variant: "warning" };
  if (item.maxUses != null && item.usedCount >= item.maxUses)
    return { label: "تکمیل ظرفیت", variant: "warning" };
  return { label: "فعال", variant: "success" };
}

export default function DiscountCodesPage() {
  const [codes, setCodes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");
  const [form, setForm] = useState(EMPTY_FORM);
  const [coaches, setCoaches] = useState([]);

  useEffect(() => {
    let active = true;
    fetch("/api/coaches", { cache: "no-store" })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "خطا در دریافت فهرست مربی‌ها.");
        return data;
      })
      .then((data) => {
        if (active) setCoaches(Array.isArray(data.coaches) ? data.coaches : []);
      })
      .catch((err) => {
        if (active) setError(err.message || "خطا در دریافت فهرست مربی‌ها.");
      });
    return () => {
      active = false;
    };
  }, []);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/discount-codes", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "خطا در دریافت کدها.");
      setCodes(data.codes || []);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

 useEffect(() => {
  void Promise.resolve().then(() => load());
}, [load]);

  const setField = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  async function handleCreate(e) {
    e.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");

    try {
      const res = await fetch("/api/discount-codes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "خطا در ساخت کد.");
      setMessage(`کد ${data.code.code} ساخته شد.`);
      setForm(EMPTY_FORM);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(item) {
    setError("");
    setMessage("");
    const res = await fetch(`/api/discount-codes/${item.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isActive: !item.isActive }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(data.error || "خطا در تغییر وضعیت.");
    await load();
  }

  async function remove(item) {
    if (!window.confirm(`کد ${item.code} حذف شود؟`)) return;
    setError("");
    setMessage("");
    const res = await fetch(`/api/discount-codes/${item.id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) return setError(data.error || "خطا در حذف.");
    await load();
  }

  return (
    <div dir="rtl" className="space-y-6">
      <SectionHeader
        eyebrow="DISCOUNTS"
        title="کدهای تخفیف"
        description="کد بسازید و هنگام ثبت شهریه شاگرد، در بخش «کد تخفیف» وارد کنید."
      />

      {error && <Alert variant="danger">{error}</Alert>}
      {message && <Alert variant="success">{message}</Alert>}

      <Card>
        <SectionHeader eyebrow="NEW" title="ساخت کد جدید" />
        <form onSubmit={handleCreate} className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-6">
          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">کد</label>
            <div className="flex gap-2">
              <input
                dir="ltr"
                required
                value={form.code}
                onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
                placeholder="OFF20"
                className={inputClass}
              />
              <button
                type="button"
                onClick={() => setForm((f) => ({ ...f, code: randomCode() }))}
                className="shrink-0 rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] px-3 text-xs font-bold text-[var(--foreground)] hover:bg-[var(--surface-muted)] transition-colors"
              >
                تصادفی
              </button>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">نوع تخفیف</label>
            <select value={form.type} onChange={setField("type")} className={inputClass}>
              <option value="PERCENT" className="bg-[var(--surface)] text-[var(--foreground)]">درصدی</option>
              <option value="FIXED" className="bg-[var(--surface)] text-[var(--foreground)]">مبلغ ثابت (تومان)</option>
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
              {form.type === "PERCENT" ? "درصد (۱ تا ۱۰۰)" : "مبلغ (تومان)"}
            </label>
            <input
              dir="ltr"
              required
              type="number"
              min="1"
              max={form.type === "PERCENT" ? 100 : undefined}
              value={form.value}
              onChange={setField("value")}
              className={inputClass}
            />
          </div>

          <div className={form.bearer === "SHARED" ? "md:col-span-1" : "md:col-span-2"}>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
              تخفیف بر عهده‌ی
            </label>
            <select value={form.bearer} onChange={setField("bearer")} className={inputClass}>
              <option value="CLUB" className="bg-[var(--surface)] text-[var(--foreground)]">آموزشگاه</option>
              <option value="COACH" className="bg-[var(--surface)] text-[var(--foreground)]">مربی</option>
              <option value="SHARED" className="bg-[var(--surface)] text-[var(--foreground)]">تقسیم بین مربی و آموزشگاه</option>
            </select>
          </div>

          {form.bearer === "SHARED" && (
            <div>
              <label className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
                سهم مربی از تخفیف (٪)
              </label>
              <input
                dir="ltr"
                required
                type="number"
                min="1"
                max="99"
                value={form.coachSharePercent}
                onChange={setField("coachSharePercent")}
                className={inputClass}
              />
              <p className="mt-1 text-[11px] font-medium text-[var(--text-muted)]">
                آموزشگاه: {formatPersianNumber(100 - (Number(form.coachSharePercent) || 0))}٪
              </p>
            </div>
          )}

          <div className="md:col-span-2">
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
              مربی صاحب کد {form.bearer === "CLUB" ? "(اختیاری)" : ""}
            </label>
            <select
              value={form.coachId}
              onChange={setField("coachId")}
              required={form.bearer !== "CLUB"}
              className={inputClass}
            >
              <option value="" className="bg-[var(--surface)] text-[var(--foreground)]">
                {form.bearer === "CLUB" ? "عمومی (برای همه‌ی مربی‌ها)" : "انتخاب مربی..."}
              </option>
              {coaches.map((coach) => (
                <option
                  key={coach.id}
                  value={coach.id}
                  className="bg-[var(--surface)] text-[var(--foreground)]"
                >
                  {coachName(coach)}
                </option>
              ))}
            </select>
            <p className="mt-1 text-[11px] font-medium text-[var(--text-muted)]">
              اگر مربی انتخاب شود، کد فقط برای کلاس‌های همان مربی کار می‌کند.
            </p>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
              سقف استفاده (اختیاری)
            </label>
            <input
              dir="ltr"
              type="number"
              min="1"
              value={form.maxUses}
              onChange={setField("maxUses")}
              placeholder="نامحدود"
              className={inputClass}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
              تاریخ انقضا (اختیاری)
            </label>
            <input
              dir="ltr"
              type="date"
              value={form.expiresAt}
              onChange={setField("expiresAt")}
              className={inputClass}
            />
          </div>

          <div className="md:col-span-6">
            <Button type="submit" loading={saving} icon={<Plus size={17} />}>
              ساخت کد تخفیف
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <SectionHeader eyebrow="LIST" title={`${formatPersianNumber(codes.length)} کد تخفیف`} />

        {loading ? (
          <div className="py-10 text-center text-sm font-bold text-[var(--text-muted)]">
            در حال دریافت کدها...
          </div>
        ) : codes.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-sm font-bold text-[var(--text-muted)]">
            <Tag size={28} className="text-[var(--text-muted)]/50" />
            هنوز کدی ساخته نشده است.
          </div>
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableCell header>کد</TableCell>
                <TableCell header>تخفیف</TableCell>
                <TableCell header>مربی</TableCell>
                <TableCell header>بر عهده</TableCell>
                <TableCell header>استفاده</TableCell>
                <TableCell header>انقضا</TableCell>
                <TableCell header>وضعیت</TableCell>
                <TableCell header>عملیات</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {codes.map((item) => {
                const status = getStatus(item);
                return (
                  <TableRow key={item.id}>
                    <TableCell>
                      <span dir="ltr" className="font-extrabold tracking-wide text-[var(--foreground)]">
                        {item.code}
                      </span>
                    </TableCell>
                    <TableCell>
                      {item.type === "PERCENT"
                        ? `${formatPersianNumber(item.value)}٪`
                        : `${formatPersianNumber(item.value)} تومان`}
                    </TableCell>
                    <TableCell>
                      {item.coach ? (
                        <Badge variant="premium">{coachName(item.coach)}</Badge>
                      ) : (
                        <span className="text-xs font-bold text-[var(--text-muted)]">
                          عمومی (همه)
                        </span>
                      )}
                    </TableCell>
                    <TableCell>
                      <Badge variant={item.bearer === "COACH" ? "premium" : item.bearer === "SHARED" ? "info" : "neutral"}>
                        {bearerText(item)}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      {formatPersianNumber(item.usedCount)}
                      {item.maxUses != null ? ` از ${formatPersianNumber(item.maxUses)}` : " (نامحدود)"}
                    </TableCell>
                    <TableCell>
                      {item.expiresAt
                        ? new Date(item.expiresAt).toLocaleDateString("fa-IR")
                        : "—"}
                    </TableCell>
                    <TableCell>
                      <Badge variant={status.variant}>{status.label}</Badge>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => toggleActive(item)}
                          className="rounded-xl border border-[var(--border-soft)] px-3 py-1.5 text-xs font-bold text-[var(--foreground)] hover:bg-[var(--surface-muted)] transition-colors"
                        >
                          {item.isActive ? "غیرفعال‌سازی" : "فعال‌سازی"}
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(item)}
                          aria-label="حذف کد"
                          className="rounded-xl border border-rose-500/20 p-1.5 text-rose-500 hover:bg-rose-500/10 transition-colors"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>
    </div>
  );
}
