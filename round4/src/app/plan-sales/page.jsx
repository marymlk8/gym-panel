"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { Alert, Card, SectionHeader } from "@/components/ui";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui";
import PlanSaleForm from "@/components/plans/PlanSaleForm";
import { formatPersianNumber, formatPersianDate } from "@/lib/formatters";

const inputClass =
  "w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/60 px-3 py-2.5 text-sm font-bold text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[var(--primary)]/15 placeholder:text-[var(--text-muted)]/60";

const METHOD_LABEL = {
  CASH: "نقدی",
  POS: "کارتخوان",
  ONLINE: "آنلاین",
};

const fullName = (p) =>
  p ? `${p.firstname} ${p.lastname}`.trim() : "—";

/**
 * فروش مستقل برنامه — بدون کلاس.
 * فرم فروش همان PlanSaleForm است که در تب مالیِ پرونده‌ی شاگرد هم هست؛
 * این صفحه فقط «انتخاب شاگرد» و «تاریخچه‌ی فروش‌ها» را اضافه می‌کند.
 */
export default function PlanSalesPage() {
  const [sales, setSales] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [memberQuery, setMemberQuery] = useState("");
  const [memberResults, setMemberResults] = useState([]);
  const [member, setMember] = useState(null);

  async function loadSales() {
    const res = await fetch("/api/plan-sales", { cache: "no-store" });
    const data = await res.json().catch(() => ({}));

    if (!res.ok) {
      throw new Error(data.error || "خطا در دریافت فروش‌ها.");
    }

    setSales(Array.isArray(data.sales) ? data.sales : []);
  }

  // بارگذاری اولیه‌ی تاریخچه
  useEffect(() => {
    let active = true;

    loadSales()
      .catch((err) => {
        if (active) setError(err?.message || "خطا در دریافت اطلاعات.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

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
          setMemberResults(Array.isArray(d) ? d.slice(0, 8) : []);
        })
        .catch(() => {});
    }, 300);

    return () => {
      active = false;
      clearTimeout(t);
    };
  }, [memberQuery, member]);

  function resetMember() {
    setMember(null);
    setMemberQuery("");
    setMemberResults([]);
  }

  return (
    <div dir="rtl" className="space-y-6">
      <SectionHeader
        eyebrow="PLAN SALES"
        title="فروش برنامه"
        description="فروش مستقل برنامه‌ی تمرینی یا غذایی، بدون نیاز به کلاس. قیمت از خودِ برنامه پر می‌شود و هر فروش به مربی صاحب برنامه وصل می‌شود و در گزارش مالی دیده می‌شود."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <Card>
        <div className="space-y-5">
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
                  onClick={resetMember}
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

          {member ? (
            <PlanSaleForm
              key={member.id}
              memberId={member.id}
              onSuccess={() => loadSales().catch(() => {})}
            />
          ) : (
            <p className="text-sm font-bold text-[var(--text-muted)]">
              برای ثبت فروش، اول شاگرد را انتخاب کنید.
            </p>
          )}
        </div>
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
                <TableCell header>برنامه</TableCell>
                <TableCell header>روش</TableCell>
                <TableCell header>مبلغ</TableCell>
                <TableCell header>سهم مربی</TableCell>
                <TableCell header>سهم باشگاه</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {sales.map((s) => (
                <TableRow key={s.id}>
                  <TableCell>{formatPersianDate(s.paidAt)}</TableCell>

                  <TableCell className="font-extrabold">
                    {fullName(s.member)}
                  </TableCell>

                  <TableCell>{fullName(s.coach)}</TableCell>

                  <TableCell>
                    {s.plans.map((p) => (
                      <span key={p.type} className="block">
                        {p.typeLabel}
                        {p.title ? `: ${p.title}` : ""}
                      </span>
                    ))}
                  </TableCell>

                  <TableCell>
                    {METHOD_LABEL[s.paymentMethod] || "—"}
                  </TableCell>

                  <TableCell className="font-extrabold">
                    {s.amount === 0 ? "رایگان" : formatPersianNumber(s.amount)}
                  </TableCell>

                  <TableCell>{formatPersianNumber(s.coachShare)}</TableCell>

                  <TableCell>{formatPersianNumber(s.clubShare)}</TableCell>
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
