import Link from "next/link";
import { AlertTriangle, ChevronLeft, ClipboardList } from "lucide-react";

/* ============================================================
   «نکات مهم پرونده»
   موارد مهمِ متن‌های آزاد (بیماری، دارو، محدودیت، یادداشت و دستور مربی)
   را از شناسنامه بیرون می‌کشد تا مربی لازم نباشد صفحه‌ی مشخصات را باز کند.
   فقط فیلدهای پُر نمایش داده می‌شوند؛ اگر هیچ‌کدام پر نبود، کارت نمایش داده نمی‌شود.
============================================================ */

const TONES = {
  danger: "border-danger-100 bg-danger-50 text-danger-800",
  warning: "border-warning-100 bg-warning-50 text-warning-800",
  neutral: "border-neutral-100 bg-neutral-50/70 text-neutral-700",
};

const FIELDS = [
  { key: "medicalConditions", label: "بیماری‌ها و سوابق خاص", tone: "danger" },
  { key: "medications", label: "داروهای مصرفی", tone: "danger" },
  { key: "physicalLimitations", label: "محدودیت‌های حرکتی و جسمانی", tone: "warning" },
  { key: "correctiveExerciseNotes", label: "حرکات اصلاحی", tone: "warning" },
  { key: "coachOpinion", label: "نظر و دستور مربی", tone: "neutral" },
  { key: "notes", label: "یادداشت عمومی", tone: "neutral" },
];

function toTraits(traits) {
  if (Array.isArray(traits)) return traits.filter(Boolean);
  if (typeof traits === "string") {
    return traits
      .split(/[،,]/)
      .map((t) => t.trim())
      .filter(Boolean);
  }
  return [];
}

export default function NotesHighlights({ memberId, profile }) {
  if (!profile) return null;

  const items = FIELDS.map((f) => ({ ...f, text: String(profile[f.key] || "").trim() })).filter(
    (f) => f.text
  );
  const traits = toTraits(profile.traits);

  if (items.length === 0 && traits.length === 0) return null;

  const hasMedical = items.some((i) => i.tone === "danger");

  return (
    <section className="ui-card p-5">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h2 className="flex items-center gap-2.5 t-section-title">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
            {hasMedical ? <AlertTriangle size={18} /> : <ClipboardList size={18} />}
          </span>
          نکات مهم پرونده
        </h2>

        <Link
          href={`/members/${memberId}/information`}
          className="inline-flex items-center gap-1 rounded-xl bg-primary-50 px-3 py-2 text-xs font-bold text-primary-800 transition-colors hover:bg-primary-100"
        >
          شناسنامه کامل
          <ChevronLeft size={14} />
        </Link>
      </div>

      {items.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-2">
          {items.map((item) => (
            <div key={item.key} className={`rounded-2xl border p-4 ${TONES[item.tone]}`}>
              <div className="text-[11px] font-extrabold opacity-80">{item.label}</div>
              <p className="mt-1.5 line-clamp-3 whitespace-pre-wrap text-xs font-semibold leading-6">
                {item.text}
              </p>
            </div>
          ))}
        </div>
      )}

      {traits.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {traits.map((trait, i) => (
            <span
              key={`${trait}-${i}`}
              className="rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-1.5 text-[11px] font-bold text-neutral-700"
            >
              {trait}
            </span>
          ))}
        </div>
      )}
    </section>
  );
}
