"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Paperclip, Pencil, Plus, Receipt, Search, Trash2, X } from "lucide-react";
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
  EXPENSE_CATEGORY_OPTIONS,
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
  title: "",
  category: "OTHER",
  amount: "",
  expenseDate: todayJalali(),
  paymentMethod: "CASH",
  receiptUrl: "",
  note: "",
});

export default function ExpensesPage() {
  const formRef = useRef(null);
  const fileRef = useRef(null);

  const [expenses, setExpenses] = useState([]);
  const [meta, setMeta] = useState({ total: 0, totalAmount: 0, byCategory: [] });

  const [category, setCategory] = useState("");
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [quick, setQuick] = useState("thisMonth");
  const [start, setStart] = useState(() => rangeFor("thisMonth")[0].format("jYYYY/jMM/jDD"));
  const [end, setEnd] = useState(() => rangeFor("thisMonth")[1].format("jYYYY/jMM/jDD"));
  const [page, setPage] = useState(1);

  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const setField = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const setFieldEvent = (key) => (e) => setField(key)(e.target.value);

  const load = useCallback(async () => {
    setError("");
    try {
      const { params, error: rangeError } = buildRangeParams({ quick, start, end });
      if (rangeError) throw new Error(rangeError);
      if (category) params.set("category", category);
      if (search) params.set("q", search);
      params.set("page", String(page));
      params.set("pageSize", String(PAGE_SIZE));

      const res = await fetch(`/api/expenses?${params}`, { cache: "no-store" });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error || "خطا در دریافت هزینه‌ها.");

      setExpenses(data.expenses || []);
      setMeta({
        total: data.total || 0,
        totalAmount: data.totalAmount || 0,
        byCategory: data.byCategory || [],
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [quick, start, end, category, search, page]);

  useEffect(() => {
    void Promise.resolve().then(() => load());
  }, [load]);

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
    if (fileRef.current) fileRef.current.value = "";
  }

  function startEdit(item) {
    setForm({
      id: item.id,
      title: item.title,
      category: item.category,
      amount: String(item.amount),
      expenseDate: isoToJalali(item.expenseDate),
      paymentMethod: item.paymentMethod,
      receiptUrl: item.receiptUrl || "",
      note: item.note || "",
    });
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function uploadReceipt(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    setError("");
    try {
      const body = new FormData();
      body.append("file", file);
      body.append("type", "receipts");
      const res = await fetch("/api/upload", { method: "POST", body });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error || "آپلود تصویر انجام نشد.");
      setField("receiptUrl")(data.url);
    } catch (err) {
      setError(err.message);
      if (fileRef.current) fileRef.current.value = "";
    } finally {
      setUploading(false);
    }
  }

  async function submit(e) {
    e.preventDefault();
    if (saving) return;
    setError("");

    if (form.title.trim().length < 2) return setError("عنوان هزینه را وارد کنید.");
    if (!form.amount || Number(form.amount) <= 0) return setError("مبلغ را وارد کنید.");
    if (!parseJalali(form.expenseDate)) return setError("تاریخ هزینه نامعتبر است (مثال: ۱۴۰۵/۰۷/۱۲).");

    const editing = Boolean(form.id);
    const payload = {
      title: form.title.trim(),
      category: form.category,
      amount: form.amount,
      expenseDate: jalaliToIso(form.expenseDate),
      paymentMethod: form.paymentMethod,
      receiptUrl: form.receiptUrl || null,
      note: form.note,
    };

    setSaving(true);
    try {
      const res = await fetch(editing ? `/api/expenses/${form.id}` : "/api/expenses", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await readJson(res);
      if (!res.ok) throw new Error(data.error || "خطا در ثبت هزینه.");
      toast.success(editing ? "هزینه ویرایش شد." : "هزینه ثبت شد.");
      resetForm();
      setPage(1);
      await load();
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  async function remove(item) {
    if (!window.confirm(`هزینه «${item.title}» حذف شود؟`)) return;
    setError("");
    const res = await fetch(`/api/expenses/${item.id}`, { method: "DELETE" });
    const data = await readJson(res);
    if (!res.ok) return setError(data.error || "خطا در حذف.");
    toast.success("هزینه حذف شد.");
    if (form.id === item.id) resetForm();
    await load();
  }

  const totalPages = Math.max(1, Math.ceil(meta.total / PAGE_SIZE));
  const top = meta.byCategory[0];
  const maxCat = Math.max(...meta.byCategory.map((c) => c.amount), 1);

  return (
    <div dir="rtl" className="space-y-6">
      <PageHeader
        title="هزینه‌های باشگاه"
        description="اجاره، قبوض، تعمیرات، خرید تجهیزات و… را اینجا ثبت کنید تا در گزارش مالی کلی از سود کم شود. تسویه با مربیان را اینجا ثبت نکنید؛ برای آن صفحه‌ی «تسویه با مربیان» را به‌کار ببرید."
      />

      {error && <Alert variant="danger">{error}</Alert>}

      {/* فرم */}
      <div ref={formRef} className="scroll-mt-24">
        <Card>
          <SectionHeader
            title={form.id ? "ویرایش هزینه" : "ثبت هزینه‌ی جدید"}
            action={
              form.id ? (
                <Button size="sm" variant="ghost" icon={<X size={15} />} onClick={resetForm}>
                  انصراف از ویرایش
                </Button>
              ) : null
            }
          />
          <form onSubmit={submit} className="grid grid-cols-1 gap-4 md:grid-cols-6">
            <Field label="عنوان هزینه" required className="md:col-span-3">
              <Input
                value={form.title}
                onChange={setFieldEvent("title")}
                maxLength={150}
                placeholder="مثلاً تعویض سیم‌بکسل دستگاه کراس‌اور"
              />
            </Field>

            <Field label="دسته‌بندی" className="md:col-span-3">
              <Select value={form.category} onChange={setFieldEvent("category")} options={EXPENSE_CATEGORY_OPTIONS} />
            </Field>

            <Field
              label="مبلغ (تومان)"
              required
              className="md:col-span-2"
              hint={form.amount ? formatToman(form.amount) : undefined}
            >
              <MoneyInput value={form.amount} onChange={setField("amount")} />
            </Field>

            <Field label="تاریخ هزینه" required className="md:col-span-2">
              <JalaliDateInput value={form.expenseDate} onChange={setField("expenseDate")} />
            </Field>

            <Field label="روش پرداخت" className="md:col-span-2">
              <Select value={form.paymentMethod} onChange={setFieldEvent("paymentMethod")} options={OUTFLOW_METHOD_OPTIONS} />
            </Field>

            <Field label="تصویر فاکتور / رسید (اختیاری)" className="md:col-span-3" hint="فرمت‌های JPG، PNG، WebP — حداکثر ۵ مگابایت">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={uploadReceipt}
                  disabled={uploading}
                  className="block w-full text-xs text-[var(--text-muted)] file:ml-3 file:rounded-xl file:border-0 file:bg-[var(--surface-muted)] file:px-4 file:py-2.5 file:text-xs file:font-bold file:text-[var(--primary-800)]"
                />
                {uploading && <span className="text-xs font-bold text-[var(--text-muted)]">در حال آپلود...</span>}
                {form.receiptUrl && !uploading && (
                  <span className="flex items-center gap-2">
                    <a
                      href={form.receiptUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-bold text-[var(--primary-800)] underline"
                    >
                      <Paperclip size={13} /> مشاهده‌ی فاکتور
                    </a>
                    <button
                      type="button"
                      onClick={() => {
                        setField("receiptUrl")("");
                        if (fileRef.current) fileRef.current.value = "";
                      }}
                      className="text-xs font-bold text-rose-500"
                    >
                      حذف
                    </button>
                  </span>
                )}
              </div>
            </Field>

            <Field label="توضیحات (اختیاری)" className="md:col-span-3">
              <Textarea value={form.note} onChange={setFieldEvent("note")} maxLength={500} />
            </Field>

            <div className="md:col-span-6">
              <Button
                type="submit"
                loading={saving}
                disabled={uploading}
                icon={form.id ? <Pencil size={16} /> : <Plus size={17} />}
              >
                {form.id ? "ذخیره‌ی تغییرات" : "ثبت هزینه"}
              </Button>
            </div>
          </form>
        </Card>
      </div>

      {/* فیلترها */}
      <Card>
        <SectionHeader title="فیلتر هزینه‌ها" />
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <Field label="دسته‌بندی">
              <Select
                value={category}
                onChange={(e) => {
                  setCategory(e.target.value);
                  setPage(1);
                }}
                options={EXPENSE_CATEGORY_OPTIONS}
                empty="همه‌ی دسته‌ها"
              />
            </Field>
            <Field label="جستجو در عنوان">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setSearch(searchInput.trim());
                  setPage(1);
                }}
                className="flex gap-2"
              >
                <Input value={searchInput} onChange={(e) => setSearchInput(e.target.value)} placeholder="مثلاً قبض برق" />
                <Button type="submit" variant="secondary" icon={<Search size={16} />}>
                  جستجو
                </Button>
              </form>
            </Field>
          </div>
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
      </Card>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <StatCard
          icon={<Receipt size={20} />}
          label="مجموع هزینه‌ها"
          value={formatPersianNumber(meta.totalAmount)}
          description="تومان — با فیلترهای فعلی"
        />
        <StatCard icon={<Receipt size={20} />} label="تعداد هزینه" value={formatPersianNumber(meta.total)} description="مورد" />
        <StatCard
          icon={<Receipt size={20} />}
          label="بیشترین دسته"
          value={top ? top.label.split(" (")[0] : "—"}
          description={top ? `${formatPersianNumber(top.amount)} تومان` : undefined}
        />
      </div>

      {meta.byCategory.length > 0 && (
        <Card>
          <SectionHeader title="هزینه به تفکیک دسته" />
          <div className="space-y-4">
            {meta.byCategory.map((c) => (
              <div key={c.category}>
                <div className="mb-1.5 flex justify-between gap-3 text-xs font-bold text-[var(--foreground)]">
                  <span className="truncate">{c.label}</span>
                  <span className="t-num shrink-0">
                    {formatPersianNumber(c.amount)} تومان · {formatPersianNumber(c.count)} مورد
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
        </Card>
      )}

      {/* لیست */}
      <Card>
        <SectionHeader title="لیست هزینه‌ها" />
        {loading ? (
          <p className="py-8 text-center text-sm font-bold text-[var(--text-muted)]">در حال دریافت...</p>
        ) : expenses.length === 0 ? (
          <EmptyState icon={Receipt} title="هزینه‌ای پیدا نشد." description="بازه‌ی زمانی یا فیلترها را تغییر دهید یا اولین هزینه را ثبت کنید." />
        ) : (
          <>
            <Table>
              <TableHead>
                <TableRow>
                  <TableCell header>تاریخ</TableCell>
                  <TableCell header>عنوان</TableCell>
                  <TableCell header>دسته</TableCell>
                  <TableCell header>مبلغ</TableCell>
                  <TableCell header>روش</TableCell>
                  <TableCell header>فاکتور</TableCell>
                  <TableCell header>عملیات</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {expenses.map((item) => (
                  <TableRow key={item.id}>
                    <TableCell>{formatPersianDate(item.expenseDate)}</TableCell>
                    <TableCell>
                      <div className="font-extrabold text-[var(--foreground)]">{item.title}</div>
                      {item.note && <div className="mt-0.5 line-clamp-1 max-w-[260px] text-[11px]">{item.note}</div>}
                    </TableCell>
                    <TableCell>
                      <Badge variant="brand">{item.categoryLabel.split(" (")[0]}</Badge>
                    </TableCell>
                    <TableCell>
                      <span className="t-num font-extrabold text-[var(--foreground)]">{formatPersianNumber(item.amount)}</span>{" "}
                      <span className="text-[11px] text-[var(--text-muted)]">تومان</span>
                    </TableCell>
                    <TableCell>
                      <Badge variant="neutral">{item.paymentMethodLabel}</Badge>
                    </TableCell>
                    <TableCell>
                      {item.receiptUrl ? (
                        <a
                          href={item.receiptUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs font-bold text-[var(--primary-800)] underline"
                        >
                          <Paperclip size={13} /> مشاهده
                        </a>
                      ) : (
                        "—"
                      )}
                    </TableCell>
                    <TableCell>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(item)}
                          aria-label="ویرایش هزینه"
                          className="rounded-xl border border-[var(--border-soft)] p-1.5 text-[var(--foreground)] transition-colors hover:bg-[var(--surface-muted)]"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          onClick={() => remove(item)}
                          aria-label="حذف هزینه"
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
