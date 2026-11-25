"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Banknote, Landmark, PieChart, Printer, Receipt, TrendingUp, Users, Wallet } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  PageHeader,
  SectionHeader,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui";
import { formatPersianNumber, formatPersianPercent, formatToman } from "@/lib/formatters";
import { buildRangeParams, monthLabel, rangeFor, readJson } from "@/lib/financeUi";
import RangeFilter from "@/components/finance/RangeFilter";

const money = (v) => formatPersianNumber(v || 0);

const BALANCE_BADGE = {
  OWED: { variant: "warning", label: "طلب مربی" },
  SETTLED: { variant: "success", label: "تسویه" },
  OVERPAID: { variant: "danger", label: "بیش‌پرداخت" },
};

export default function FinanceReportPage() {
  const [quick, setQuick] = useState("thisMonth");
  const [start, setStart] = useState(() => rangeFor("thisMonth")[0].format("jYYYY/jMM/jDD"));
  const [end, setEnd] = useState(() => rangeFor("thisMonth")[1].format("jYYYY/jMM/jDD"));
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const { params, error: rangeError } = buildRangeParams({ quick, start, end });
      if (rangeError) throw new Error(rangeError);
      const res = await fetch(`/api/reports/finance?${params}`, { cache: "no-store" });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error || "خطا در دریافت گزارش مالی.");
      setReport(data);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [quick, start, end]);

  // انتخاب سریع خودکار دریافت می‌شود؛ «بازه دلخواه» فقط با دکمه‌ی «نمایش گزارش»
  useEffect(() => {
    if (quick === "custom") return;
    void Promise.resolve().then(() => load());
  }, [load, quick]);

  function chooseQuick(id) {
    setQuick(id);
    const r = rangeFor(id);
    if (r) {
      setStart(r[0].format("jYYYY/jMM/jDD"));
      setEnd(r[1].format("jYYYY/jMM/jDD"));
    }
  }

  const s = report?.summary;
  const trend = report?.monthlyTrend || [];
  const maxTrend = Math.max(...trend.map((m) => Math.abs(m.operatingProfit)), 1);
  const categories = report?.expensesByCategory || [];
  const maxCat = Math.max(...categories.map((c) => c.amount), 1);
  const byCoach = report?.byCoach || [];

  return (
    <div dir="rtl" className="space-y-6">
      <PageHeader
        title="گزارش مالی کلی"
        description="درآمد، سهم مربیان، تسویه‌ها و هزینه‌ها در یک نگاه؛ و اینکه در پایان، چقدر برای باشگاه می‌ماند."
        actions={
          <div className="no-print flex gap-2">
            <Button variant="secondary" href="/reports/payments" icon={<Wallet size={16} />}>
              گزارش پرداخت‌ها
            </Button>
            <Button variant="secondary" icon={<Printer size={16} />} onClick={() => window.print()}>
              چاپ / PDF
            </Button>
          </div>
        }
      />

      <Card className="no-print">
        <SectionHeader title="بازه‌ی گزارش" />
        <div className="space-y-4">
          <RangeFilter
            hideAll
            quick={quick}
            onQuick={chooseQuick}
            start={start}
            end={end}
            onStart={setStart}
            onEnd={setEnd}
          />
          <Button onClick={load} loading={loading}>
            نمایش گزارش
          </Button>
        </div>
      </Card>

      {error && <Alert variant="danger">{error}</Alert>}

      {!s && loading && (
        <p className="py-12 text-center text-sm font-bold text-[var(--text-muted)]">در حال دریافت گزارش...</p>
      )}

      {s && (
        <>
          {/* سود */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <StatCard
              icon={<TrendingUp size={20} />}
              label="سود عملیاتی باشگاه"
              value={`${money(s.profit.operating)} تومان`}
              description="سهم باشگاه از درآمد منهای هزینه‌ها"
            />
            <StatCard
              icon={<Banknote size={20} />}
              label="تغییر نقدینگی در این بازه"
              value={`${money(s.profit.cashNet)} تومان`}
              description="دریافتی منهای تسویه‌ها و هزینه‌ها (تسویه ممکن است بابت ماه‌های قبل باشد)"
            />
          </div>

          {s.profit.operating < 0 && (
            <Alert variant="warning">
              در این بازه هزینه‌ها از سهم باشگاه بیشتر بوده است؛ سود عملیاتی منفی (زیان) است.
            </Alert>
          )}
          {s.income.legacyPaymentCount > 0 && (
            <Alert variant="warning">
              {money(s.income.legacyPaymentCount)} پرداخت قدیمی (بدون ریز اقلام) در این بازه هست؛ سهم مربی برای آن‌ها صفر
              حساب شده و کل مبلغ به سهم باشگاه رفته است.
            </Alert>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <StatCard icon={<Wallet size={20} />} label="درآمد خالص" value={money(s.income.net)} description={`${money(s.income.paymentCount)} پرداخت${s.income.installmentPaymentCount > 0 ? ` (${money(s.income.installmentPaymentCount)} قسط)` : ""} · تخفیف: ${money(s.income.discount)} تومان`} />
            <StatCard icon={<Users size={20} />} label="سهم مربیان" value={money(s.shares.coach)} description="از ریز اقلام پرداخت‌ها" />
            <StatCard icon={<Landmark size={20} />} label="سهم باشگاه" value={money(s.shares.club)} description="درآمد خالص منهای سهم مربیان" />
            <StatCard icon={<Banknote size={20} />} label="تسویه‌های پرداخت‌شده به مربیان" value={money(s.outflow.coachPayouts)} description={`${money(s.outflow.payoutCount)} پرداخت`} />
            <StatCard icon={<Receipt size={20} />} label="هزینه‌های باشگاه" value={money(s.outflow.expenses)} description={`${money(s.outflow.expenseCount)} هزینه`} />
            <StatCard icon={<Wallet size={20} />} label="موجودی نقد (صندوق)" value={money(s.cashbox.net)} description="نقدیِ دریافتی منهای نقدیِ پرداختی" />
            {s.receivables && s.receivables.count > 0 && (
              <StatCard
                icon={<Receipt size={20} />}
                label="مطالبات اقساط (قسط دومِ پرداخت‌نشده)"
                value={money(s.receivables.amount)}
                description={`${money(s.receivables.count)} قسط · معوق: ${money(s.receivables.overdueAmount)} تومان (${money(s.receivables.overdueCount)} مورد) · جزو درآمد نیست`}
              />
            )}
            {s.receivables?.grace && s.receivables.grace.count > 0 && (
              <StatCard
                icon={<Receipt size={20} />}
                label="مطالبات مهلت پرداخت (برآوردی)"
                value={money(s.receivables.grace.estimatedAmount)}
                description={`${money(s.receivables.grace.count)} نفر شهریه‌ی جدید را نپرداخته‌اند · مهلت تمام‌شده: ${money(s.receivables.grace.expiredCount)} نفر (برآورد ${money(s.receivables.grace.expiredEstimatedAmount)} تومان) · ${money(s.receivables.grace.sessionsUsedUnpaid)} جلسه بدون پرداخت استفاده شده · برآورد از قیمت کلاس است و جزو درآمد نیست`}
              />
            )}
            {s.receivables && (s.receivables.totalCount || 0) > 0 && (
              <StatCard
                icon={<Wallet size={20} />}
                label="جمع کل مطالبات (اقساط + مهلت‌ها)"
                value={money(s.receivables.totalAmount)}
                description="قسط‌ها دقیق‌اند و مهلت‌ها برآوردی؛ با دریافت پول وارد درآمد و سهم مربی می‌شوند"
              />
            )}
          </div>

          {s.receivables && (s.receivables.totalCount || 0) > 0 && (
            <p className="text-xs font-bold">
              <Link href="/payments/debtors" className="text-primary-700 underline underline-offset-2">
                مشاهده‌ی لیست بدهکاران و مهلت‌های پرداخت (برای پیگیری)
              </Link>
            </p>
          )}

          {/* صورت سود و زیان */}
          <Card>
            <SectionHeader icon={PieChart} title="صورت سود و زیان این بازه" />
            <div className="divide-y divide-[var(--border-soft)] text-sm">
              {[
                ["درآمد خالص (بعد از تخفیف)", s.income.net, "plus"],
                ["− سهم مربیان", -s.shares.coach, "minus"],
                ["= سهم باشگاه", s.shares.club, "sum"],
                ["− هزینه‌های باشگاه", -s.outflow.expenses, "minus"],
                ["= سود عملیاتی", s.profit.operating, "total"],
              ].map(([label, value, kind]) => (
                <div
                  key={label}
                  className={`flex items-center justify-between gap-4 py-3 ${kind === "total" ? "text-base font-extrabold" : kind === "sum" ? "font-extrabold" : "font-bold"}`}
                  style={{ color: "var(--foreground)" }}
                >
                  <span>{label}</span>
                  <span
                    className={`t-num ${kind === "minus" ? "text-rose-500" : value < 0 ? "text-rose-500" : kind === "total" ? "text-emerald-600" : ""}`}
                    dir="ltr"
                  >
                    {money(value)} تومان
                  </span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-[11px] leading-6 text-[var(--text-muted)]">
              تسویه‌ی مربیان از سود کم نمی‌شود، چون سهم مربی از همان ابتدا از درآمد جدا شده است؛ تسویه فقط پرداخت نقدی همان سهم است.
            </p>
          </Card>

          {/* بدهی به مربیان */}
          <Card>
            <SectionHeader
              icon={Users}
              title="وضعیت حساب مربیان"
              description="مانده تجمعی است (از ابتدا تا امروز)؛ ستون‌های سهم و پرداخت فقط مربوط به همین بازه‌اند."
              action={
                <Button size="sm" variant="soft" href="/finance/payouts" className="no-print">
                  ثبت تسویه
                </Button>
              }
            />
            {byCoach.length === 0 ? (
              <EmptyState icon={Users} title="مربی‌ای ثبت نشده است." />
            ) : (
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell header>مربی</TableCell>
                    <TableCell header>سهم در این بازه</TableCell>
                    <TableCell header>پرداخت در این بازه</TableCell>
                    <TableCell header>مانده‌ی کل</TableCell>
                    <TableCell header>وضعیت</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {byCoach.map((row) => {
                    const badge = BALANCE_BADGE[row.status];
                    return (
                      <TableRow key={row.coachId}>
                        <TableCell>
                          <span className="font-extrabold text-[var(--foreground)]">{row.coachName}</span>
                        </TableCell>
                        <TableCell>{money(row.earnedInPeriod)}</TableCell>
                        <TableCell>{money(row.paidInPeriod)}</TableCell>
                        <TableCell>
                          <span className="t-num font-extrabold text-[var(--foreground)]">{money(row.balance)}</span>
                        </TableCell>
                        <TableCell>
                          <Badge variant={badge.variant}>{badge.label}</Badge>
                        </TableCell>
                      </TableRow>
                    );
                  })}
                  <TableRow>
                    <TableCell>
                      <span className="font-extrabold text-[var(--foreground)]">جمع بدهی باشگاه به مربیان</span>
                    </TableCell>
                    <TableCell>{""}</TableCell>
                    <TableCell>{""}</TableCell>
                    <TableCell>
                      <span className="t-num font-extrabold text-[var(--foreground)]">{money(s.coachLiability.owed)}</span>
                    </TableCell>
                    <TableCell>
                      {s.coachLiability.overpaid > 0 ? (
                        <Badge variant="danger">بیش‌پرداخت: {money(s.coachLiability.overpaid)}</Badge>
                      ) : (
                        ""
                      )}
                    </TableCell>
                  </TableRow>
                </TableBody>
              </Table>
            )}
          </Card>

          {/* هزینه‌ها و تفکیک درآمد */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card>
              <SectionHeader
                icon={Receipt}
                title="هزینه‌ها به تفکیک دسته"
                action={
                  <Button size="sm" variant="soft" href="/finance/expenses" className="no-print">
                    ثبت هزینه
                  </Button>
                }
              />
              {categories.length === 0 ? (
                <p className="py-6 text-center text-xs font-bold text-[var(--text-muted)]">هزینه‌ای در این بازه ثبت نشده است.</p>
              ) : (
                <div className="space-y-4">
                  {categories.map((c) => (
                    <div key={c.category}>
                      <div className="mb-1.5 flex justify-between gap-3 text-xs font-bold text-[var(--foreground)]">
                        <span className="truncate">{c.label}</span>
                        <span className="t-num shrink-0">
                          {money(c.amount)} تومان · {formatPersianPercent(c.percent)}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-[var(--surface-muted)]">
                        <div
                          className="h-2 rounded-full bg-[var(--primary-800)]"
                          style={{ width: `${Math.max(2, Math.round((c.amount / maxCat) * 100))}%` }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </Card>

            <Card>
              <SectionHeader icon={Wallet} title="تفکیک درآمد و روش‌های پرداخت" />
              <div className="grid grid-cols-2 gap-3">
                {[
                  ["شهریه‌ی کلاس‌ها", report.sections.class],
                  ["فروش برنامه‌ها", report.sections.plan],
                ].map(([label, sec]) => (
                  <div key={label} className="ui-card-muted p-4">
                    <div className="text-xs font-bold text-[var(--text-muted)]">{label}</div>
                    <div className="t-num mt-2 text-lg font-extrabold text-[var(--foreground)]">{money(sec.amount)}</div>
                    <div className="mt-1 text-[11px] font-medium text-[var(--text-muted)]">
                      {money(sec.count)} پرداخت · سهم باشگاه: {money(sec.clubShare)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-5 space-y-2 text-xs font-bold text-[var(--foreground)]">
                <p className="text-[var(--text-muted)]">دریافتی به تفکیک روش</p>
                {[
                  ["نقدی", s.income.byMethod.CASH],
                  ["کارتخوان", s.income.byMethod.POS],
                  ["آنلاین", s.income.byMethod.ONLINE],
                ].map(([label, value]) => (
                  <div key={label} className="flex justify-between">
                    <span>{label}</span>
                    <span className="t-num">{money(value)} تومان</span>
                  </div>
                ))}
              </div>

              <div className="mt-5 rounded-2xl bg-[var(--surface-muted)] p-4 text-xs font-bold leading-7 text-[var(--foreground)]">
                <p>نقدی دریافت‌شده: {formatToman(s.cashbox.cashIn)}</p>
                <p>نقدی پرداخت‌شده به مربیان: {formatToman(s.cashbox.cashPayouts)}</p>
                <p>نقدی پرداخت‌شده بابت هزینه‌ها: {formatToman(s.cashbox.cashExpenses)}</p>
                <p className="mt-1 border-t border-[var(--border-soft)] pt-1">
                  موجودی نقد صندوق در این بازه: {formatToman(s.cashbox.net)}
                </p>
              </div>
            </Card>
          </div>

          {/* روند ماهانه */}
          <Card>
            <SectionHeader icon={TrendingUp} title="روند ماهانه" description="ماه‌ها شمسی‌اند." />
            {trend.length === 0 ? (
              <EmptyState icon={TrendingUp} title="داده‌ای برای این بازه وجود ندارد." />
            ) : (
              <>
                <div className="mb-6 space-y-3">
                  {trend.map((m) => {
                    const negative = m.operatingProfit < 0;
                    return (
                      <div key={m.key}>
                        <div className="mb-1 flex justify-between text-xs font-bold text-[var(--foreground)]">
                          <span>{monthLabel(m.key)}</span>
                          <span className={`t-num ${negative ? "text-rose-500" : ""}`} dir="ltr">
                            {money(m.operatingProfit)} تومان
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-[var(--surface-muted)]">
                          <div
                            className={`h-2 rounded-full ${negative ? "bg-rose-500" : "bg-[var(--primary-800)]"}`}
                            style={{ width: `${Math.max(2, Math.round((Math.abs(m.operatingProfit) / maxTrend) * 100))}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <Table>
                  <TableHead>
                    <TableRow>
                      <TableCell header>ماه</TableCell>
                      <TableCell header>درآمد</TableCell>
                      <TableCell header>سهم مربیان</TableCell>
                      <TableCell header>سهم باشگاه</TableCell>
                      <TableCell header>هزینه‌ها</TableCell>
                      <TableCell header>سود عملیاتی</TableCell>
                      <TableCell header>تسویه‌ها</TableCell>
                    </TableRow>
                  </TableHead>
                  <TableBody>
                    {trend.map((m) => (
                      <TableRow key={m.key}>
                        <TableCell>
                          <span className="font-extrabold text-[var(--foreground)]">{monthLabel(m.key)}</span>
                        </TableCell>
                        <TableCell>{money(m.income)}</TableCell>
                        <TableCell>{money(m.coachShare)}</TableCell>
                        <TableCell>{money(m.clubShare)}</TableCell>
                        <TableCell>{money(m.expenses)}</TableCell>
                        <TableCell>
                          <span className={`t-num font-extrabold ${m.operatingProfit < 0 ? "text-rose-500" : "text-[var(--foreground)]"}`} dir="ltr">
                            {money(m.operatingProfit)}
                          </span>
                        </TableCell>
                        <TableCell>{money(m.payouts)}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </>
            )}
          </Card>

          <p className="no-print text-center text-xs text-[var(--text-muted)]">
            برای جزئیات پرداخت‌های شاگردان به{" "}
            <Link href="/reports/payments" className="font-bold text-[var(--primary-800)] underline">
              گزارش پرداخت‌ها
            </Link>{" "}
            مراجعه کنید.
          </p>
        </>
      )}
    </div>
  );
}
