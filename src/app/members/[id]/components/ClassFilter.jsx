"use client";

/** چیپ‌های فیلتر کلاس؛ فقط وقتی بیش از یک کلاس هست نمایش داده می‌شود */
export default function ClassFilter({ classes, value, onChange }) {
  if (!classes || classes.length < 2) return null;
  const items = [{ id: "all", title: "همه‌ی کلاس‌ها" }, ...classes];
  return (
    <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1" role="tablist" aria-label="فیلتر کلاس">
      {items.map((item) => {
        const active = String(item.id) === String(value);
        return (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(String(item.id))}
            className={`shrink-0 rounded-xl border px-3.5 py-2 text-xs font-bold transition-colors ${
              active
                ? "border-primary-700 bg-primary-800 text-white"
                : "border-border bg-[var(--surface)] text-text-secondary hover:bg-neutral-50"
            }`}
          >
            {item.title}
          </button>
        );
      })}
    </div>
  );
}
