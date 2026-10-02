"use client";

import { useCallback, useEffect, useState } from "react";
import moment from "moment-jalaali";
import { Search, Tag } from "lucide-react";
import { Alert, Badge, Card, SectionHeader } from "@/components/ui";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";
import { formatPersianNumber, formatPersianDate } from "@/lib/formatters";

moment.loadPersian({ dialect: "persian-modern" });

const QUICK = [
  ["all", "همه‌ی سوابق"],
  ["thisMonth", "این ماه"],
  ["lastMonth", "ماه قبل"],
  ["last3Months", "۳ ماه اخیر"],
  ["thisYear", "امسال"],
];

const BEARER_LABELS = { CLUB: "آموزشگاه", COACH: "مربی", SHARED: "مشترک" };

const money = (v) => formatPersianNumber(v || 0);

function rangeFor(id) {
  const now = moment();
  if (id === "thisMonth") return [now.clone().startOf("jMonth"), now.clone().endOf("jMonth")];
  if (id === "lastMonth") {
    const m = now.clone().subtract(1, "jMonth");
    return [m.clone().startOf("jMonth"), m.clone().endOf("jMonth")];
  }
  if (id === "last3Months") return [now.clone().subtract(2, "jMonth").startOf("jMonth"), now.clone().endOf("jMonth")];
  if (id === "thisYear") return [now.clone().startOf("jYear"), now.clone().endOf("jYear")];
  return null;
}

const selectClass =
  "w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/60 px-3 py-2.5 text-sm font-bold text-[var(--foreground)] outline-none focus:border-[var(--primary)]";

function Kpi({ label, value, hint }) {
  return (
    <Card>
      <div className="text-xs font-bold text-[var(--text-muted)]">{label}</div>
      <div className="mt-2 text-lg font-extrabold text-[var(--foreground)]">{value}</div>
      {hint && <div className="mt-1 text-[11px] font-medium text-[var(--text-muted)]">{hint}</div>}
    </Card>
  );
}

export default function DiscountCodeHistoryPage() {
  const [quick, setQuick] = useState("thisMonth");
  const [owner, setOwner] = useState("");
  const [bearer, setBearer] = useState("");
  const [code, setCode] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams();
      const range = rangeFor(quick);
      if (range) {
        params.set("start", range[0].startOf("day").toISOString());
        params.set("end", range[1].endOf("day").toISOString());
      }
      if (owner) params.set("owner", owner);
      if (bearer) params.set("bearer", bearer);
      if (code.trim()) params.set("code", code.trim());

      const res = await fetch(`/api/reports/discount-codes?${params}`, { cache: "no-store" });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error || "خطا در دریافت سوابق.");
      setData(json);
    } catch (err) {
      setError(err.message || "خطا در دریافت سوابق.");
    } finally {
      setLoading(false);
    }
  }, [quick, owner, bearer, code]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
    // فقط با تغییر بازه‌ی سریع، مالک و نوع بار تخفیف خودکار بارگذاری می‌شود؛ جستجوی متنی با دکمه.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quick, owner, bearer]);

  const summary = data?.summary;
  const rows = data?.rows || [];
  const coaches = data?.filters?.coaches || [];

  return (
    <div dir="rtl" className="space-y-6">
      <SectionHeader
        eyebrow="DISCOUNT HISTORY"
        title="سابقه‌ی استفاده از کدهای تخفیف"
        description="هر بار که یک کد تخفیف روی شهریه اعمال شده: تاریخ، مالک کد (مربی یا آموزشگاه)، شاگرد، کلاس و سهم هر طرف از تخفیف."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <Card>
        <div className="mb-4 flex flex-wrap gap-2">
          {QUICK.map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setQuick(id)}
              className={`rounded-xl border px-4 py-2 text-xs font-bold transition ${
                quick === id
                  ? "border-primary-600 bg-primary-600 text-white"
                  : "border-[var(--border-soft)] text-[var(--foreground)] hover:bg-[var(--surface-muted)]"
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            load();
          }}
          className="grid grid-cols-1 gap-4 md:grid-cols-4"
        >
          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">مالک کد</span>
            <select value={owner} onChange={(e) => setOwner(e.target.value)} className={selectClass}>
              <option value="">همه</option>
              <option value="none">عمومی (آموزشگاه)</option>
              {coaches.map((c) => (
                <option key={c.id} value={c.id}>
                  مربی: {`${c.firstname} ${c.lastname}`.trim()}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">تخفیف بر عهده‌ی</span>
            <select value={bearer} onChange={(e) => setBearer(e.target.value)} className={selectClass}>
              <option value="">همه</option>
              {Object.entries(BEARER_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>

          <label className="block">
            <span className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">جستجوی کد</span>
            <input
              dir="ltr"
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="OFF20"
              className={selectClass}
            />
          </label>

          <div className="flex items-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex w-full items-center justify-center gap-2 rounded-2xl bg-primary-600 px-4 py-2.5 text-sm font-extrabold text-white transition hover:bg-primary-700 disabled:opacity-60"
            >
              <Search size={16} />
              {loading ? "در حال دریافت..." : "اعمال فیلتر"}
            </button>
          </div>
        </form>
      </Card>

      {summary && (
        <>
          <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            <Kpi label="تعداد استفاده" value={money(summary.usageCount)} />
            <Kpi label="مجموع تخفیف" value={`${money(summary.totalDiscount)} تومان`} />
            <Kpi label="بر عهده‌ی مربیان" value={`${money(summary.coachDiscount)} تومان`} />
            <Kpi label="بر عهده‌ی آموزشگاه" value={`${money(summary.clubDiscount)} تومان`} />
          </div>

          {summary.byOwner.length > 0 && (
            <Card>
              <SectionHeader eyebrow="BY OWNER" title="تفکیک بر اساس مالک کد" />
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell header>مالک کد</TableCell>
                    <TableCell header>تعداد استفاده</TableCell>
                    <TableCell header>مجموع تخفیف</TableCell>
                    <TableCell header>سهم مربی</TableCell>
                    <TableCell header>سهم آموزشگاه</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {summary.byOwner.map((o) => (
                    <TableRow key={o.ownerCoachId ?? "none"}>
                      <TableCell>
                        {o.ownerCoachId ? (
                          <Badge variant="premium">مربی: {o.ownerName}</Badge>
                        ) : (
                          <Badge variant="neutral">{o.ownerName}</Badge>
                        )}
                      </TableCell>
                      <TableCell>{money(o.usageCount)}</TableCell>
                      <TableCell>{money(o.totalDiscount)} تومان</TableCell>
                      <TableCell>{money(o.coachDiscount)}</TableCell>
                      <TableCell>{money(o.clubDiscount)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </Card>
          )}
        </>
      )}

      <Card>
        <SectionHeader eyebrow="HISTORY" title={`${money(rows.length)} مورد استفاده`} />

        {loading && !data ? (
          <div className="py-10 text-center text-sm font-bold text-[var(--text-muted)]">در حال دریافت...</div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2 py-10 text-center text-sm font-bold text-[var(--text-muted)]">
            <Tag size={28} className="text-[var(--text-muted)]/50" />
            در این بازه موردی ثبت نشده است.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell header>تاریخ</TableCell>
                  <TableCell header>کد</TableCell>
                  <TableCell header>مالک کد</TableCell>
                  <TableCell header>بر عهده</TableCell>
                  <TableCell header>شاگرد</TableCell>
                  <TableCell header>کلاس / مربی کلاس</TableCell>
                  <TableCell header>تخفیف</TableCell>
                  <TableCell header>سهم مربی / آموزشگاه</TableCell>
                  <TableCell header>مبلغ نهایی</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {rows.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell>{r.paidAt ? formatPersianDate(r.paidAt) : "—"}</TableCell>
                    <TableCell>
                      <span dir="ltr" className="font-extrabold tracking-wide">
                        {r.code}
                      </span>
                    </TableCell>
                    <TableCell>
                      {r.ownerName ? (
                        <Badge variant="premium">مربی: {r.ownerName}</Badge>
                      ) : (
                        <span className="text-xs font-bold text-[var(--text-muted)]">عمومی (آموزشگاه)</span>
                      )}
                    </TableCell>
                    <TableCell>
                      {BEARER_LABELS[r.bearer] || "آموزشگاه"}
                      {r.bearer === "SHARED" ? ` (مربی ${money(r.coachSharePercent)}٪)` : ""}
                    </TableCell>
                    <TableCell>{r.memberName}</TableCell>
                    <TableCell>
                      {r.className || "—"}
                      {r.classCoachName && (
                        <div className="text-[11px] text-[var(--text-muted)]">{r.classCoachName}</div>
                      )}
                    </TableCell>
                    <TableCell>
                      <span className="font-extrabold">{money(r.discountAmount)}</span>
                      <div className="text-[11px] text-[var(--text-muted)] line-through">{money(r.originalAmount)}</div>
                    </TableCell>
                    <TableCell>
                      {money(r.coachDiscountAmount)} / {money(r.clubDiscountAmount)}
                    </TableCell>
                    <TableCell>{money(r.finalAmount)} تومان</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}

        {data?.truncated && (
          <p className="mt-3 text-[11px] font-bold text-warning-800">
            فقط ۲٬۰۰۰ مورد آخر نمایش داده شد؛ بازه را کوچک‌تر کنید.
          </p>
        )}
      </Card>
    </div>
  );
}
