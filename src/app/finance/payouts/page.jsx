"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Banknote, Pencil, Plus, Trash2, Wallet, X } from "lucide-react";
import {
  Alert,
  Badge,
  Button,
  Card,
  EmptyState,
  Field,
  Input,
  PageHeader,
  SectionHeader,
  Select,
  StatCard,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
  Textarea,
} from "@/components/ui";
import { toast } from "@/components/ui/ToastProvider";
import { formatPersianDate, formatPersianNumber, formatToman } from "@/lib/formatters";
import {
  OUTFLOW_METHOD_OPTIONS,
  buildRangeParams,
  isoToJalali,
  jalaliToIso,
  parseJalali,
  rangeFor,
  readJson,
  todayJalali,
} from "@/lib/financeUi";
import MoneyInput from "@/components/finance/MoneyInput";
import JalaliDateInput from "@/components/finance/JalaliDateInput";
import RangeFilter from "@/components/finance/RangeFilter";

const PAGE_SIZE = 20;

const emptyForm = () => ({
  id: null,
  coachId: "",
  amount: "",
  paidAt: todayJalali(),
  paymentMethod: "CASH",
  referenceCode: "",
  note: "",
});

const BALANCE_BADGE = {
  OWED: { variant: "warning", label: "طلب مربی" },
  SETTLED: { variant: "success", label: "تسویه" },
  OVERPAID: { variant: "danger", label: "بیش‌پرداخت" },
};

const coachLabel = (c) => `${c.firstname || ""} ${c.lastname || ""}`.trim() || "بدون نام";

export default function CoachPayoutsPage() {
  const formRef = useRef(null);

  const [coaches, setCoaches] = useState([]);
  const [balances, setBalances] = useState([]);
  const [totals, setTotals] = useState({ earned: 0, paid: 0, balance: 0, owed: 0, overpaid: 0 });
  const [payouts, setPayouts] = useState([]);
  const [listMeta, setListMeta] = useState({ total: 0, totalAmount: 0 });

  const [filterCoach, setFilterCoach] = useState("");
  const [quick, setQuick] = useState("all");
  const [start, setStart] = useState(() => rangeFor("thisMonth")[0].format("jYYYY/jMM/jDD"));
  const [end, setEnd] = useState(() => rangeFor("thisMonth")[1].format("jYYYY/jMM/jDD"));
  const [page, setPage] = useState(1);

  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const setField = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const setFieldEvent = (key) => (e) => setField(key)(e.target.value);

  // ---------- دریافت داده ----------
  const loadBalances = useCallback(async () => {
    const res = await fetch("/api/coach-payouts/balances", { cache: "no-store" });
    const data = await readJson(res);
    if (!res.ok) throw new Error(data.error || "خطا در دریافت مانده‌ی مربیان.");
    setBalances(data.balances || []);
    setTotals(data.totals || {});
  }, []);

  const loadPayouts = useCallback(async () => {
    const { params, error: rangeError } = buildRangeParams({ quick, start, end });
    if (rangeError) throw new Error(rangeError);
    if (filterCoach) params.set("coachId", filterCoach);
    params.set("page", String(page));
    params.set("pageSize", String(PAGE_SIZE));

    const res = await fetch(`/api/coach-payouts?${params}`, { cache: "no-store" });
    const data = await readJson(res);
    if (!res.ok) throw new Error(data.error || "خطا در دریافت تسویه‌حساب‌ها.");
    setPayouts(data.payouts || []);
    setListMeta({ total: data.total || 0, totalAmount: data.totalAmount || 0 });
  }, [quick, start, end, filterCoach, page]);

  const reloadAll = useCallback(async () => {
    setError("");
    try {
      await Promise.all([loadBalances(), loadPayouts()]);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [loadBalances, loadPayouts]);

  useEffect(() => {
    let active = true;
    fetch("/api/coaches", { cache: "no-store" })
      .then(async (res) => {
        const data = await readJson(res);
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

  useEffect(() => {
    void Promise.resolve().then(() => reloadAll());
  }, [reloadAll]);

  // ---------- فرم ----------
  function chooseQuick(id) {
    setQuick(id);
    setPage(1);
    const r = rangeFor(id);
    if (r) {
      setStart(r[0].format("jYYYY/jMM/jDD"));
      setEnd(r[1].format("jYYYY/jMM/jDD"));
    }
  }

  function resetForm() {
    setForm(emptyForm());
    setError("");
  }

  function prefillFor(row) {
    setForm({ ...emptyForm(), coachId: String(row.coachId), amount: row.balance > 0 ? String(row.balance) : "" });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  function startEdit(item) {
    setForm({
      id: item.id,
      coachId: String(item.coachId),
      amount: String(item.amount),
      paidAt: isoToJalali(item.paidAt),
      paymentMethod: item.paymentMethod,
      referenceCode: item.referenceCode || "",
      note: item.note || "",
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function submit(e) {
    e.preventDefault();
    if (saving) return;
    setError("");

    if (!form.coachId) return setError("مربی را انتخاب کنید.");
    if (!form.amount || Number(form.amount) <= 0) return setError("مبلغ را وارد کنید.");
    if (!parseJalali(form.paidAt)) return setError("تاریخ پرداخت نامعتبر است (مثال: ۱۴۰۵/۰۷/۱۲).");

    const editing = Boolean(form.id);
    const payload = {
      amount: form.amount,
      paidAt: jalaliToIso(form.paidAt),
      paymentMethod: form.paymentMethod,
      referenceCode: form.referenceCode,
      note: form.note,
      ...(editing ? {} : { coachId: Number(form.coachId) }),
    };

    setSaving(true);
    try {
      let confirmOverpay = false;
      for (let attempt = 0; attempt < 2; attempt++) {
        const res = await fetch(editing ? `/api/coach-payouts/${form.id}` : "/api/coach-payouts", {
          method: editing ? "PATCH" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, ...(confirmOverpay ? { confirmOverpay: true } : {}) }),
        });
        const data = await readJson(res);

        if (res.status === 409 && data.code === "OVERPAY" && !confirmOverpay) {
          const ok = window.confirm(
            `${data.error}\nمانده‌ی طلب مربی: ${formatToman(Math.max(data.balance || 0, 0))}\nبا این حال پرداخت ثبت شود؟`
          );
          if (!ok) return;
          confirmOverpay = true;
          continue;
        }

        if (!res.ok) throw new Error(data.error || "خطا در ثبت تسویه‌حساب.");
        toast.success(editing ? "تسویه‌حساب ویرایش شد." : "تسویه‌حساب ثبت شد.");
        resetForm();
        setPage(1);
        await reloadAll();
        return;
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(item) {
    if (!window.confirm(`پرداخت ${formatToman(item.amount)} به ${item.coachName} حذف شود؟\nمانده‌ی مربی دوباره حساب می‌شود.`)) return;
    setError("");
    const res = await fetch(`/api/coach-payouts/${item.id}`, { method: "DELETE" });
    const data = await readJson(res);
    if (!res.ok) return setError(data.error || "خطا در حذف.");
    toast.success("تسویه‌حساب حذف شد.");
    if (form.id === item.id) resetForm();
    await reloadAll();
  }

  const selectedBalance = balances.find((b) => String(b.coachId) === String(form.coachId));
  const totalPages = Math.max(1, Math.ceil(listMeta.total / PAGE_SIZE));
  const coachOptions = coaches.map((c) => [c.id, coachLabel(c)]);

  return (
    <div dir="rtl" className="space-y-6">
      <PageHeader
        title="تسویه با مربیان"
        description="سهم هر مربی از شهریه‌ها خودکار حساب می‌شود؛ پرداخت‌هایی که به مربی می‌کنید را اینجا ثبت کنید تا مانده‌ی حساب او دقیق بماند."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={<Wallet size={20} />}
          label="مجموع سهم مربیان"
          value={formatPersianNumber(totals.earned || 0)}
          description="تومان — از ابتدا تا امروز"
        />
        <StatCard
          icon={<Banknote size={20} />}
          label="پرداخت‌شده به مربیان"
          value={formatPersianNumber(totals.paid || 0)}
          description="تومان"
        />
        <StatCard
          icon={<Wallet size={20} />}
          label="بدهی باشگاه به مربیان"
          value={formatPersianNumber(totals.owed || 0)}
          description={totals.overpaid > 0 ? `بیش‌پرداخت: ${formatPersianNumber(totals.overpaid)} تومان` : "تومان — مانده‌ی تسویه‌نشده"}
        />
      </div>

      {/* مانده‌ی مربیان */}
      <Card>
        <SectionHeader
          title="مانده‌ی حساب مربیان"
          description="مانده = جمع سهم مربی از شهریه‌های ثبت‌شده − جمع تسویه‌های انجام‌شده."
        />
        {loading ? (
          <p className="py-8 text-center text-sm font-bold text-[var(--text-muted)]">در حال دریافت...</p>
        ) : balances.length === 0 ? (
          <EmptyState icon={Wallet} title="مربی‌ای ثبت نشده است." />
        ) : (
          <Table>
            <TableHead>
              <TableRow>
                <TableCell header>مربی</TableCell>
                <TableCell header>سهم مربی</TableCell>
                <TableCell header>پرداخت‌شده</TableCell>
                <TableCell header>مانده</TableCell>
                <TableCell header>آخرین تسویه</TableCell>
                <TableCell header>وضعیت</TableCell>
                <TableCell header>عملیات</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {balances.map((row) => {
                const badge = BALANCE_BADGE[row.status];
                return (
                  <TableRow key={row.coachId}>
                    <TableCell>
                      <span className="font-extrabold text-[var(--foreground)]">{row.coachName}</span>
                    </TableCell>
                    <TableCell>{formatPersianNumber(row.earned)}</TableCell>
                    <TableCell>{formatPersianNumber(row.paid)}</TableCell>
                    <TableCell>
                      <span className="t-num font-extrabold text-[var(--foreground)]">
                        {formatPersianNumber(row.balance)}
                      </span>
                    </TableCell>
                    <TableCell>{row.lastPayoutAt ? formatPersianDate(row.lastPayoutAt) : "—"}</TableCell>
                    <TableCell>
                      <Badge variant={badge.variant}>{badge.label}</Badge>
                    </TableCell>
                    <TableCell>
                      <Button size="sm" variant="soft" onClick={() => prefillFor(row)}>
                        ثبت تسویه
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      {/* فرم ثبت/ویرایش */}
      <div ref={formRef} className="scroll-mt-24">
        <Card>
          <SectionHeader
            title={form.id ? "ویرایش تسویه‌حساب" : "ثبت تسویه‌حساب جدید"}
            action={
              form.id ? (
                <Button size="sm" variant="ghost" icon={<X size={15} />} onClick={resetForm}>
                  انصراف از ویرایش
                </Button>
              ) : null
            }
          />
          <form onSubmit={submit} className="grid grid-cols-1 gap-4 md:grid-cols-6">
            <Field label="مربی" required className="md:col-span-2">
              <Select
                value={form.coachId}
                onChange={setFieldEvent("coachId")}
                options={coachOptions}
                empty="انتخاب مربی..."
                disabled={Boolean(form.id)}
              />
            </Field>

            <Field
              label="مبلغ (تومان)"
              required
              className="md:col-span-2"
              hint={
                form.amount
                  ? formatToman(form.amount)
                  : selectedBalance && selectedBalance.balance > 0
                    ? `مانده‌ی طلب این مربی: ${formatToman(selectedBalance.balance)}`
                    : undefined
              }
            >
              <MoneyInput value={form.amount} onChange={setField("amount")} />
            </Field>

            <Field label="تاریخ پرداخت" required className="md:col-span-2">
              <JalaliDateInput value={form.paidAt} onChange={setField("paidAt")} />
            </Field>

            <Field label="روش پرداخت" className="md:col-span-2">
              <Select value={form.paymentMethod} onChange={setFieldEvent("paymentMethod")} options={OUTFLOW_METHOD_OPTIONS} />
            </Field>

            <Field label="شماره پیگیری / شبا (اختیاری)" className="md:col-span-4">
              <Input dir="ltr" value={form.referenceCode} onChange={setFieldEvent("referenceCode")} maxLength={100} />
            </Field>

            <Field label="توضیحات (اختیاری)" className="md:col-span-6">
              <Textarea
                value={form.note}
                onChange={setFieldEvent("note")}
                maxLength={500}
                placeholder="مثلاً تسویه‌ی کامل شهریه‌های مهر ماه"
              />
            </Field>

            <div className="md:col-span-6">
              <Button type="submit" loading={saving} icon={form.id ? <Pencil size={16} /> : <Plus size={17} />}>
                {form.id ? "ذخیره‌ی تغییرات" : "ثبت تسویه‌حساب"}
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* تاریخچه */}
      <Card>
        <SectionHeader
          title="تاریخچه‌ی تسویه‌ها"
          description={`${formatPersianNumber(listMeta.total)} پرداخت · مجموع: ${formatToman(listMeta.totalAmount)}`}
        />

        <div className="mb-5 space-y-4">
          <Field label="مربی" className="max-w-xs">
            <Select
              value={filterCoach}
              onChange={(e) => {
                setFilterCoach(e.target.value);
                setPage(1);
              }}
              options={coachOptions}
              empty="همه مربیان"
            />
          </Field>
          <RangeFilter
            quick={quick}
            onQuick={chooseQuick}
            start={start}
            end={end}
            onStart={(v) => {
              setStart(v);
              setPage(1);
            }}
            onEnd={(v) => {
              setEnd(v);
              setPage(1);
            }}
          />
        </div>

        {payouts.length === 0 ? (
          <EmptyState icon={Banknote} title="تسویه‌ای پیدا نشد." description="فیلترها را تغییر دهید یا اولین تسویه را ثبت کنید." />
        ) : (
          <>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell header>تاریخ</TableCell>
                  <TableCell header>مربی</TableCell>
                  <TableCell header>مبلغ</TableCell>
                  <TableCell header>روش</TableCell>
                  <TableCell header>شماره پیگیری</TableCell>
                  <TableCell header>توضیحات</TableCell>
                  <TableCell header>عملیات</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {payouts.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{formatPersianDate(item.paidAt)}</TableCell>
                    <TableCell>
                      <span className="font-extrabold text-[var(--foreground)]">{item.coachName}</span>
                    </TableCell>
                    <TableCell>
                      <span className="t-num font-extrabold text-[var(--foreground)]">
                        {formatPersianNumber(item.amount)}
                      </span>{" "}
                      <span className="text-[11px] text-[var(--text-muted)]">تومان</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="neutral">{item.paymentMethodLabel}</Badge>
                    </TableCell>
                    <TableCell>
                      {item.referenceCode ? <span dir="ltr">{item.referenceCode}</span> : "—"}
                    </TableCell>
                    <TableCell>
                      <span className="line-clamp-2 max-w-[220px] text-xs">{item.note || "—"}</span>
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          aria-label="ویرایش تسویه"
                          className="rounded-xl border border-[var(--border-soft)] p-1.5 text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(item)}
                          aria-label="حذف تسویه"
                          className="rounded-xl border border-rose-500/20 p-1.5 text-rose-500 transition-colors hover:bg-rose-500/10"
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>

            {totalPages > 1 && (
              <div className="mt-5 flex items-center justify-center gap-3">
                <Button size="sm" variant="secondary" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
                  قبلی
                </Button>
                <span className="text-xs font-bold text-[var(--text-muted)]">
                  صفحه {formatPersianNumber(page)} از {formatPersianNumber(totalPages)}
                </span>
                <Button size="sm" variant="secondary" disabled={page >= totalPages} onClick={() => setPage((p) => p + 1)}>
                  بعدی
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
}
