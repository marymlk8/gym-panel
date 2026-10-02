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
            className={`flex min-h-14 flex-col items-center justify-center gap-1 rounded-xl border px-2 py-2.5 text-xs font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-50 ${
              active
                ? `border-primary-700 bg-primary-50 text-primary-900 ring-2 ring-primary-100 ${opt.activeClass || ""}`
                : "border-border bg-white text-neutral-600 hover:border-primary-200 hover:bg-primary-50/50"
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
