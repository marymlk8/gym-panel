import React from "react";
import Link from "next/link";

export default function StatCard({ label, value, description, icon, href }) {
  const body = (
    <div className="flex items-center gap-3.5">
      {icon && (
        <div
          style={{
            backgroundColor: "var(--surface-muted)",
            color: "var(--primary-800)",
          }}
          className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl shadow-xs"
        >
          {icon}
        </div>
      )}
      <div className="min-w-0">
        <div
          style={{ color: "var(--text-muted)" }}
          className="text-xs font-semibold"
        >
          {label}
        </div>
        <div
          style={{ color: "var(--foreground)" }}
          className="t-num mt-0.5 text-2xl font-extrabold tracking-tight"
        >
          {value}
        </div>
        {description && (
          <div
            style={{ color: "var(--text-muted)" }}
            className="mt-0.5 truncate text-[11px]"
          >
            {description}
          </div>
        )}
      </div>
    </div>
  );

  const cardStyle = {
    backgroundColor: "var(--surface)",
    borderColor: "var(--border-soft)",
  };

  const baseClassName =
    "block rounded-2xl border p-4.5 transition-all duration-150 shadow-xs";

  if (href) {
    return (
      <Link
        href={href}
        style={cardStyle}
        className={`${baseClassName} hover:border-[var(--primary-800)] hover:shadow-sm`}
      >
        {body}
      </Link>
    );
  }

  return (
    <div style={cardStyle} className={baseClassName}>
      {body}
    </div>
  );
}
