"use client";

/* انتخاب یک‌گزینه‌ای با دکمه‌های بزرگ؛ جایگزین select برای گزینه‌های کم */
export default function Segmented({ value, onChange, options, disabled = false, columns, name }) {
  return (
    <div
      role="radiogroup"
      className="grid gap-2"
      style={{ gridTemplateColumns: `repeat(${columns || options.length}, minmax(0, 1fr))` }}
    >
      {options.map((opt) => {
        const active = String(value) === String(opt.value);
        const Icon = opt.icon;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            name={name}
            aria-checked={active}
            disabled={disabled}
            onClick={() => onChange(opt.value)}
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-2xl border px-2 py-2.5 text-xs font-bold transition-all duration-300 hover:-translate-y-0.5 active:scale-95 disabled:cursor-not-allowed disabled:opacity-50 ${
              active
                ? `border-[var(--primary)] bg-[var(--primary-soft)] text-[var(--primary)] shadow-sm ring-2 ring-[var(--primary-soft-hover)] ${opt.activeClass || ""}`
                : "border-border bg-[var(--surface)] text-neutral-600 hover:border-primary-200 hover:bg-primary-50/50"
            }`}
          >
            {Icon && <Icon size={17} />}
            <span>{opt.label}</span>
          </button>
        );
      })}
    </div>
  );
}
