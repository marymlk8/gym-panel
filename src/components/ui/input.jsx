import React from "react";

const base =
  "w-full h-11 rounded-xl border bg-surface px-4 text-sm text-text outline-none transition placeholder:text-text-muted/60 focus:border-brand-500 focus:ring-4 focus:ring-brand-100 disabled:bg-surface-muted disabled:text-text-disabled";

export function Input({ error = false, className = "", ...props }) {
  return (
    <input
      className={[
        base,
        error ? "border-danger focus:border-danger focus:ring-danger-soft" : "border-border",
        className,
      ].join(" ")}
      {...props}
    />
  );
}

export function Textarea({ error = false, className = "", ...props }) {
  return (
    <textarea
      className={[
        "w-full min-h-28 rounded-xl border bg-surface px-4 py-3 text-sm text-text outline-none transition placeholder:text-text-muted/60 focus:border-brand-500 focus:ring-4 focus:ring-brand-100 disabled:bg-surface-muted disabled:text-text-disabled",
        error ? "border-danger focus:border-danger focus:ring-danger-soft" : "border-border",
        className,
      ].join(" ")}
      {...props}
    />
  );
}

export function Select({ error = false, className = "", children, ...props }) {
  return (
    <select
      className={[
        base,
        "appearance-none",
        error ? "border-danger focus:border-danger focus:ring-danger-soft" : "border-border",
        className,
      ].join(" ")}
      {...props}
    >
      {children}
    </select>
  );
}
