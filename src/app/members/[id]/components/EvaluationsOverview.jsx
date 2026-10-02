"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ClipboardCheck } from "lucide-react";
import ClassFilter from "./ClassFilter";
import { formatPersianDate, formatPersianNumber } from "@/lib/formatters";

const POINTS = { A_PLUS: 7, A: 6, B_PLUS: 5, B: 4, C_PLUS: 3, C: 2, D: 1 };
const POINT_GRADES = ["", "D", "C", "C_PLUS", "B", "B_PLUS", "A", "A_PLUS"];
const LABELS = { A_PLUS: "A+", A: "A", B_PLUS: "B+", B: "B", C_PLUS: "C+", C: "C", D: "D" };
const TONES = {
  A_PLUS: "bg-success-100 text-success-800",
  A: "bg-success-50 text-success-800",
  B_PLUS: "bg-info-100 text-info-800",
  B: "bg-info-50 text-info-800",
  C_PLUS: "bg-warning-100 text-warning-800",
  C: "bg-warning-50 text-warning-800",
  D: "bg-neutral-100 text-neutral-700",
};

function TrendChart({ items }) {
  const n = formatPersianNumber;
  const data = items.filter((e) => POINTS[e.grade]).map((e, i) => ({ i: i + 1, p: POINTS[e.grade] }));
  if (data.length < 2) {
    return (
      <p className="rounded-xl bg-surface-muted px-4 py-3 text-center text-xs font-medium text-text-muted">
        برای نمایش روند، حداقل دو ارزیابی لازم است.
      </p>
    );
  }
  const W = 320, H = 100, PX = 14, PY = 12;
  const x = (k) => PX + (k * (W - PX * 2)) / (data.length - 1);
  const y = (p) => H - PY - ((p - 1) * (H - PY * 2)) / 6;
  const path = data.map((d, k) => `${k ? "L" : "M"}${x(k).toFixed(1)},${y(d.p).toFixed(1)}`).join(" ");
  const diff = data[data.length - 1].p - data[0].p;
  const trend =
    diff > 0 ? { t: "روند صعودی", c: "text-success-800" }
    : diff < 0 ? { t: "روند نزولی", c: "text-danger-700" }
    : { t: "روند ثابت", c: "text-text-muted" };
  return (
    <div className="rounded-2xl border border-neutral-100 bg-white p-4">
      <div className="mb-2 flex items-center justify-between">
        <p className="text-xs font-extrabold text-foreground">روند نمره‌ها</p>
        <span className={`text-[11px] font-bold ${trend.c}`}>{trend.t}</span>
      </div>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-28 w-full" role="img" aria-label="نمودار روند نمره‌ها">
        {[1, 4, 7].map((p) => (
          <line key={p} x1={PX} x2={W - PX} y1={y(p)} y2={y(p)} stroke="currentColor" className="text-neutral-100" />
        ))}
        <path d={path} fill="none" stroke="currentColor" className="text-primary-600" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
        {data.map((d, k) => (
          <circle key={d.i} cx={x(k)} cy={y(d.p)} r="3.5" fill="currentColor" className="text-primary-600" />
        ))}
      </svg>
      <p className="mt-1 text-[10px] font-medium text-text-muted">
        از جلسه‌ی {n(data[0].i)} تا {n(data[data.length - 1].i)} · نمره از D تا A+
      </p>
    </div>
  );
}

export default function EvaluationsOverview({ memberId, classes, items, pending }) {
  const n = formatPersianNumber;
  const [classId, setClassId] = useState("all");

  const filtered = useMemo(
    () => items.filter((e) => classId === "all" || String(e.classId) === classId),
    [items, classId]
  );
  const filteredPending = useMemo(
    () => pending.filter((p) => classId === "all" || String(p.classId) === classId),
    [pending, classId]
  );

  const points = filtered.map((e) => POINTS[e.grade]).filter(Boolean);
  const avg = points.length ? points.reduce((s, p) => s + p, 0) / points.length : 0;
  const avgGrade = avg ? POINT_GRADES[Math.round(avg)] : null;

  if (items.length === 0 && pending.length === 0) {
    return (
      <div className="ui-card px-5 py-12 text-center">
        <ClipboardCheck className="mx-auto mb-3 text-text-muted" size={26} />
        <p className="text-sm font-bold text-foreground">هنوز ارزیابی‌ای ثبت نشده است</p>
        <p className="mt-1.5 text-xs text-text-muted">بعد از ثبت حضور شاگرد، ارزیابی هر جلسه در تب «پرداخت و حضور» ثبت می‌شود.</p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <ClassFilter classes={classes} value={classId} onChange={setClassId} />

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="ui-card p-4">
          <p className="text-[11px] font-bold text-text-muted">ارزیابی ثبت‌شده</p>
          <p className="mt-1 text-xl font-extrabold text-foreground">{n(filtered.length)}</p>
        </div>
        <div className="ui-card p-4">
          <p className="text-[11px] font-bold text-text-muted">میانگین نمره</p>
          <p className="mt-1 text-xl font-extrabold text-foreground">{avgGrade ? LABELS[avgGrade] : "—"}</p>
        </div>
        <div className="ui-card p-4">
          <p className="text-[11px] font-bold text-text-muted">جلسه‌ی حاضر بدون ارزیابی</p>
          <p className={`mt-1 text-xl font-extrabold ${filteredPending.length ? "text-warning-800" : "text-foreground"}`}>
            {n(filteredPending.length)}
          </p>
        </div>
      </div>

      <TrendChart items={filtered} />

      {filteredPending.length > 0 && (
        <div className="ui-card p-4">
          <p className="mb-2 text-xs font-extrabold text-warning-800">جلسه‌های منتظر ارزیابی</p>
          <ul className="flex flex-wrap gap-2">
            {filteredPending.map((p) => (
              <li key={p.attendanceId}>
                <Link
                  href={`/members/${memberId}?tab=classes&classId=${p.classId}`}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-warning-50 px-3 py-1.5 text-[11px] font-bold text-warning-800 hover:bg-warning-100"
                >
                  {classes.length > 1 ? `${p.className} · ` : ""}
                  {formatPersianDate(p.date)}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="ui-card overflow-hidden">
        <ul className="divide-y divide-border-soft">
          {[...filtered].reverse().map((e) => (
            <li key={e.id} className="flex items-start justify-between gap-3 px-5 py-3.5">
              <div className="min-w-0">
                <p className="text-xs font-extrabold text-foreground">
                  {e.date ? formatPersianDate(e.date) : "ارزیابی دوره‌ای (قدیمی)"}
                  {classes.length > 1 && <span className="mr-2 font-medium text-text-muted">{e.className}</span>}
                </p>
                {e.note && <p className="mt-1 text-[11px] leading-5 text-text-secondary">{e.note}</p>}
              </div>
              <span className={`inline-flex min-w-[2.5rem] shrink-0 items-center justify-center rounded-lg px-2.5 py-1 text-xs font-extrabold ${TONES[e.grade] || TONES.D}`}>
                {LABELS[e.grade] || e.grade}
              </span>
            </li>
          ))}
          {filtered.length === 0 && (
            <li className="px-5 py-8 text-center text-xs font-medium text-text-muted">برای این کلاس ارزیابی‌ای ثبت نشده است.</li>
          )}
        </ul>
      </div>
    </div>
  );
}
