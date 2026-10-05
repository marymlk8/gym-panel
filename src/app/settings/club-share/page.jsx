"use client";

import { useEffect, useMemo, useState } from "react";
import { Percent, Banknote } from "lucide-react";
import { Alert, Button, Card, PageHeader, SectionHeader } from "@/components/ui";
import BackToSettings from "@/components/settings/BackToSettings";
import { Table, TableBody, TableCell, TableHead, TableRow } from "@/components/ui";
import { toEnglishDigits, formatPersianNumber } from "@/lib/formatters";

const inputClass =
  "w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/60 px-3 py-2.5 text-sm font-bold text-[var(--foreground)] outline-none transition focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[var(--primary)]/15 placeholder:text-[var(--text-muted)]/60";

const EMPTY = { classShareType: "PERCENT", classShareValue: "", planShareType: "PERCENT", planShareValue: "" };

const clean = (v) => toEnglishDigits(String(v ?? "")).replace(/[,٬\s]/g, "").replace(/٫/g, ".").trim();

/** پیش‌نمایش تقسیم یک مبلغ نمونه (همان فرمول سمت سرور، بدون تخفیف) */
function preview(type, rawValue, amount) {
  const v = Number(clean(rawValue));
  if (clean(rawValue) === "" || !Number.isFinite(v) || v < 0 || !(amount > 0)) return null;
  if (type === "PERCENT" && v > 100) return null;
  const club = type === "PERCENT" ? Math.round((amount * v) / 100) : Math.min(Math.round(v), amount);
  return { club, coach: amount - club };
}

function ShareBox({ title, description, type, value, onType, onValue, sample, onSample }) {
  const result = useMemo(() => preview(type, value, Number(clean(sample))), [type, value, sample]);

  return (
    <Card>
      <SectionHeader eyebrow="CLUB SHARE" title={title} description={description} />

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div>
          <span className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">نوع سهم باشگاه</span>
          <div className="grid grid-cols-2 gap-2">
            {[
              ["PERCENT", "درصدی", Percent],
              ["FIXED", "مبلغ ثابت", Banknote],
            ].map(([key, label, Icon]) => (
              <button
                key={key}
                type="button"
                onClick={() => onType(key)}
                className={`flex items-center justify-center gap-2 rounded-2xl border px-3 py-2.5 text-sm font-extrabold transition ${
                  type === key
                    ? "border-[var(--primary)] bg-[var(--primary)]/10 text-[var(--primary)]"
                    : "border-[var(--border-soft)] text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
                }`}
              >
                <Icon size={16} /> {label}
              </button>
            ))}
          </div>
        </div>

        <label className="block">
          <span className="mb-1.5 block text-xs font-bold text-[var(--text-muted)]">
            {type === "PERCENT" ? "درصد سهم باشگاه" : "مبلغ سهم باشگاه (تومان)"}
          </span>
          <input
            dir="ltr"
            inputMode="decimal"
            className={inputClass}
            value={value}
            onChange={(e) => onValue(e.target.value)}
            placeholder="تعریف نشده"
          />
          <span className="mt-1 block text-[11px] font-medium text-[var(--text-muted)]">
            {type === "PERCENT" ? "مثلاً ۳۰ یعنی ۳۰٪ از شهریه برای باشگاه و ۷۰٪ برای مربی." : "از هر پرداخت، این مبلغ برای باشگاه و باقی برای مربی."}
          </span>
        </label>
      </div>

      <div className="mt-5 rounded-2xl bg-[var(--surface-muted)]/60 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-[var(--text-muted)]">مثال با مبلغ</span>
          <input dir="ltr" inputMode="numeric" className={`${inputClass} !w-40`} value={sample} onChange={(e) => onSample(e.target.value)} />
          <span className="text-xs font-bold text-[var(--text-muted)]">تومان:</span>
        </div>
        <p className="mt-3 text-sm font-extrabold text-[var(--foreground)]">
          {result
            ? `سهم باشگاه ${formatPersianNumber(result.club)} تومان · سهم مربی ${formatPersianNumber(result.coach)} تومان`
            : "با واردکردن مقدار معتبر، تقسیم نمونه اینجا نمایش داده می‌شود."}
        </p>
      </div>
    </Card>
  );
}

const str = (v) => (v === null || v === undefined ? "" : String(v));

/** نوع + مقدار فرم ← بدنه‌ی درخواست (مقدار خالی = تعریف نشده) */
function sharePayload(type, value) {
  const v = clean(value);
  return v === "" ? { type: null, value: null } : { type, value: v };
}

/** یک سلول جدول مربی: انتخاب نوع + مقدار. خالی = همان پیش‌فرض */
function CoachShareCell({ type, value, onType, onValue, placeholder }) {
  return (
    <div className="flex items-center gap-2">
      <select
        value={type}
        onChange={(e) => onType(e.target.value)}
        className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/60 px-2 py-2 text-xs font-extrabold text-[var(--foreground)] outline-none"
      >
        <option value="PERCENT">درصد</option>
        <option value="FIXED">تومان</option>
      </select>
      <input
        dir="ltr"
        inputMode="decimal"
        value={value}
        onChange={(e) => onValue(e.target.value)}
        placeholder={placeholder}
        className="w-28 rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/60 px-2 py-2 text-sm font-bold text-[var(--foreground)] outline-none focus:border-[var(--primary)]"
      />
    </div>
  );
}

function describeDefault(type, value) {
  if (clean(value) === "") return "تعریف نشده";
  return type === "PERCENT" ? `${formatPersianNumber(Number(clean(value)))}٪` : `${formatPersianNumber(Number(clean(value)))} تومان`;
}

export default function ClubSharePage() {
  const [form, setForm] = useState(EMPTY);
  const [coaches, setCoaches] = useState([]);
  const [sampleClass, setSampleClass] = useState("1000000");
  const [samplePlan, setSamplePlan] = useState("500000");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/settings/club-share", { cache: "no-store" })
      .then((r) => r.json().then((d) => ({ ok: r.ok, d })))
      .then(({ ok, d }) => {
        if (!ok) throw new Error(d.error || "خطا در دریافت تنظیمات.");
        if (!active) return;
        const s = d.setting || {};
        setForm({
          classShareType: s.classShareType || "PERCENT",
          classShareValue: str(s.classShareValue),
          planShareType: s.planShareType || "PERCENT",
          planShareValue: str(s.planShareValue),
        });
        setCoaches(
          (d.coaches || []).map((c) => ({
            id: c.id,
            name: c.name,
            classShareType: c.classShareType || "PERCENT",
            classShareValue: str(c.classShareValue),
            planShareType: c.planShareType || "PERCENT",
            planShareValue: str(c.planShareValue),
          }))
        );
      })
      .catch((e) => active && setError(e.message))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  const set = (key) => (val) => setForm((f) => ({ ...f, [key]: val }));
  const setCoach = (id, key) => (val) =>
    setCoaches((list) => list.map((c) => (c.id === id ? { ...c, [key]: val } : c)));

  async function save() {
    if (saving) return;
    setSaving(true);
    setError("");
    setMessage("");
    try {
      const cls = sharePayload(form.classShareType, form.classShareValue);
      const plan = sharePayload(form.planShareType, form.planShareValue);

      const body = {
        setting: {
          classShareType: cls.type,
          classShareValue: cls.value,
          planShareType: plan.type,
          planShareValue: plan.value,
        },
        coaches: coaches.map((c) => {
          const cc = sharePayload(c.classShareType, c.classShareValue);
          const cp = sharePayload(c.planShareType, c.planShareValue);
          return {
            id: c.id,
            name: c.name,
            classShareType: cc.type,
            classShareValue: cc.value,
            planShareType: cp.type,
            planShareValue: cp.value,
          };
        }),
      };

      const res = await fetch("/api/settings/club-share", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "ذخیره انجام نشد.");
      setMessage("ذخیره شد. این تغییرات فقط روی پرداخت‌های جدید اعمال می‌شود و پرداخت‌های قبلی همان‌طور که ثبت شده‌اند می‌مانند.");
    } catch (e) {
      setError(e.message);
    } finally {
      setSaving(false);
    }
  }

  const classDefault = describeDefault(form.classShareType, form.classShareValue);
  const planDefault = describeDefault(form.planShareType, form.planShareValue);

  return (
    <div dir="rtl" className="space-y-6">
      <PageHeader
        back={<BackToSettings />}
        title="سهم باشگاه از شهریه"
        description="مشخص کنید از شهریه‌ی هر کلاس و قیمت برنامه‌ها چقدر سهم باشگاه است؛ بقیه به‌عنوان سهم مربی ثبت می‌شود."
      />

      {error && <Alert variant="danger">{error}</Alert>}
      {message && <Alert variant="success">{message}</Alert>}

      <Alert variant="info">
        سهم پیش‌فرض برای همه‌ی مربی‌هاست تا سهم هیچ مربی‌ای صفر نماند. اگر برای مربی‌ای مقدار اختصاصی بگذارید، فقط برای او همان اعمال می‌شود و ستون خالی یعنی «همان پیش‌فرض».
        تخفیفِ بر عهده‌ی مربی از سهم مربی کم می‌شود. هر پرداخت در لحظه‌ی ثبت سهمش را قفل می‌کند و تغییر بعدی روی پرداخت‌های قبلی اثری ندارد.
      </Alert>

      {!loading && (
        <>
          <ShareBox
            title="پیش‌فرض: شهریه‌ی کلاس"
            description="سهم باشگاه از شهریه‌ی هر کلاس (قبل از تخفیف)."
            type={form.classShareType}
            value={form.classShareValue}
            onType={set("classShareType")}
            onValue={set("classShareValue")}
            sample={sampleClass}
            onSample={setSampleClass}
          />
          <ShareBox
            title="پیش‌فرض: برنامه‌های تمرینی و غذایی"
            description="سهم باشگاه از قیمت برنامه‌هایی که همراه شهریه فروخته می‌شود."
            type={form.planShareType}
            value={form.planShareValue}
            onType={set("planShareType")}
            onValue={set("planShareValue")}
            sample={samplePlan}
            onSample={setSamplePlan}
          />

          <Card>
            <SectionHeader
              eyebrow="PER COACH"
              title="سهم اختصاصی هر مربی"
              description="فقط برای مربی‌ای که با پیش‌فرض فرق دارد پر کنید؛ بقیه را خالی بگذارید."
            />
            <div className="mt-4 overflow-x-auto">
              <Table>
                <TableHead>
                  <TableRow>
                    <TableCell header>مربی</TableCell>
                    <TableCell header>سهم باشگاه از شهریه‌ی کلاس</TableCell>
                    <TableCell header>سهم باشگاه از برنامه‌ها</TableCell>
                  </TableRow>
                </TableHead>
                <TableBody>
                  {coaches.map((c) => (
                    <TableRow key={c.id}>
                      <TableCell className="font-extrabold">{c.name}</TableCell>
                      <TableCell>
                        <CoachShareCell
                          type={c.classShareType}
                          value={c.classShareValue}
                          onType={setCoach(c.id, "classShareType")}
                          onValue={setCoach(c.id, "classShareValue")}
                          placeholder={`پیش‌فرض: ${classDefault}`}
                        />
                      </TableCell>
                      <TableCell>
                        <CoachShareCell
                          type={c.planShareType}
                          value={c.planShareValue}
                          onType={setCoach(c.id, "planShareType")}
                          onValue={setCoach(c.id, "planShareValue")}
                          placeholder={`پیش‌فرض: ${planDefault}`}
                        />
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              {coaches.length === 0 && (
                <p className="mt-3 text-sm font-bold text-[var(--text-muted)]">مربی‌ای ثبت نشده است.</p>
              )}
            </div>
          </Card>

          <div className="flex justify-end">
            <Button type="button" onClick={save} disabled={saving}>
              {saving ? "در حال ذخیره..." : "ذخیره‌ی همه"}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
