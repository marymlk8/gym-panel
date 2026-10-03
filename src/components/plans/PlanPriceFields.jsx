"use client";

import { Gift, Tag } from "lucide-react";

/**
 * قیمت برنامه:
 * رایگان | پولی با قیمت مشخص
 * قیمت خالی یعنی هنوز قیمت‌گذاری نشده و برنامه قابل فروش نیست.
 *
 * value: { isFree: boolean, price: string }
 */
export function PlanPriceFields({
  value,
  onChange,
  disabled = false,
  className = "",
}) {
  const isFree = Boolean(value?.isFree);
  const price = value?.price ?? "";

  const options = [
    {
      key: "paid",
      label: "پولی",
      hint: "برای فروش، قیمت را وارد کنید.",
      icon: Tag,
      selected: !isFree,
    },
    {
      key: "free",
      label: "رایگان",
      hint: "بدون هزینه؛ مبلغ فروش ۰ ثبت می‌شود.",
      icon: Gift,
      selected: isFree,
    },
  ];

  return (
    <div className={className} role="group" aria-label="قیمت برنامه">
      <div className="mb-2 text-sm font-extrabold text-foreground">
        قیمت برنامه
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {options.map((option) => {
          const Icon = option.icon;

          return (
            <button
              key={option.key}
              type="button"
              disabled={disabled}
              aria-pressed={option.selected}
              onClick={() =>
                onChange({
                  isFree: option.key === "free",
                  price: option.key === "free" ? "" : price,
                })
              }
              className={[
                "flex items-start gap-3 rounded-2xl border p-4 text-right transition",
                option.selected
                  ? "border-primary-700 bg-primary-50 ring-2 ring-primary-700/20"
                  : "border-border bg-surface hover:border-primary-700/40",
                disabled ? "cursor-not-allowed opacity-60" : "",
              ].join(" ")}
            >
              <span
                className={[
                  "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                  option.selected
                    ? "bg-primary-800 text-white"
                    : "bg-surface-muted text-muted-foreground",
                ].join(" ")}
              >
                <Icon size={18} />
              </span>

              <span className="min-w-0">
                <span className="block text-sm font-extrabold text-foreground">
                  {option.label}
                </span>
                <span className="mt-1 block text-xs leading-6 text-muted-foreground">
                  {option.hint}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {!isFree && (
        <label className="mt-3 block">
          <span className="mb-1.5 block text-xs font-bold text-muted-foreground">
            قیمت (تومان)
          </span>

          <input
            dir="ltr"
            inputMode="numeric"
            value={price}
            disabled={disabled}
            onChange={(e) =>
              onChange({
                isFree: false,
                price: e.target.value,
              })
            }
            placeholder="مثلاً 1500000"
            className="w-full rounded-2xl border border-border bg-surface px-3 py-2.5 text-sm font-bold outline-none transition focus:border-primary-700 focus:ring-2 focus:ring-primary-700/15 disabled:opacity-60"
          />

          <span className="mt-1 block text-[11px] font-medium text-muted-foreground">
            اگر قیمت را خالی بگذارید، برنامه تا زمان قیمت‌گذاری قابل فروش نیست.
          </span>
        </label>
      )}
    </div>
  );
}

export function planPriceFromRecord(plan) {
  const raw = plan?.price;

  return {
    isFree: Boolean(plan?.isFree),
    price:
      raw === null || raw === undefined || raw === ""
        ? ""
        : String(Math.round(Number(raw))),
  };
}

export function planPricePayload(value) {
  return value?.isFree
    ? { isFree: true, price: null }
    : {
        isFree: false,
        price:
          String(value?.price ?? "").trim() === ""
            ? null
            : value.price,
      };
}
