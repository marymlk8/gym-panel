"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { Check, Palette } from "lucide-react";
import { THEMES, DEFAULT_THEME, applyTheme, getStoredTheme, subscribeToTheme } from "@/lib/themes";

/* دکمه‌ی پالت رنگ در هدر: با یک کلیک لیست تم‌ها باز می‌شود */
export default function HeaderThemePicker() {
  const active = useSyncExternalStore(subscribeToTheme, getStoredTheme, () => DEFAULT_THEME);
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e) => wrapRef.current && !wrapRef.current.contains(e.target) && setOpen(false);
    const onKey = (e) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={wrapRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label="تغییر پالت رنگ"
        aria-expanded={open}
        title="پالت رنگ"
        className={`flex h-10 w-10 items-center justify-center rounded-2xl border border-[var(--glass-border)] transition-all duration-300 hover:scale-105 active:scale-95 ${
          open
            ? "bg-[var(--primary-soft)] text-[var(--primary)] border-[var(--primary-border)]"
            : "bg-[var(--surface)] text-[var(--text-muted)] hover:text-[var(--primary)]"
        }`}
      >
        <Palette size={18} strokeWidth={2} />
      </button>

      {open && (
        <div
          role="menu"
          dir="rtl"
          className="anim-pop absolute left-0 top-12 z-50 w-64 origin-top-left rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-2 shadow-[var(--shadow-card-hover)]"
        >
          <p className="px-2.5 pb-1.5 pt-1 text-[11px] font-bold text-[var(--text-muted)]">رنگ‌بندی پنل</p>

          {THEMES.map((t) => {
            const selected = active === t.id;
            return (
              <button
                key={t.id}
                type="button"
                role="menuitemradio"
                aria-checked={selected}
                onClick={() => {
                  applyTheme(t.id);
                  setOpen(false);
                }}
                className={`flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-right transition-colors ${
                  selected ? "bg-[var(--primary-soft)]" : "hover:bg-[var(--surface-muted)]"
                }`}
              >
                {/* پیش‌نمایش: پس‌زمینه + رنگ اصلی + رنگ دوم */}
                <span
                  className="relative flex h-9 w-12 shrink-0 items-center justify-center gap-1 rounded-lg border border-black/5"
                  style={{ backgroundColor: t.bg }}
                >
                  <span className="h-4 w-4 rounded-full" style={{ backgroundColor: t.accent }} />
                  <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: t.badge }} />
                </span>

                <span className="min-w-0 flex-1 truncate text-xs font-bold text-[var(--foreground)]">{t.name}</span>

                {selected && <Check size={16} className="shrink-0 text-[var(--primary)]" strokeWidth={2.6} />}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
