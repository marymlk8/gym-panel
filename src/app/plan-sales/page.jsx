"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import { Alert, Button, Card, SectionHeader } from "@/components/ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui";
import {
  formatPersianNumber,
  formatPersianDate,
  toEnglishDigits,
} from "@/lib/formatters";

const inputClass =
  "w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/60 px-3 py-2.5 text-sm font-bold text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[var(--primary)]/15 placeholder:text-[var(--text-muted)]/60";

const TYPES = [
  {
    value: "WORKOUT_PLAN",
    label: "برنامه تمرینی",
    priceKey: "workoutPlanPrice",
  },
  {
    value: "NUTRITION_PLAN",
    label: "برنامه غذایی",
    priceKey: "nutritionPlanPrice",
  },
];

const METHODS = [
  { value: "CASH", label: "نقدی" },
  { value: "POS", label: "کارتخوان" },
  { value: "ONLINE", label: "آنلاین" },
];

const METHOD_LABEL = Object.fromEntries(
  METHODS.map((m) => [m.value, m.label])
);

const fullName = (p) =>
  p ? `${p.firstname} ${p.lastname}`.trim() : "—";

const cleanMoney = (v) =>
  toEnglishDigits(String(v ?? ""))
    .replace(/[,٬\s]/g, "")
    .trim();

export default function PlanSalesPage() {
  const [coaches, setCoaches] = useState([]);
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);

  const [memberQuery, setMemberQuery] = useState("");
  const [memberResults, setMemberResults] = useState([]);
  const [member, setMember] = useState(null);

  const [coachId, setCoachId] = useState("");
  const [type, setType] = useState("WORKOUT_PLAN");
  const [price, setPrice] = useState("");
  const [method, setMethod] = useState("CASH");
  const [note, setNote] = useState("");

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // بارگذاری اولیه مربی‌ها و فروش‌ها
  useEffect(() => {
    let active = true;

    async function loadInitialData() {
      try {
        const [coachesRes, salesRes] = await Promise.all([
          fetch("/api/coaches", { cache: "no-store" }),
          fetch("/api/plan-sales", { cache: "no-store" }),
        ]);

        const coachesData = await coachesRes.json().catch(() => ({}));
        const salesData = await salesRes.json().catch(() => ({}));

        if (!coachesRes.ok) {
          throw new Error(
            coachesData.error || "خطا در دریافت مربی‌ها."
          );
        }

        if (!salesRes.ok) {
          throw new Error(
            salesData.error || "خطا در دریافت فروش‌ها."
          );
        }

        if (!active) return;

        setCoaches(
          Array.isArray(coachesData.coaches)
            ? coachesData.coaches
            : []
        );

        setSales(
          Array.isArray(salesData.sales)
            ? salesData.sales
            : []
        );
      } catch (err) {
        if (active) {
          setError(err?.message || "خطا در دریافت اطلاعات.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadInitialData();

    return () => {
      active = false;
    };
  }, []);

  // بارگذاری مجدد فروش‌ها بعد از ثبت فروش
  async function loadSales() {
    const res = await fetch("/api/plan-sales", {
      cache: "no-store",
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.error || "خطا در دریافت فروش‌ها.");
    }

    setSales(Array.isArray(data.sales) ? data.sales : []);
  }

  // جست‌وجوی شاگرد با کمی تأخیر
  useEffect(() => {
    const q = memberQuery.trim();

    if (member || q.length < 2) {
      return;
    }

    let active = true;

    const t = setTimeout(() => {
      fetch(`/api/members?search=${encodeURIComponent(q)}`, {
        cache: "no-store",
      })
        .then((r) => r.json().catch(() => []))
        .then((d) => {
          if (!active) return;

          setMemberResults(
            Array.isArray(d) ? d.slice(0, 8) : []
          );
        })
        .catch(() => {});
    }, 300);

    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [memberQuery, member]);

  const selectedCoach = useMemo(
    () =>
      coaches.find((c) => String(c.id) === coachId) || null,
    [coaches, coachId]
  );

  const typeInfo = TYPES.find((t) => t.value === type);

  const defaultPrice = selectedCoach
    ? selectedCoach[typeInfo.priceKey]
    : null;

  const effectivePrice =
    cleanMoney(price) !== ""
      ? Number(cleanMoney(price))
      : defaultPrice;

  async function submit(e) {
    e.preventDefault();

    if (saving) return;

    setError("");
    setMessage("");

    if (!member) {
      setError("شاگرد را انتخاب کنید.");
      return;
    }

    if (!coachId) {
      setError("مربی را انتخاب کنید.");
      return;
    }

    setSaving(true);

    try {
      const res = await fetch("/api/plan-sales", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          memberId: member.id,
          coachId: Number(coachId),
          type,
          price: cleanMoney(price),
          paymentMethod: method,
          note,
        }),
      });

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        throw new Error(data.error || "ثبت انجام نشد.");
      }

      setMessage(
        `${data.message} (سهم مربی ${formatPersianNumber(
          data.coachShare
        )} · سهم باشگاه ${formatPersianNumber(
          data.clubShare
        )} تومان)`
      );

      setPrice("");
      setNote("");
      setMember(null);
      setMemberQuery("");
      setMemberResults([]);

      await loadSales();
    } catch (err) {
      setError(err?.message || "خطا در ثبت فروش.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div dir="rtl" className="space-y-6">
      <SectionHeader
        eyebrow="PLAN SALES"
        title="فروش برنامه"
        description="فروش مستقل برنامه‌ی تمرینی یا غذایی، بدون نیاز به کلاس یا دوره‌ی شهریه. هر فروش به مربی صاحب برنامه وصل می‌شود و در گزارش مالی جدا دیده می‌شود."
      />

      {error && <Alert variant="danger">{error}</Alert>}
      {message && <Alert variant="success">{message}</Alert>}

      <Card>
        <form onSubmit={submit} className="space-y-5">
          <div>
            <span className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
              شاگرد
            </span>

            {member ? (
              <div className="flex items-center justify-between rounded-2xl border border-[var(--border-soft)] px-3 py-2.5">
                <span className="text-sm font-extrabold">
                  {fullName(member)}{" "}
                  <span className="text-[11px] font-medium text-[var(--text-muted)]">
                    {member.nationalCode}
                  </span>
                </span>

                <button
                  type="button"
                  onClick={() => setMember(null)}
                  className="text-xs font-bold text-[var(--primary)]"
                >
                  تغییر
                </button>
              </div>
            ) : (
              <div className="relative">
                <Search
                  size={16}
                  className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
                />

                <input
                  className={`${inputClass} pr-9`}
                  value={memberQuery}
                  onChange={(e) => setMemberQuery(e.target.value)}
                  placeholder="نام، کد ملی یا تلفن (حداقل ۲ حرف)"
                />

                {memberResults.length > 0 && (
                  <div className="absolute z-10 mt-1 w-full overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] shadow-lg">
                    {memberResults.map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => {
                          setMember(m);
                          setMemberResults([]);
                        }}
                        className="flex w-full items-center justify-between px-3 py-2 text-right text-sm font-bold hover:bg-[var(--surface-muted)]"
                      >
                        <span>{fullName(m)}</span>

                        <span className="text-[11px] font-medium text-[var(--text-muted)]">
                          {m.nationalCode}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
                مربی صاحب برنامه
              </span>

              <select
                className={inputClass}
                value={coachId}
                onChange={(e) => setCoachId(e.target.value)}
              >
                <option value="">انتخاب کنید</option>

                {coaches.map((c) => (
                  <option key={c.id} value={c.id}>
                    {fullName(c)}
                  </option>
                ))}
              </select>
            </label>

            <div>
              <span className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
                نوع برنامه
              </span>

              <div className="grid grid-cols-2 gap-2">
                {TYPES.map((t) => (
                  <button
                    key={t.value}
                    type="button"
                    onClick={() => setType(t.value)}
                    className={`rounded-2xl border px-3 py-2.5 text-sm font-extrabold transition ${
                      type === t.value
                        ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]"
                        : "border-[var(--border-soft)] text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
                قیمت (تومان)
              </span>

              <input
                dir="ltr"
                inputMode="numeric"
                className={inputClass}
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder={
                  defaultPrice
                    ? `پیش‌فرض مربی: ${formatPersianNumber(
                        defaultPrice
                      )}`
                    : "قیمت را وارد کنید"
                }
              />

              <span className="mt-1 block text-[11px] font-medium text-[var(--text-muted)]">
                خالی = قیمت پیش‌فرض مربی. برای برنامه‌ی رایگان (هدیه)
                عدد ۰ بزنید؛ سهم مربی و باشگاه صفر می‌شود.
              </span>
            </label>

            <label className="block">
              <span className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
                روش پرداخت
              </span>

              <select
                className={inputClass}
                value={method}
                onChange={(e) => setMethod(e.target.value)}
              >
                {METHODS.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
              یادداشت (اختیاری)
            </span>

            <input
              className={inputClass}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </label>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm font-extrabold text-[var(--foreground)]">
              {effectivePrice === 0
                ? "رایگان"
                : effectivePrice
                ? `مبلغ قابل پرداخت: ${formatPersianNumber(
                    effectivePrice
                  )} تومان`
                : ""}
            </p>

            <Button type="submit" disabled={saving || loading}>
              {saving ? "در حال ثبت..." : "ثبت فروش"}
            </Button>
          </div>
        </form>
      </Card>

      <Card>
        <SectionHeader eyebrow="HISTORY" title="آخرین فروش‌ها" />

        <div className="mt-4">
          <Table>
            <TableHead>
              <TableRow>
                <TableCell header>تاریخ</TableCell>
                <TableCell header>شاگرد</TableCell>
                <TableCell header>مربی</TableCell>
                <TableCell header>نوع</TableCell>
                <TableCell header>روش</TableCell>
                <TableCell header>مبلغ</TableCell>
                <TableCell header>سهم مربی</TableCell>
                <TableCell header>سهم باشگاه</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {sales.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>
                    {formatPersianDate(s.paidAt)}
                  </TableCell>

                  <TableCell className="font-extrabold">
                    {fullName(s.member)}
                  </TableCell>

                  <TableCell>{fullName(s.coach)}</TableCell>

                  <TableCell>{s.typeLabel}</TableCell>

                  <TableCell>
                    {METHOD_LABEL[s.paymentMethod] || "—"}
                  </TableCell>

                  <TableCell className="font-extrabold">
                    {s.amount === 0
                      ? "رایگان"
                      : formatPersianNumber(s.amount)}
                  </TableCell>

                  <TableCell>
                    {formatPersianNumber(s.coachShare)}
                  </TableCell>

                  <TableCell>
                    {formatPersianNumber(s.clubShare)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>

          {!loading && sales.length === 0 && (
            <p className="mt-3 text-sm font-bold text-[var(--text-muted)]">
              هنوز فروشی ثبت نشده است.
            </p>
          )}
        </div>
      </Card>
    </div>
  );
}
