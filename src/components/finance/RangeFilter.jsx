"use client";

import { QUICK_RANGES } from "@/lib/financeUi";
import JalaliDateInput from "./JalaliDateInput";

// فیلتر بازه: دکمه‌های سریع + بازه‌ی دلخواه شمسی
export default function RangeFilter({ quick, onQuick, start, end, onStart, onEnd, hideAll = false }) {
  const items = hideAll ? QUICK_RANGES.filter(([id]) => id !== "all") : QUICK_RANGES;
  return (
    <div className="space-y-3">
      <div className="flex flex-wrap gap-2">
        {items.map(([id, label]) => {
          const active = quick === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => onQuick(id)}
              className={`rounded-xl border px-4 py-2 text-xs font-bold transition-colors ${
                active
                  ? "border-[var(--primary-800)] bg-[var(--primary-800)] text-white"
                  : "border-[var(--border-soft)] bg-[var(--surface)] text-[var(--text-muted)] hover:bg-[var(--surface-muted)]"
              }`}
            >
              {label}
            </button>
          );
        })}
      </div>

      {quick === "custom" && (
        <div className="grid grid-cols-1 gap-3 rounded-2xl bg-[var(--surface-muted)] p-4 sm:grid-cols-2">
          <label className="block">
            <span className="mb-2 block text-xs font-bold text-[var(--foreground)]">از تاریخ</span>
            <JalaliDateInput value={start} onChange={onStart} />
          </label>
          <label className="block">
            <span className="mb-2 block text-xs font-bold text-[var(--foreground)]">تا تاریخ</span>
            <JalaliDateInput value={end} onChange={onEnd} />
          </label>
        </div>
      )}
    </div>
  );
}
