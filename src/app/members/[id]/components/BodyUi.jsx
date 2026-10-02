import Link from "next/link";

/* اجزای مشترک تب «بدن و تغذیه» */

export function Card({ icon: Icon, title, subtitle, action, children }) {
  return (
    <section className="ui-card p-5">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {Icon && (
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
              <Icon size={18} />
            </span>
          )}
          <div>
            <h2 className="t-section-title">{title}</h2>
            {subtitle && <p className="text-[11px] font-medium text-neutral-400">{subtitle}</p>}
          </div>
        </div>
        {action}
      </div>
      {children}
    </section>
  );
}

export function Metric({ icon: Icon, label, value, unit, hint, children }) {
  const has = value != null && value !== "";
  return (
    <div className="flex items-center gap-3 rounded-2xl border border-neutral-100 bg-neutral-50/60 px-4 py-3.5">
      {Icon && (
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white text-primary-600 shadow-sm ring-1 ring-neutral-100">
          <Icon size={18} />
        </span>
      )}
      <div className="min-w-0">
        <div className="text-[11px] font-semibold text-neutral-400">{label}</div>
        <div className="mt-0.5 flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
          <span className="t-num text-lg font-extrabold text-neutral-900">{has ? value : "—"}</span>
          {has && unit && <span className="text-[11px] font-bold text-neutral-500">{unit}</span>}
          {children}
        </div>
        {hint && <div className="mt-0.5 text-[10px] font-medium text-neutral-400">{hint}</div>}
      </div>
    </div>
  );
}

export function SmallLink({ href, children, primary = false }) {
  return (
    <Link
      href={href}
      className={
        primary
          ? "inline-flex items-center gap-1 rounded-xl bg-primary-50 px-3 py-2 text-xs font-bold text-primary-800 transition-colors hover:bg-primary-100"
          : "inline-flex items-center gap-1 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-bold text-neutral-700 transition-colors hover:bg-neutral-50"
      }
    >
      {children}
    </Link>
  );
}

export function Empty({ children }) {
  return (
    <p className="rounded-2xl bg-neutral-50 px-4 py-5 text-center text-xs font-medium text-neutral-400">
      {children}
    </p>
  );
}
