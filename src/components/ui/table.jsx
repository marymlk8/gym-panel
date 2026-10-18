import React from "react";

export function Table({ children, className = "" }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-[var(--glass-border)] bg-surface shadow-[var(--shadow-soft)]">
      <table className={["w-full min-w-[640px] text-right text-sm", className].join(" ")}>{children}</table>
    </div>
  );
}
export function TableHead({ children }) {
  return <thead className="bg-surface-muted/80 text-xs font-bold text-text-secondary backdrop-blur">{children}</thead>;
}
export function TableBody({ children }) {
  return <tbody className="divide-y divide-border-soft">{children}</tbody>;
}
export function TableRow({ children, className = "" }) {
  return (
    <tr className={["transition-colors duration-200 hover:bg-[var(--primary-soft)]/60", className].join(" ")}>{children}</tr>
  );
}
export function TableCell({ children, header = false, className = "" }) {
  const Tag = header ? "th" : "td";
  return (
    <Tag className={["px-4 py-3.5", header ? "font-bold text-text-secondary" : "text-text-secondary", className].join(" ")}>
      {children}
    </Tag>
  );
}
