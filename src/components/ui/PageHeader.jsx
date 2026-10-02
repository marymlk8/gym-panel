import React from "react";

export default function PageHeader({ title, description, actions, back }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && <div className="mb-2">{back}</div>}

        <h1
          style={{ color: "var(--foreground)" }}
          className="text-xl sm:text-2xl font-extrabold tracking-tight"
        >
          {title}
        </h1>

        {description && (
          <p
            style={{ color: "var(--text-muted)" }}
            className="mt-1 text-xs sm:text-sm leading-6"
          >
            {description}
          </p>
        )}
      </div>

      {actions && (
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {actions}
        </div>
      )}
    </div>
  );
}
