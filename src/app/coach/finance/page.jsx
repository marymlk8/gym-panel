"use client";

import { useCallback, useEffect, useState } from "react";
import { Banknote, Wallet, TrendingUp, Receipt } from "lucide-react";
import {
  Alert,
  Card,
  SectionHeader,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui";
import { formatPersianDate, formatPersianNumber, formatPersianPercent, formatToman } from "@/lib/formatters";
import { buildRangeParams, monthLabel, rangeFor, readJson } from "@/lib/financeUi";
import RangeFilter from "@/components/finance/RangeFilter";

/**
 * «مالی من» — صورت‌حساب خودِ مربی (فقط‌خواندنی).
 * شهریه‌ی کلاس و فروش برنامه جدا از هم نمایش داده می‌شوند (مثل صفحه‌ی پرداخت‌های ادمین).
 */

const STATUS_BADGE = {
  OWED: { variant: "warning", label: "باشگاه به شما بدهکار است" },
  SETTLED: { variant: "success", label: "تسویه‌شده" },
  OVERPAID: { variant: "danger", label: "بیش‌پرداخت" },
};

const fmt = (d) => d.format("jYYYY/jMM/jDD");

function Empty({ children }) {
  return <p className="py-8 text-center text-sm font-bold text-text-muted">{children}</p>;
}

function ShareCell({ row }) {
  if (row.shareUndefined && row.coachShare === 0) {
    return <span className="text-xs font-bold text-amber-600">سهم تعریف نشده</span>;
  }
  return <span className="font-extrabold">{formatToman(row.coachShare)}</span>;
}

function ItemsCell({ row }) {
  if (row.items.length === 0) return <span className="text-text-muted">—</span>;
  return (
    <div className="space-y-1">
      {row.items.map((it, i) => (
        <div key={i} className="text-xs font-semibold">
          {it.label}
          {it.planTitle ? ` «${it.planTitle}»` : ""}
          {it.sharePercent != null && (
            <span className="text-text-muted"> · سهم شما {formatPersianPercent(it.sharePercent)}</span>
          )}
        </div>
      ))}
    </div>
  );
}

function PaymentsTable({ block, withClass, emptyText }) {
  if (!block || block.rows.length === 0) return <Empty>{emptyText}</Empty>;
  return (
    <>
      <Table>
        <TableHead>
          <TableRow>
            <TableCell header>تاریخ</TableCell>
            <TableCell header>شاگرد</TableCell>
            {withClass && <TableCell header>کلاس</TableCell>}
            <TableCell header>مورد</TableCell>
            <TableCell header>مبلغ پرداختی</TableCell>
            <TableCell header>سهم شما</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {block.rows.map((r) => (
            <TableRow key={r.id}>
              <TableCell>{formatPersianDate(r.paidAt)}</TableCell>
              <TableCell className="font-bold">{r.memberName}</TableCell>
              {withClass && <TableCell>{r.classTitle || "—"}</TableCell>}
              <TableCell><ItemsCell row={r} /></TableCell>
              <TableCell>
                {formatToman(r.amount)}
                {r.coachDiscount > 0 && (
                  <div className="text-[11px] font-semibold text-text-muted">
                    تخفیف از سهم شما: {formatToman(r.coachDiscount)}
                  </div>
                )}
              </TableCell>
              <TableCell><ShareCell row={r} /></TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-text-muted">
        <span>
          {formatPersianNumber(block.total.count)} پرداخت · جمع سهم شما: {formatToman(block.total.coachShare)}
        </span>
        {block.truncated && <span>فقط ۲۰۰ مورد آخر نمایش داده شده؛ بازه را کوچک‌تر کنید.</span>}
      </div>
    </>
  );
}

export default function CoachFinancePage() {
  const [quick, setQuick] = useState("thisMonth");
  const [start, setStart] = useState(() => fmt(rangeFor("thisMonth")[0]));
  const [end, setEnd] = useState(() => fmt(rangeFor("thisMonth")[1]));
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    const { params, error: rangeError } = buildRangeParams({ quick, start, end });
    if (rangeError) {
      // تاریخ نیمه‌کاره‌ی بازه‌ی دلخواه را خطا نکن؛ تا کامل نشده درخواست نزن.
      if (quick === "custom") return;
      setError(rangeError);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`/api/coach/finance?${params}`, { cache: "no-store" });
      const json = await readJson(res);
      if (!res.ok) throw new Error(json.error || "خطا در دریافت اطلاعات مالی.");
      setData(json);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, [quick, start, end]);

  useEffect(() => {
    void Promise.resolve().then(load);
  }, [load]);

  function chooseQuick(id) {
    setQuick(id);
    const r = rangeFor(id);
    if (r) {
      setStart(fmt(r[0]));
      setEnd(fmt(r[1]));
    }
  }

  const s = data?.summary;
  const badge = s ? STATUS_BADGE[s.status] : null;

  return (
    <div dir="rtl" className="space-y-6">
      <SectionHeader
        eyebrow="MY FINANCE"
        title="مالی من"
        description="سهم شما از شهریه‌ی کلاس‌ها و فروش برنامه، و تسویه‌هایی که باشگاه با شما انجام داده."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="مانده‌ی طلب شما"
          value={s ? formatToman(s.balance) : "…"}
          icon={<Wallet size={20} />}
          description={badge?.label}
        />
        <StatCard label="کل سهم کسب‌شده" value={s ? formatToman(s.earned) : "…"} icon={<TrendingUp size={20} />} description="از ابتدا تا امروز" />
        <StatCard label="کل دریافتی از باشگاه" value={s ? formatToman(s.paid) : "…"} icon={<Banknote size={20} />} description="از ابتدا تا امروز" />
        <StatCard label="سهم همین بازه" value={s ? formatToman(s.earnedInPeriod) : "…"} icon={<Receipt size={20} />} description={s ? `دریافتی در بازه: ${formatToman(s.paidInPeriod)}` : undefined} />
      </div>

      {s?.status === "OVERPAID" && (
        <Alert variant="warning">
          مجموع تسویه‌های ثبت‌شده از سهم شما بیشتر است. اگر انتظارش را نداشتید با مدیریت باشگاه هماهنگ کنید.
        </Alert>
      )}
      {data?.undefinedShareCount > 0 && (
        <Alert variant="warning">
          برای {formatPersianNumber(data.undefinedShareCount)} پرداخت این بازه، درصد سهم شما در زمان ثبت تعریف نشده بود و سهمی برایشان محاسبه نشده. موضوع را با مدیریت باشگاه در میان بگذارید.
        </Alert>
      )}

      <Card>
        <RangeFilter quick={quick} onQuick={chooseQuick} start={start} end={end} onStart={setStart} onEnd={setEnd} />
        <p className="mt-3 text-[11px] font-semibold text-text-muted">
          مانده و جمع‌های «از ابتدا» به بازه وابسته نیستند؛ جدول‌ها و «سهم همین بازه» فقط بازه‌ی انتخابی را نشان می‌دهند.
        </p>
      </Card>

      <Card>
        <SectionHeader title="شهریه‌ی کلاس‌ها" description="پرداخت‌های شاگردان کلاس‌های شما (اگر برنامه هم همراه شهریه خریده شده، همین‌جا حساب می‌شود)." />
        {loading && !data ? <Empty>در حال بارگذاری...</Empty> : <PaymentsTable block={data?.classPayments} withClass emptyText="در این بازه شهریه‌ای ثبت نشده است." />}
      </Card>

      <Card>
        <SectionHeader title="فروش برنامه" description="خرید مستقل برنامه‌ی تمرینی یا غذایی از شما، بدون کلاس." />
        {loading && !data ? <Empty>در حال بارگذاری...</Empty> : <PaymentsTable block={data?.planSales} withClass={false} emptyText="در این بازه فروش برنامه‌ای ثبت نشده است." />}
      </Card>

      <Card>
        <SectionHeader title="تسویه‌های دریافتی" description="مبالغی که باشگاه تا امروز به شما پرداخت کرده است." />
        {!data || data.payouts.rows.length === 0 ? (
          <Empty>{loading && !data ? "در حال بارگذاری..." : "در این بازه تسویه‌ای ثبت نشده است."}</Empty>
        ) : (
          <>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell header>تاریخ</TableCell>
                  <TableCell header>مبلغ</TableCell>
                  <TableCell header>روش پرداخت</TableCell>
                  <TableCell header>شماره پیگیری</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {data.payouts.rows.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell>{formatPersianDate(p.paidAt)}</TableCell>
                    <TableCell className="font-extrabold">{formatToman(p.amount)}</TableCell>
                    <TableCell>{p.paymentMethodLabel}</TableCell>
                    <TableCell dir="ltr" className="text-right">{p.referenceCode || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-text-muted">
              <span>{formatPersianNumber(data.payouts.total.count)} تسویه · جمع: {formatToman(data.payouts.total.amount)}</span>
              {data.payouts.truncated && <span>فقط ۲۰۰ مورد آخر نمایش داده شده.</span>}
            </div>
          </>
        )}
      </Card>

      {data?.monthly?.length > 0 && (
        <Card>
          <SectionHeader title="روند ماهانه" description="سهم کسب‌شده و دریافتی شما در هر ماه شمسی (در بازه‌ی انتخابی)." />
          <Table>
            <TableHead>
              <TableRow>
                <TableCell header>ماه</TableCell>
                <TableCell header>سهم کسب‌شده</TableCell>
                <TableCell header>دریافتی از باشگاه</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.monthly.map((m) => (
                <TableRow key={m.key}>
                  <TableCell className="font-bold">{monthLabel(m.key)}</TableCell>
                  <TableCell>{formatToman(m.earned)}</TableCell>
                  <TableCell>{formatToman(m.paid)}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
