import React from "react";

export function Table({ children, className = "" }) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-surface">
      <table className={["w-full min-w-[640px] text-right text-sm", className].join(" ")}>{children}</table>
    </div>
  );
}
export function TableHead({ children }) { return <thead className="bg-surface-muted text-xs font-bold text-text-secondary">{children}</thead>; }
export function TableBody({ children }) { return <tbody className="divide-y divide-border-soft">{children}</tbody>; }
export function TableRow({ children, className = "" }) { return <tr className={["transition-colors hover:bg-background-soft", className].join(" ")}>{children}</tr>; }
export function TableCell({ children, header = false, className = "" }) {
  const Tag = header ? "th" : "td";
  return <Tag className={["px-4 py-3", header ? "font-bold text-text-secondary" : "text-text-secondary", className].join(" ")}>{children}</Tag>;
}
