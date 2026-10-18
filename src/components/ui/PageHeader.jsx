import React from "react";

export default function PageHeader({ title, description, actions, back }) {
  return (
    <div className="anim-in mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {back && <div className="mb-2">{back}</div>}

        <div className="flex items-center gap-3">
          <span className="hidden h-8 w-1.5 rounded-full bg-[image:var(--grad-brand)] sm:block" />
          <h1 className="text-xl font-extrabold tracking-tight text-[var(--foreground)] sm:text-2xl">{title}</h1>
        </div>

        {description && (
          <p className="mt-1.5 text-xs leading-6 text-[var(--text-muted)] sm:mr-[1.125rem] sm:text-sm">{description}</p>
        )}
      </div>

      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}
