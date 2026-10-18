// number / eyebrow حفظ شده‌اند تا صفحات قدیمی نشکنند، ولی دیگر نمایش داده نمی‌شوند.
import React from "react";
import { renderIcon } from "./renderIcon";

export default function SectionHeader({ title, description, action, icon }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[var(--primary-soft)] text-[var(--primary)]">
            {renderIcon(icon, 19)}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="text-base font-bold tracking-tight text-[var(--foreground)] sm:text-lg">{title}</h2>
          {description && (
            <p className="mt-0.5 max-w-2xl text-xs leading-6 text-[var(--text-muted)] sm:text-sm">{description}</p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
