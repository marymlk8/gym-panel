"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import moment from "moment-jalaali";
import {
  Apple,
  BellRing,
  CalendarCheck,
  ClipboardList,
  Dumbbell,
  ShoppingBag,
  TrendingDown,
  TrendingUp,
  UserCheck,
  UserRound,
  Users,
  X,
} from "lucide-react";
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
import JalaliDateInput from "@/components/finance/JalaliDateInput";
import { formatPersianDate, formatPersianNumber, formatPersianPercent } from "@/lib/formatters";
import { buildRangeParams, readJson } from "@/lib/financeUi";

const JF = "jYYYY/jMM/jDD";
const money = (v) => formatPersianNumber(v || 0);
const num = (v) => formatPersianNumber(v || 0);

const QUICK = [
  ["today", "امروز"],
  ["week", "این هفته"],
  ["month", "این ماه"],
  ["last3Months", "۳ ماه اخیر"],
  ["custom", "بازه دلخواه"],
];

// هفته‌ی ایرانی از شنبه شروع می‌شود
function quickRange(id) {
  const now = moment();
  if (id === "today") return [now.clone().startOf("day"), now.clone().endOf("day")];
  if (id === "week") {
    const sinceSaturday = (now.day() + 1) % 7;
    return [now.clone().subtract(sinceSaturday, "days").startOf("day"), now.clone().endOf("day")];
  }
  if (id === "month") return [now.clone().startOf("jMonth"), now.clone().endOf("jMonth")];
  if (id === "last3Months") return [now.clone().subtract(2, "jMonth").startOf("jMonth"), now.clone().endOf("jMonth")];
  return null;
}

// ---------------------------------------------------------------------------
// اجزای کوچک
// ---------------------------------------------------------------------------

/** عددِ قابل‌کلیک → باز شدن لیست افراد */
function CountTile({ label, value, hint, tone = "neutral", active, onClick }) {
  const toneClass =
    tone === "warning" && value > 0
      ? "border-amber-500/40"
      : tone === "danger" && value > 0
        ? "border-rose-500/40"
        : "border-[var(--border-soft)]";
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={!value}
      aria-pressed={active}
      className={`w-full rounded-2xl border p-4 text-right transition-all disabled:cursor-default disabled:opacity-60 ${toneClass} ${
        active
          ? "bg-[var(--surface-muted)] ring-2 ring-[var(--primary-800)]"
          : "bg-[var(--surface)] enabled:hover:border-[var(--primary-800)] enabled:hover:shadow-sm"
      }`}
    >
      <div className="text-xs font-semibold text-[var(--text-muted)]">{label}</div>
      <div className="t-num mt-1 text-2xl font-extrabold text-[var(--foreground)]">{num(value)}</div>
      {hint && <div className="mt-0.5 text-[11px] text-[var(--text-muted)]">{hint}</div>}
    </button>
  );
}

/** تغییر نسبت به بازه‌ی قبل */
function Delta({ current, previous }) {
  if (!previous && !current) return null;
  if (!previous) return <span className="text-[11px] text-[var(--text-muted)]">بازه‌ی قبل: ۰</span>;
  const pct = ((current - previous) / previous) * 100;
  if (Math.abs(pct) < 0.5) return <span className="text-[11px] text-[var(--text-muted)]">بدون تغییر نسبت به بازه‌ی قبل</span>;
  const up = pct > 0;
  const Icon = up ? TrendingUp : TrendingDown;
  return (
    <span
      className={`inline-flex items-center gap-1 text-[11px] font-bold ${
        up ? "text-emerald-600 dark:text-emerald-400" : "text-rose-600 dark:text-rose-400"
      }`}
    >
      <Icon size={13} />
      {formatPersianPercent(Math.abs(pct), 0)} نسبت به بازه‌ی قبل
    </span>
  );
}

function MemberListPanel({ segKey, rangeQuery, onClose }) {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/reports/club-stats?${rangeQuery}&segment=${segKey}`, { cache: "no-store" });
        const json = await readJson(res);
        if (!res.ok) throw new Error(json.error || "خطا در دریافت لیست.");
        if (!cancelled) setData(json);
      } catch (err) {
        if (!cancelled) setError(err.message);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [segKey, rangeQuery]);

  return (
    <div className="mt-5 rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-muted)] p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div className="text-sm font-extrabold text-[var(--foreground)]">
          {data ? `${data.segment.label} — ${num(data.total)} نفر` : "در حال دریافت لیست..."}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن لیست"
          className="flex h-8 w-8 items-center justify-center rounded-lg text-[var(--text-muted)] hover:bg-[var(--surface)]"
        >
          <X size={16} />
        </button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      {data && data.members.length === 0 && (
        <p className="py-6 text-center text-sm font-bold text-[var(--text-muted)]">کسی در این گروه نیست.</p>
      )}

      {data && data.members.length > 0 && (
        <>
          <Table>
            <TableHead>
              <TableRow>
                <TableCell header>نام</TableCell>
                <TableCell header>تلفن</TableCell>
                <TableCell header>خدمات</TableCell>
                <TableCell header>آخرین حضور</TableCell>
                <TableCell header>اعتبار کلاس</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {data.members.map((m) => (
                <TableRow key={m.id}>
                  <TableCell>
                    <Link href={`/members/${m.id}`} className="font-bold text-[var(--primary-800)] hover:underline">
                      {m.name}
                    </Link>
                  </TableCell>
                  <TableCell className="t-num" >{m.phone ? formatPersianNumber(m.phone, { useGrouping: false }) : "—"}</TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Badge variant={m.active ? "success" : "neutral"}>{m.active ? "کلاس" : "بدون کلاس"}</Badge>
                      {m.hasWorkout && <Badge variant="info">تمرینی</Badge>}
                      {m.hasNutrition && <Badge variant="info">غذایی</Badge>}
                    </div>
                  </TableCell>
                  <TableCell>
                    {m.lastPresentAt
                      ? `${formatPersianDate(m.lastPresentAt)} (${num(m.daysSinceLastPresent)} روز پیش)`
                      : "هرگز"}
                  </TableCell>
                  <TableCell>
                    {m.validUntil
                      ? `تا ${formatPersianDate(m.validUntil)} · ${num(m.remainingSessions)} جلسه`
                      : "—"}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          {data.truncated && (
            <p className="mt-2 text-[11px] text-[var(--text-muted)]">
              فقط {num(data.members.length)} نفر اول از {num(data.total)} نفر نمایش داده شد.
            </p>
          )}
        </>
      )}
    </div>
  );
}

// ---------------------------------------------------------------------------
// صفحه
// ---------------------------------------------------------------------------

export default function ClubStatsPage() {
  const [quick, setQuick] = useState("month");
  const [start, setStart] = useState(() => quickRange("month")[0].format(JF));
  const [end, setEnd] = useState(() => quickRange("month")[1].format(JF));
  const [report, setReport] = useState(null);
  const [rangeQuery, setRangeQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [open, setOpen] = useState(null); // { section, key }

  const load = useCallback(async () => {
    setError("");
    setLoading(true);
    try {
      const { params, error: rangeError } = buildRangeParams({ quick, start, end });
      if (rangeError) throw new Error(rangeError);
      const res = await fetch(`/api/reports/club-stats?${params}`, { cache: "no-store" });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error || "خطا در دریافت آمار.");
      setReport(data);
      setRangeQuery(params.toString());
      setOpen(null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [quick, start, end]);

  useEffect(() => {
    if (quick === "custom") return;
    void Promise.resolve().then(() => load());
  }, [load, quick]);

  function chooseQuick(id) {
    setQuick(id);
    const r = quickRange(id);
    if (r) {
      setStart(r[0].format(JF));
      setEnd(r[1].format(JF));
    }
  }

  const toggle = (section, key) =>
    setOpen((cur) => (cur && cur.section === section && cur.key === key ? null : { section, key }));

  const tile = (section, key, label, extra = {}) => (
    <CountTile
      key={key}
      label={label}
      value={report?.counts?.[key] ?? 0}
      active={open?.section === section && open?.key === key}
      onClick={() => toggle(section, key)}
      {...extra}
    />
  );

  const panel = (section) =>
    open?.section === section ? (
      <MemberListPanel segKey={open.key} rangeQuery={rangeQuery} onClose={() => setOpen(null)} />
    ) : null;

  const o = report?.overview;
  const c = report?.counts || {};
  const th = report?.thresholds || {};
  const cur = report?.range?.current;
  const prev = report?.range?.previous;

  return (
    <div dir="rtl" className="space-y-6">
      <PageHeader
        title="آمار و عملکرد"
        description="تصویر مدیریتی باشگاه: چه کسانی فعال‌اند، کدام خدمات را گرفته‌اند و کجا فرصت پیگیری وجود دارد. روی هر عدد بزنید تا لیست واقعی افراد را ببینید."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      {!report && loading && (
        <p className="py-12 text-center text-sm font-bold text-[var(--text-muted)]">در حال دریافت آمار...</p>
      )}

      {report && (
        <>
          {/* بخش ۱ — نمای کلی */}
          <Card>
            <SectionHeader title="نمای کلی باشگاه" description="وضعیت امروز؛ مستقل از بازه‌ی انتخابی پایین صفحه." />
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard icon={<UserCheck size={20} />} label="شاگردان فعال" value={num(o.activeMembers)} description={`از ${num(o.totalMembers)} شاگرد ثبت‌شده`} />
              <StatCard icon={<UserRound size={20} />} label="مربیان" value={num(o.coaches)} />
              <StatCard icon={<Dumbbell size={20} />} label="کلاس‌های فعال" value={num(o.activeClasses)} />
              <StatCard icon={<ShoppingBag size={20} />} label="فروش برنامه" value={num(o.planSales)} description="تعداد کل برنامه‌های فروخته‌شده" />
              <StatCard icon={<ClipboardList size={20} />} label="برنامه‌های تمرینی" value={num(o.workoutTemplates)} description={`${num(o.assignedWorkout)} برنامه به شاگردان اختصاص یافته`} />
              <StatCard icon={<Apple size={20} />} label="برنامه‌های غذایی" value={num(o.nutritionTemplates)} description={`${num(o.assignedNutrition)} برنامه به شاگردان اختصاص یافته`} />
            </div>
          </Card>

          {/* بخش ۲ — وضعیت شاگردان */}
          <Card>
            <SectionHeader
              icon={<Users size={19} />}
              title="وضعیت شاگردان"
              description={`«فعال» یعنی شهریه‌ی کلاسِ معتبر دارد (تاریخ و جلسه باقی است). ثبت‌نام جدید و برگشته‌ها بر اساس بازه‌ی انتخابی پایین صفحه‌اند.`}
            />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-3">
              {tile("members", "active", "شاگردان فعال")}
              {tile("members", "inactive", "شاگردان غیرفعال")}
              {tile("members", "new", "ثبت‌نام‌های جدید", { hint: "در بازه‌ی انتخابی" })}
              {tile("members", "lapsed", "اخیراً قطع کرده‌اند", { tone: "warning", hint: `دوره‌شان در ${num(th.lapsedDays)} روز اخیر تمام شده` })}
              {tile("members", "longAbsent", "مدت زیادی حضور نداشته‌اند", { tone: "warning", hint: `بیش از ${num(th.absentDays)} روز بدون حضور` })}
              {tile("members", "returned", "برگشته‌اند", { hint: `بعد از بیش از ${num(th.returnGapDays)} روز وقفه، در بازه‌ی انتخابی` })}
            </div>
            {panel("members")}
          </Card>

          {/* بخش ۳ — وضعیت خدمات */}
          <Card>
            <SectionHeader
              title="وضعیت خدمات"
              description="دارای/بدون برنامه فقط برای شاگردان فعال حساب می‌شود. برنامه‌ی «جاری» یعنی برنامه‌ی دوره‌ی فعلی یا برنامه‌ی خریداری‌شده‌ی مستقل."
            />
            <div className="space-y-5">
              <div>
                <h3 className="mb-2 text-sm font-bold text-[var(--foreground)]">برنامه‌ی تمرینی</h3>
                <div className="grid grid-cols-2 gap-3">
                  {tile("services", "workoutYes", "دارای برنامه")}
                  {tile("services", "workoutNo", "بدون برنامه", { tone: "warning" })}
                </div>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-bold text-[var(--foreground)]">برنامه‌ی غذایی</h3>
                <div className="grid grid-cols-2 gap-3">
                  {tile("services", "nutritionYes", "دارای برنامه")}
                  {tile("services", "nutritionNo", "بدون برنامه", { tone: "warning" })}
                </div>
              </div>
              <div>
                <h3 className="mb-2 text-sm font-bold text-[var(--foreground)]">ترکیب خدمات</h3>
                <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                  {tile("services", "comboAll", "کلاس + تمرینی + غذایی")}
                  {tile("services", "comboCW", "کلاس + تمرینی")}
                  {tile("services", "comboCN", "کلاس + غذایی")}
                  {tile("services", "comboC", "فقط کلاس")}
                  {tile("services", "comboWN", "بدون کلاس: تمرینی + غذایی")}
                  {tile("services", "comboW", "بدون کلاس: فقط تمرینی")}
                  {tile("services", "comboN", "بدون کلاس: فقط غذایی")}
                </div>
              </div>
            </div>
            {panel("services")}
          </Card>

          {/* بخش ۴ — فرصت‌های پیگیری */}
          <Card>
            <SectionHeader
              icon={<BellRing size={19} />}
              title="فرصت‌های پیگیری"
              description="افرادی که ارزش یک تماس دارند. یک نفر ممکن است در چند مورد تکرار شود."
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {tile("follow", "followNoNutrition", "کلاس دارند، برنامه‌ی غذایی ندارند", { tone: "warning" })}
              {tile("follow", "followNoWorkout", "کلاس دارند، برنامه‌ی تمرینی ندارند", { tone: "warning" })}
              {tile("follow", "followNoPlans", "کلاس دارند، هیچ برنامه‌ای ندارند", { tone: "warning" })}
              {tile("follow", "followAbsent", `بیش از ${num(th.absentDays)} روز مراجعه نکرده‌اند`, { tone: "danger" })}
              {tile("follow", "followExpiring", "اعتبارشان رو به پایان است", { tone: "danger", hint: `≤ ${num(th.expiringDays)} روز یا یک جلسه‌ی باقی‌مانده` })}
            </div>
            {panel("follow")}
          </Card>

          {/* بخش ۵ — عملکرد در بازه */}
          <Card>
            <SectionHeader icon={<CalendarCheck size={19} />} title="عملکرد باشگاه در بازه" />

            <div className="space-y-3">
              <div className="flex flex-wrap gap-2">
                {QUICK.map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => chooseQuick(id)}
                    className={`rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                      quick === id
                        ? "border-[var(--primary-800)] bg-[var(--primary-800)] text-white"
                        : "border-[var(--border-soft)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              {quick === "custom" && (
                <div className="grid grid-cols-1 gap-3 rounded-2xl bg-[var(--surface-muted)] p-4 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-2 block text-xs font-bold text-[var(--foreground)]">از تاریخ</span>
                    <JalaliDateInput value={start} onChange={setStart} />
                  </label>
                  <label className="block">
                    <span className="mb-2 block text-xs font-bold text-[var(--foreground)]">تا تاریخ</span>
                    <JalaliDateInput value={end} onChange={setEnd} />
                  </label>
                  <div className="sm:col-span-2">
                    <Button onClick={load} loading={loading}>نمایش آمار</Button>
                  </div>
                </div>
              )}

              <p className="text-xs text-[var(--text-muted)]">
                بازه‌ی نمایش‌داده‌شده: {formatPersianDate(report.period.start)} تا {formatPersianDate(report.period.end)}
                {" · "}مقایسه با بازه‌ی هم‌طولِ قبل از آن
              </p>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-4 lg:grid-cols-4">
              <StatCard label="ثبت‌نام جدید" value={num(cur.newMembers)} description={<Delta current={cur.newMembers} previous={prev.newMembers} />} />
              <StatCard label="شاگردان برگشته" value={num(cur.returnedMembers)} description={<Delta current={cur.returnedMembers} previous={prev.returnedMembers} />} />
              <StatCard label="جلسات برگزارشده" value={num(cur.sessions)} description={<Delta current={cur.sessions} previous={prev.sessions} />} />
              <StatCard
                label="حضور شاگردان"
                value={num(cur.present)}
                description={
                  cur.attendanceRecords
                    ? `${formatPersianPercent(cur.attendanceRate)} از ${num(cur.attendanceRecords)} ثبت حضور و غیاب`
                    : "حضوری ثبت نشده"
                }
              />
            </div>

            <div className="mt-6">
              <h3 className="mb-2 text-sm font-bold text-[var(--foreground)]">درآمد و سهم‌ها (تومان)</h3>
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell header>بخش</TableCell>
                    <TableCell header>تعداد</TableCell>
                    <TableCell header>فروش</TableCell>
                    <TableCell header>سهم مربیان</TableCell>
                    <TableCell header>سهم باشگاه</TableCell>
                    <TableCell header>تغییر فروش</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {[
                    ["class", "فروش شهریه"],
                    ["nutrition", "فروش برنامه غذایی"],
                    ["workout", "فروش برنامه تمرینی"],
                  ].map(([key, label]) => (
                    <TableRow key={key}>
                      <TableCell className="font-bold">{label}</TableCell>
                      <TableCell>{num(cur.revenue[key].count)}</TableCell>
                      <TableCell>{money(cur.revenue[key].amount)}</TableCell>
                      <TableCell>{money(cur.revenue[key].coachShare)}</TableCell>
                      <TableCell>{money(cur.revenue[key].clubShare)}</TableCell>
                      <TableCell><Delta current={cur.revenue[key].amount} previous={prev.revenue[key].amount} /></TableCell>
                    </TableRow>
                  ))}
                  <TableRow className="bg-[var(--surface-muted)]">
                    <TableCell className="font-extrabold">جمع / درآمد باشگاه</TableCell>
                    <TableCell className="font-extrabold">{num(cur.total.count)}</TableCell>
                    <TableCell className="font-extrabold">{money(cur.total.amount)}</TableCell>
                    <TableCell className="font-extrabold">{money(cur.total.coachShare)}</TableCell>
                    <TableCell className="font-extrabold">{money(cur.total.clubShare)}</TableCell>
                    <TableCell><Delta current={cur.total.amount} previous={prev.total.amount} /></TableCell>
                  </TableRow>
                </TableBody>
              </Table>
              <p className="mt-2 text-[11px] leading-6 text-[var(--text-muted)]">
                «سهم باشگاه» = فروش منهای سهم مربیان، قبل از کسر هزینه‌ها. سود واقعی و هزینه‌ها در{" "}
                <Link href="/reports/finance" className="font-bold text-[var(--primary-800)] hover:underline">گزارش مالی کلی</Link>
                {" "}آمده است. پرداخت‌های قدیمی بدون ریز اقلام، شهریه‌ی کلاس حساب شده‌اند و سهم مربی ندارند.
              </p>
            </div>
          </Card>
        </>
      )}

      {report && !loading && o.totalMembers === 0 && (
        <EmptyState title="هنوز شاگردی ثبت نشده است" description="با ثبت اولین شاگرد، آمار اینجا نمایش داده می‌شود." />
      )}
    </div>
  );
}
