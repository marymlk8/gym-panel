import { formatPersianNumber } from "@/lib/formatters";

/* رنگ و برچسب هر نمره — از تیره (عالی) تا قرمز (ضعیف) */
const GRADE_SEGMENT = {
  A_PLUS: { label: "A+", cls: "bg-success-800 text-white" },
  A: { label: "A", cls: "bg-success-600 text-white" },
  B_PLUS: { label: "B+", cls: "bg-info-700 text-white" },
  B: { label: "B", cls: "bg-info-400 text-white" },
  C_PLUS: { label: "C+", cls: "bg-warning-600 text-white" },
  C: { label: "C", cls: "bg-warning-200 text-warning-800" },
  D: { label: "D", cls: "bg-danger-600 text-white" },
};

function Row({ label, value, percent, barClass, hint }) {
  return (
    <div>
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-text-muted">
        <span>{label}</span>
        <span className="t-num text-foreground">{value}</span>
      </div>
      <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-neutral-100">
        <div className={`h-full rounded-full transition-all duration-300 ${barClass}`} style={{ width: `${percent}%` }} />
      </div>
      {hint && <p className="mt-1 text-[11px] font-bold text-warning-700">{hint}</p>}
    </div>
  );
}

/**
 * نوار ارزیابی: یک خانه برای هر جلسه‌ی دوره (مثلاً ۱۲ خانه).
 * هر خانه به ترتیب جلسه‌ها پر می‌شود و رنگش نمره‌ی همان جلسه است.
 *
 * sessions: [{ status: "PRESENT" | "ABSENT" | "EXCUSED", grade: "A_PLUS" | ... | null }]  (قدیمی → جدید)
 */
function EvaluationSegments({ sessions, total, n }) {
  const count = Math.max(total, sessions.length);
  if (count === 0) return null;

  const showLetters = count <= 16;

  return (
    <div className="flex gap-1" dir="rtl" role="img" aria-label="نوار ارزیابی جلسه‌ها">
      {Array.from({ length: count }, (_, i) => {
        const s = sessions[i];
        const grade = s?.grade ? GRADE_SEGMENT[s.grade] : null;
        const base = "flex h-5 min-w-0 flex-1 items-center justify-center rounded-md text-[9px] font-extrabold leading-none";

        if (grade) {
          return (
            <span key={i} className={`${base} ${grade.cls}`} title={`جلسه ${n(i + 1)} — نمره ${grade.label}`}>
              {showLetters ? grade.label : ""}
            </span>
          );
        }

        if (s?.status === "PRESENT") {
          return (
            <span key={i} className={`${base} border border-dashed border-warning-600 bg-warning-50 text-warning-700`} title={`جلسه ${n(i + 1)} — ارزیابی ثبت نشده`}>
              {showLetters ? "؟" : ""}
            </span>
          );
        }

        if (s) {
          return (
            <span key={i} className={`${base} bg-neutral-200 text-neutral-500`} title={`جلسه ${n(i + 1)} — ${s.status === "EXCUSED" ? "موجه" : "غایب"}`}>
              {showLetters ? (s.status === "EXCUSED" ? "م" : "غ") : ""}
            </span>
          );
        }

        return <span key={i} className={`${base} bg-neutral-100`} title={`جلسه ${n(i + 1)}`} />;
      })}
    </div>
  );
}

/** دو نوار زیر هم: جلسات مصرف‌شده (پیوسته) + ارزیابی هر جلسه (خانه‌خانه، رنگیِ بر اساس نمره) */
export default function ClassProgress({ used = 0, total = 0, evaluated = 0, evaluable = 0, sessions = null }) {
  const n = formatPersianNumber;
  const sessionsPct = total > 0 ? Math.min(100, Math.round((used / total) * 100)) : 0;
  const pending = Math.max(evaluable - evaluated, 0);

  const segmentSessions = Array.isArray(sessions) ? sessions : null;
  const evalPct = total > 0 ? Math.min(100, Math.round((evaluated / total) * 100)) : 0;

  return (
    <div className="space-y-3">
      <Row
        label="جلسات"
        value={total > 0 ? `${n(used)} از ${n(total)}` : "—"}
        percent={sessionsPct}
        barClass="bg-primary-600"
      />

      {segmentSessions ? (
        <div>
          <div className="flex items-center justify-between gap-2 text-[11px] font-bold text-text-muted">
            <span>ارزیابی</span>
            <span className="t-num text-foreground">
              {total > 0 || evaluable > 0 ? `${n(evaluated)} از ${n(total > 0 ? total : evaluable)} جلسه` : "—"}
            </span>
          </div>

          <div className="mt-1.5">
            <EvaluationSegments sessions={segmentSessions} total={total} n={n} />
          </div>

          {pending > 0 && (
            <p className="mt-1 text-[11px] font-bold text-warning-700">{n(pending)} جلسه بدون ارزیابی</p>
          )}
        </div>
      ) : (
        <Row
          label="ارزیابی"
          value={total > 0 ? `${n(evaluated)} از ${n(total)} جلسه` : "—"}
          percent={evalPct}
          barClass="bg-accent-500"
          hint={pending > 0 ? `${n(pending)} جلسه بدون ارزیابی` : null}
        />
      )}
    </div>
  );
}
