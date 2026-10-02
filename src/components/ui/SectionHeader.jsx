// number / eyebrow حفظ شده‌اند تا صفحات قدیمی نشکنند، ولی دیگر نمایش داده نمی‌شوند.
import React from "react";
import { renderIcon } from "./renderIcon";

export default function SectionHeader({ title, description, action, icon }) {
  return (
    <div className="mb-5 flex items-start justify-between gap-4">
      <div className="flex min-w-0 items-start gap-3">
        {icon && (
          <span
            style={{
              backgroundColor: "var(--surface-muted)",
              color: "var(--primary-800)",
            }}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl shadow-xs"
          >
            {renderIcon(icon, 19)}
          </span>
        )}
        <div className="min-w-0">
          <h2
            style={{ color: "var(--foreground)" }}
            className="text-base sm:text-lg font-bold tracking-tight"
          >
            {title}
          </h2>
          {description && (
            <p
              style={{ color: "var(--text-muted)" }}
              className="mt-0.5 max-w-2xl text-xs sm:text-sm leading-6"
            >
              {description}
            </p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
