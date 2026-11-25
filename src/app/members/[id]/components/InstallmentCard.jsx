"use client";

import React, { useState } from "react";
import { Wallet } from "lucide-react";
import { toPersianDigits, formatPersianNumber, formatPersianDate } from "@/lib/formatters";
import { getInstallmentState, INSTALLMENT_GRACE_DAYS } from "@/lib/installments";

const METHODS = [
  { value: "CASH", label: "نقدی" },
  { value: "POS", label: "کارتخوان (POS)" },
  { value: "ONLINE", label: "درگاه آنلاین / کارت به کارت" },
];

const STATE_TEXT = {
  PENDING: { label: "در انتظار سررسید", className: "bg-neutral-100 text-neutral-600" },
  OVERDUE: { label: `سررسید گذشته (${INSTALLMENT_GRACE_DAYS} روز مهلت)`, className: "bg-warning-50 text-warning-700" },
  BLOCKED: { label: "معوق؛ حضور و غیاب بسته است", className: "bg-danger-50 text-danger-700" },
};

// قسط دومِ پرداخت‌نشده‌ی شهریه‌های قسطی این شاگرد + ثبت پرداخت آن
export default function InstallmentCard({ plans = [] }) {
  const [openId, setOpenId] = useState(null);
  const [method, setMethod] = useState("CASH");
  const [note, setNote] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  if (plans.length === 0) return null;

  const pay = async (planId) => {
    try {
      setSaving(true);
      setError("");

      const res = await fetch(`/api/tuition-installments/${planId}/pay`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethod: method, note: note.trim() || null }),
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) throw new Error(data.error || "ثبت قسط دوم انجام نشد.");

      window.location.reload();
    } catch (e) {
      setError(e.message || "ثبت قسط دوم انجام نشد.");
    } finally {
      setSaving(false);
    }
  };

  const now = new Date();

  return (
    <section className="ui-card mt-4 p-5 text-right" dir="rtl">
      <div className="mb-3 flex items-center gap-2">
        <Wallet size={18} className="text-neutral-500" />
        <h3 className="text-sm font-bold text-neutral-800">قسط‌های پرداخت‌نشده</h3>
      </div>

      <div className="space-y-3">
        {plans.map((plan) => {
          const state = getInstallmentState({ status: "ACTIVE", dueDate: plan.dueDate }, now);
          const badge = STATE_TEXT[state] || STATE_TEXT.PENDING;
          const isOpen = openId === plan.id;

          return (
            <div key={plan.id} className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-neutral-800">{plan.classTitle}</p>
                  <p className="mt-1 text-xs text-neutral-500">
                    قسط دوم {formatPersianNumber(plan.secondAmount)} تومان از{" "}
                    {formatPersianNumber(plan.totalAmount)} · سررسید {formatPersianDate(plan.dueDate)}
                  </p>
                </div>

                <span className={`rounded-xl px-2.5 py-1 text-[11px] font-bold ${badge.className}`}>
                  {badge.label}
                </span>
              </div>

              {!isOpen ? (
                <button
                  type="button"
                  className="ui-btn mt-3 inline-flex h-8 items-center px-3 text-[11px]"
                  onClick={() => {
                    setOpenId(plan.id);
                    setError("");
                  }}
                >
                  ثبت قسط دوم
                </button>
              ) : (
                <div className="mt-3 space-y-3">
                  <select
                    value={method}
                    onChange={(e) => setMethod(e.target.value)}
                    disabled={saving}
                    className="ui-field w-full px-3 py-2.5 text-xs"
                  >
                    {METHODS.map((m) => (
                      <option key={m.value} value={m.value}>
                        {m.label}
                      </option>
                    ))}
                  </select>

                  <input
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    disabled={saving}
                    placeholder="توضیح (اختیاری)"
                    className="ui-field w-full px-3 py-2.5 text-xs"
                  />

                  {error && <p className="text-xs text-danger-700">{error}</p>}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => pay(plan.id)}
                      className="ui-btn inline-flex h-8 items-center px-3 text-[11px]"
                    >
                      {saving
                        ? "در حال ثبت..."
                        : `دریافت ${toPersianDigits(Number(plan.secondAmount).toLocaleString("en-US"))} تومان`}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setOpenId(null)}
                      className="ui-btn ui-btn-soft inline-flex h-8 items-center px-3 text-[11px]"
                    >
                      انصراف
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </section>
  );
}
