import React from "react";

export default function EmptyState({ icon, title, description, action }) {
  return (
    <div className="flex min-h-52 flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface px-6 py-10 text-center">
      {icon && (
        <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-50 text-brand-700">
          {icon}
        </div>
      )}
      <h3 className="text-sm font-extrabold text-text">{title}</h3>
      {description && <p className="mt-2 max-w-md text-xs leading-6 text-text-muted">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
