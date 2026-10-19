import React from "react";

const variants = {
  brand: "bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary-border)]",
  accent: "bg-[image:var(--grad-primary)] text-[var(--on-primary)] shadow-xs",
  premium: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20",
  success: "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20",
  warning: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20",
  danger: "bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20",
  info: "bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20",
  neutral: "bg-[var(--surface-muted)] text-[var(--text-muted)] border border-[var(--border-soft)]",
};

export default function Badge({ variant = "neutral", dot = false, children, className = "" }) {
  return (
    <span
      className={[
        "inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-[11px] font-bold tracking-tight transition-colors select-none",
        variants[variant] || variants.neutral,
        className,
      ].join(" ")}
    >
      {dot && (
        <span className="relative flex h-1.5 w-1.5 shrink-0" aria-hidden="true">
          <span className="absolute inset-0 rounded-full bg-current opacity-60" style={{ animation: "ring-ping 1.8s ease-out infinite" }} />
          <span className="relative h-1.5 w-1.5 rounded-full bg-current" />
        </span>
      )}
      <span>{children}</span>
    </span>
  );
}
