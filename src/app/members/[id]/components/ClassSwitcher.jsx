import Link from "next/link";
import { Plus } from "lucide-react";

/** انتخاب کلاس در تب «پرداخت و حضور» — هر بار یک کلاس نمایش داده می‌شود */
export default function ClassSwitcher({ memberId, items, selectedId }) {
  const base = `/members/${memberId}?tab=classes`;
  return (
    <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-1">
      {items.map((item) => {
        const active = item.classId === selectedId;
        return (
          <Link
            key={item.classId}
            href={`${base}&classId=${item.classId}`}
            aria-current={active ? "true" : undefined}
            className={`inline-flex shrink-0 items-center gap-2 rounded-xl border px-4 py-2.5 text-xs font-bold transition-colors ${
              active
                ? "border-primary-700 bg-primary-800 text-white"
                : "border-border bg-[var(--surface)] text-text-secondary hover:bg-neutral-50"
            }`}
          >
            {item.title}
            {item.needsAttention && <span className="h-2 w-2 rounded-full bg-warning-500" aria-label="نیازمند اقدام" />}
          </Link>
        );
      })}
      <Link
        href={`${base}&enroll=1#enroll`}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-xl px-3 py-2.5 text-xs font-bold text-text-secondary hover:bg-neutral-100"
      >
        <Plus size={14} /> کلاس جدید
      </Link>
    </div>
  );
}
