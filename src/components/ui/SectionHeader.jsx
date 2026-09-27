export default function SectionHeader({ number, eyebrow, title, description }) {
  return (
    <div className="mb-7 flex items-start gap-4">
      {number ? (
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl border border-premium-200 bg-premium-50 text-xs font-extrabold text-premium-700">
          {number}
        </div>
      ) : null}
      <div className="min-w-0">
        <div className="text-[10px] font-bold tracking-[0.18em] text-premium-700">{eyebrow}</div>
        <h2 className="mt-1.5 text-base font-extrabold tracking-tight text-neutral-950 sm:text-lg">{title}</h2>
        {description && <p className="mt-1.5 max-w-2xl text-xs leading-6 text-text-muted">{description}</p>}
      </div>
    </div>
  );
}
