"use client";

import { useState } from "react";
import { CheckCircle2, ChevronDown, Pencil, XCircle } from "lucide-react";
import EvaluationForm from "./EvaluationForm";
import { formatPersianDate, formatPersianNumber } from "@/lib/formatters";

const GRADE_LABELS = { A_PLUS: "A+", A: "A", B_PLUS: "B+", B: "B", C_PLUS: "C+", C: "C", D: "D" };

const GRADE_TONES = {
  A_PLUS: "bg-success-100 text-success-800",
  A: "bg-success-50 text-success-800",
  B_PLUS: "bg-info-100 text-info-800",
  B: "bg-info-50 text-info-800",
  C_PLUS: "bg-warning-100 text-warning-800",
  C: "bg-warning-50 text-warning-800",
  D: "bg-neutral-100 text-neutral-700",
};

const STATUS_LABELS = { ABSENT: "غایب", EXCUSED: "موجه" };

const POINTS = { A_PLUS: 7, A: 6, B_PLUS: 5, B: 4, C_PLUS: 3, C: 2, D: 1 };

/**
 * روند نمره‌ها در طول دوره: یک نمودار خطی ساده (بدون کتابخانه).
 * فقط جلسه‌هایی که ارزیابی دارند رسم می‌شوند، به ترتیب زمان.
 */
function EvaluationTrend({ sessions, n }) {
  const data = sessions
    .map((s, i) => ({ index: i + 1, point: POINTS[s.evaluation?.grade] }))
    .filter((d) => d.point);

  if (data.length < 2) return null;

  const W = 300, H = 90, PX = 14, PY = 12;
  const x = (i) => PX + (i * (W - PX * 2)) / (data.length - 1);
  const y = (p) => H - PY - ((p - 1) * (H - PY * 2)) / 6;
  const path = data.map((d, i) => `${i ? "L" : "M"}${x(i).toFixed(1)},${y(d.point).toFixed(1)}`).join(" ");

  const diff = data[data.length - 1].point - data[0].point;
  const trend =
    diff > 0 ? { text: "روند صعودی", cls: "text-success-800" }
    : diff < 0 ? { text: "روند نزولی", cls: "text-danger-700" }
    : { text: "روند ثابت", cls: "text-text-muted" };

  return (
    <div className="rounded-2xl border border-neutral-100 bg-white p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-extrabold text-foreground">روند ارزیابی در این دوره</p>
        <span className={`text-[11px] font-bold ${trend.cls}`}>{trend.text}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-24 w-full" role="img" aria-label="نمودار روند نمره‌ها">
        {[1, 4, 7].map((p) => (
          <line key={p} x1={PX} x2={W - PX} y1={y(p)} y2={y(p)} stroke="currentColor" className="text-neutral-100" strokeWidth="1" />
        ))}
        <path d={path} fill="none" stroke="currentColor" className="text-primary-600" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {data.map((d, i) => (
          <circle key={d.index} cx={x(i)} cy={y(d.point)} r="3.5" fill="currentColor" className="text-primary-600" />
        ))}
      </svg>
      <p className="mt-1 text-[10px] font-medium text-text-muted">
        محور افقی: جلسه‌ها ({n(data[0].index)} تا {n(data[data.length - 1].index)}) · محور عمودی: نمره (D تا A+)
      </p>
    </div>
  );
}

/**
 * ارزیابی جلسه‌به‌جلسه: هر جلسه‌ی حاضر یک ردیف دارد و نمره‌ی مخصوص خودش را می‌گیرد.
 * sessions: [{ attendanceId, date, status, evaluation: { grade, note } | null }] به ترتیب قدیمی → جدید
 */
export default function SessionEvaluations({ memberId, classId, tuitionPeriodId, sessions = [] }) {
  const firstPending = sessions.find((s) => s.status === "PRESENT" && !s.evaluation);
  const [openId, setOpenId] = useState(firstPending?.attendanceId ?? null);
  const n = formatPersianNumber;

  if (sessions.length === 0) {
    return (
      <p className="rounded-xl bg-surface-muted px-4 py-4 text-center text-xs font-medium text-text-muted">
        هنوز جلسه‌ای در این دوره ثبت نشده است. بعد از ثبت حضور، ارزیابی همان جلسه اینجا ظاهر می‌شود.
      </p>
    );
  }

  const evaluable = sessions.filter((s) => s.status === "PRESENT");
  const done = evaluable.filter((s) => s.evaluation).length;

  return (
    <div className="space-y-3">
      <p className="text-xs font-bold text-text-muted">
        {n(done)} از {n(evaluable.length)} جلسه‌ی حاضر ارزیابی شده است. هر جلسه نمره‌ی جدا دارد.
      </p>

      <EvaluationTrend sessions={sessions} n={n} />

      <ul className="space-y-2">
        {sessions.map((s, index) => {
          const isPresent = s.status === "PRESENT";
          const open = openId === s.attendanceId;
          const ev = s.evaluation;
          return (
            <li key={s.attendanceId} className="overflow-hidden rounded-2xl border border-neutral-100 bg-white">
              <div className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-text-muted">جلسه {n(index + 1)}</p>
                  <p className="mt-0.5 truncate text-xs font-extrabold text-foreground">{formatPersianDate(s.date)}</p>
                  {ev?.note && <p className="mt-1 line-clamp-1 text-[11px] text-text-secondary">{ev.note}</p>}
                </div>

                {!isPresent ? (
                  <span className="inline-flex shrink-0 items-center gap-1.5 text-[11px] font-bold text-neutral-500">
                    <XCircle size={14} /> {STATUS_LABELS[s.status] || s.status} · بدون ارزیابی
                  </span>
                ) : (
                  <div className="flex shrink-0 items-center gap-2">
                    {ev ? (
                      <>
                        <span className={`inline-flex min-w-[2.5rem] items-center justify-center rounded-lg px-2.5 py-1 text-xs font-extrabold ${GRADE_TONES[ev.grade] || GRADE_TONES.D}`}>
                          {GRADE_LABELS[ev.grade] || ev.grade}
                        </span>
                        <button
                          type="button"
                          onClick={() => setOpenId(open ? null : s.attendanceId)}
                          className="inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-[11px] font-bold text-primary-800 hover:bg-primary-50"
                        >
                          <Pencil size={12} /> {open ? "بستن" : "ویرایش"}
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setOpenId(open ? null : s.attendanceId)}
                        className="inline-flex items-center gap-1 rounded-xl bg-warning-50 px-3 py-1.5 text-[11px] font-bold text-warning-800 hover:bg-warning-100"
                      >
                        {open ? <ChevronDown size={12} /> : <CheckCircle2 size={12} />}
                        {open ? "بستن" : "ثبت ارزیابی"}
                      </button>
                    )}
                  </div>
                )}
              </div>

              {isPresent && open && (
                <div className="border-t border-neutral-100 p-3">
                  <EvaluationForm
                    key={`${s.attendanceId}-${ev?.grade || "new"}`}
                    memberId={memberId}
                    classId={classId}
                    tuitionPeriodId={tuitionPeriodId}
                    attendanceId={s.attendanceId}
                    attendanceDate={s.date}
                    existingEvaluation={ev}
                    onSaved={() => setOpenId(null)}
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
