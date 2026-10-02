"use client";

import { Lock, Globe2 } from "lucide-react";
import { Badge } from "@/components/ui";
import { PLAN_VISIBILITY_OPTIONS } from "@/lib/plans/visibility";

/**
 * انتخاب سطح دسترسی برنامه هنگام ساخت/ویرایش:
 *   خصوصی: فقط برای شاگردان خودم
 *   عمومی: همه‌ی مربی‌ها می‌توانند برای شاگردان خودشان استفاده کنند
 */
export function VisibilityPicker({ value, onChange, disabled = false, className = "" }) {
  return (
    <div className={className} role="radiogroup" aria-label="سطح دسترسی برنامه">
      <div className="mb-2 text-sm font-extrabold text-foreground">
        این برنامه خصوصی باشد یا عمومی؟
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        {PLAN_VISIBILITY_OPTIONS.map((option) => {
          const selected = value === option.value;
          const Icon = option.value === "PUBLIC" ? Globe2 : Lock;

          return (
            <button
              key={option.value}
              type="button"
              role="radio"
              aria-checked={selected}
              disabled={disabled}
              onClick={() => onChange(option.value)}
              className={[
                "flex items-start gap-3 rounded-2xl border p-4 text-right transition",
                selected
                  ? "border-primary-700 bg-primary-50 ring-2 ring-primary-700/20"
                  : "border-border bg-surface hover:border-primary-700/40",
                disabled ? "cursor-not-allowed opacity-60" : "",
              ].join(" ")}
            >
              <span
                className={[
                  "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                  selected ? "bg-primary-800 text-white" : "bg-surface-muted text-muted-foreground",
                ].join(" ")}
              >
                <Icon size={18} />
              </span>

              <span className="min-w-0">
                <span className="block text-sm font-extrabold text-foreground">{option.label}</span>
                <span className="mt-1 block text-xs leading-6 text-muted-foreground">{option.hint}</span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** نشان کوچک «خصوصی / عمومی» برای لیست‌ها و صفحه‌ی جزئیات */
export function VisibilityBadge({ visibility }) {
  if (visibility === "PUBLIC") {
    return (
      <Badge variant="info">
        <Globe2 size={12} /> عمومی
      </Badge>
    );
  }

  return (
    <Badge variant="neutral">
      <Lock size={12} /> خصوصی
    </Badge>
  );
}
