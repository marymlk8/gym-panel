import React from "react";
import Link from "next/link";

export default function StatCard({ label, value, description, icon, href }) {
  const body = (
    <div className="relative flex items-center gap-4">
      {icon && (
        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)] transition-transform duration-500 [transition-timing-function:var(--ease-spring)] group-hover:rotate-6 group-hover:scale-110">
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <div className="text-xs font-semibold text-[var(--text-muted)]">{label}</div>
        <div className="t-num mt-0.5 text-2xl font-extrabold tracking-tight text-[var(--foreground)]">{value}</div>
        {description && <div className="mt-0.5 truncate text-[11px] text-[var(--text-muted)]">{description}</div>}
      </div>
    </div>
  );

  const base = "ui-card group relative block overflow-hidden p-4.5";
  const glow = (
    <span className="pointer-events-none absolute -left-8 -top-8 h-24 w-24 rounded-full bg-[var(--primary)]/10 blur-2xl transition-all duration-500 group-hover:scale-150" />
  );

  if (href) {
    return (
      <Link href={href} className={`${base} ui-card-interactive`}>
        {glow}
        {body}
      </Link>
    );
  }
  return (
    <div className={base}>
      {glow}
      {body}
    </div>
  );
}
