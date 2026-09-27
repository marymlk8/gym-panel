"use client";

import { useState } from "react";
import { formatPersianNumber, formatPersianDate } from "@/lib/formatters";

const ATTENDANCE_STATUS_LABELS = {
  PRESENT: "حاضر",
  ABSENT: "غایب",
  EXCUSED: "موجه",
  CANCELLED: "لغو شده",
};

const ATTENDANCE_STATUS_STYLES = {
  PRESENT: "bg-success-50 text-success-700 ring-success-100",
  ABSENT: "bg-danger-50 text-danger-700 ring-danger-100",
  EXCUSED: "bg-info-50 text-info-700 ring-info-100",
  CANCELLED: "bg-neutral-100 text-neutral-600 ring-neutral-200",
};

const GRADE_LABELS = {
  A_PLUS: "A+",
  A: "A",
  B_PLUS: "B+",
  B: "B",
  C_PLUS: "C+",
  C: "C",
  D: "D",
};

const DAY_LABELS = [
  "شنبه",
  "یکشنبه",
  "دوشنبه",
  "سه‌شنبه",
  "چهارشنبه",
  "پنجشنبه",
  "جمعه",
];

function formatNumber(value) {
  return formatPersianNumber(value || 0);
}

function formatDate(value) {
  if (!value) return "—";
  return formatPersianDate(value) || "—";
}

function getAttendanceStatusLabel(status) {
  return ATTENDANCE_STATUS_LABELS[status] || status || "—";
}

function getGradeLabel(grade) {
  return GRADE_LABELS[grade] || grade || "—";
}

function getTuitionPeriodStatus(period) {
  if (!period) {
    return { label: "نامشخص", tone: "slate" };
  }

  const now = new Date();
  const endDate = period.endDate ? new Date(period.endDate) : null;

  const expired = endDate && now > endDate;
  const sessionsFinished =
    Number(period.usedSessions || 0) >= Number(period.totalSessions || 0);

  const isActive = period.isActive && !expired && !sessionsFinished;

  return isActive
    ? { label: "فعال", tone: "emerald" }
    : { label: "پایان‌یافته", tone: "slate" };
}

function TuitionPeriodBadge({ period }) {
  const status = getTuitionPeriodStatus(period);

  const styles =
    status.tone === "emerald"
      ? "bg-success-50 text-success-700 ring-success-100"
      : "bg-neutral-100 text-neutral-500 ring-neutral-200";

  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${styles}`}
    >
      {status.label}
    </span>
  );
}

function StatusBadge({ status }) {
  return (
    <span
      className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ring-1 ring-inset ${
        ATTENDANCE_STATUS_STYLES[status] ||
        "bg-neutral-100 text-neutral-600 ring-neutral-200"
      }`}
    >
      {getAttendanceStatusLabel(status)}
    </span>
  );
}

function StatCard({ label, value, tone = "indigo", suffix }) {
  const toneStyles = {
    indigo: "text-primary-600",
    emerald: "text-success-600",
    rose: "text-danger-600",
    sky: "text-info-600",
    slate: "text-neutral-600",
    violet: "text-accent-600",
  };

  return (
    <div className="rounded-2xl border border-neutral-200/70 bg-white p-4 shadow-sm shadow-neutral-100">
      <div className="text-[11px] font-bold text-neutral-400">{label}</div>
      <div className={`mt-1.5 text-xl font-black ${toneStyles[tone] || toneStyles.indigo}`}>
        {value}
        {suffix && (
          <span className="mr-1 text-[11px] font-bold text-neutral-400">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

function EmptyState({ title, description }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 bg-neutral-50/60 px-6 py-14 text-center">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white text-accent-300 shadow-sm ring-1 ring-neutral-100">
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.7"
          className="h-5 w-5"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M4 6.5A2.5 2.5 0 0 1 6.5 4H20v15H6.5A2.5 2.5 0 0 0 4 21.5v-15Z"
          />
          <path strokeLinecap="round" d="M4 21.5A2.5 2.5 0 0 1 6.5 19H20" />
        </svg>
      </div>

      <div className="mt-3 text-sm font-black text-neutral-700">{title}</div>

      {description && (
        <div className="mt-1 text-xs font-medium text-neutral-400">
          {description}
        </div>
      )}
    </div>
  );
}

function Table({ children, minWidth = "min-w-[640px]" }) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full ${minWidth} text-right text-xs`}>
        {children}
      </table>
    </div>
  );
}

function Th({ children }) {
  return (
    <th className="whitespace-nowrap px-5 py-3.5 text-[11px] font-bold text-neutral-400">
      {children}
    </th>
  );
}

function Td({ children, strong, className = "" }) {
  return (
    <td
      className={`px-5 py-3.5 ${
        strong ? "font-black text-neutral-800" : "font-medium text-neutral-500"
      } ${className}`}
    >
      {children}
    </td>
  );
}

// ============================================================
// Tab panels
// ============================================================

function ClassesPanel({ enrollments }) {
  if (enrollments.length === 0) {
    return (
      <EmptyState
        title="سابقه کلاسی وجود ندارد"
        description="هنوز ثبت‌نامی برای این شاگرد ثبت نشده است."
      />
    );
  }

  return (
    <div className="grid gap-3 md:grid-cols-2">
      {enrollments.map((enrollment) => {
        const schedules =
          enrollment.class?.type === "PRIVATE"
            ? enrollment.memberSchedules || []
            : enrollment.class?.schedules || [];

        return (
          <article
            key={enrollment.id}
            className="rounded-2xl border border-neutral-200/70 bg-white p-5 shadow-sm shadow-neutral-100 transition hover:border-accent-200 hover:shadow-md"
          >
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-neutral-400">
                  ثبت‌نام
                </div>
                <h3 className="mt-1 truncate text-sm font-black text-neutral-900">
                  {enrollment.class?.title || `کلاس #${enrollment.classId}`}
                </h3>
              </div>

              <span className="shrink-0 rounded-full bg-accent-50 px-2.5 py-1 text-[11px] font-bold text-accent-600">
                {formatDate(enrollment.createdAt)}
              </span>
            </div>

            {enrollment.class?.coach && (
              <div className="mt-4 rounded-xl bg-neutral-50 px-3 py-3 text-xs font-medium text-neutral-500">
                مربی:{" "}
                <span className="font-black text-neutral-700">
                  {enrollment.class.coach.firstname}{" "}
                  {enrollment.class.coach.lastname}
                </span>
              </div>
            )}

            {schedules.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-2">
                {schedules.map((schedule) => (
                  <span
                    key={schedule.id}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-100 bg-white px-3 py-2 text-[11px] font-bold text-neutral-600"
                  >
                    <span>{DAY_LABELS[schedule.dayOfWeek] || "روز نامشخص"}</span>
                    <span className="text-neutral-300">·</span>
                    <span>
                      {schedule.startTime} تا {schedule.endTime}
                    </span>
                  </span>
                ))}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

function TuitionPanel({ tuitions, tuitionPeriodMap, totalPaid }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="پرداخت‌ها" value={formatNumber(tuitions.length)} tone="violet" />
        <StatCard
          label="مجموع پرداختی"
          value={formatNumber(totalPaid)}
          suffix="تومان"
          tone="indigo"
        />
      </div>

      <section className="overflow-hidden rounded-2xl border border-neutral-200/70 bg-white shadow-sm shadow-neutral-100">
        {tuitions.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="پرداختی ثبت نشده است"
              description="برای این شاگرد هنوز شهریه‌ای ثبت نشده است."
            />
          </div>
        ) : (
          <Table minWidth="min-w-[760px]">
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50/70">
                <Th>تاریخ پرداخت</Th>
                <Th>کلاس</Th>
                <Th>مربی</Th>
                <Th>مبلغ</Th>
                <Th>روش پرداخت</Th>
                <Th>وضعیت دوره</Th>
                <Th>جلسات</Th>
                <Th>توضیح</Th>
              </tr>
            </thead>
            <tbody>
              {tuitions.map((tuition) => {
                const period = tuitionPeriodMap.get(Number(tuition.id));
                return (
                  <tr
                    key={tuition.id}
                    className="border-b border-neutral-50 last:border-0 hover:bg-neutral-50/50"
                  >
                    <Td>{formatDate(tuition.paidAt)}</Td>
                    <Td strong>{tuition.class?.title || "—"}</Td>
                    <Td>
                      {tuition.coach
                        ? `${tuition.coach.firstname || ""} ${tuition.coach.lastname || ""}`.trim()
                        : tuition.class?.coach
                        ? `${tuition.class.coach.firstname || ""} ${tuition.class.coach.lastname || ""}`.trim()
                        : "—"}
                    </Td>
                    <Td strong>
                      {formatNumber(tuition.amount)}{" "}
                      <span className="text-[10px] font-bold text-neutral-400">تومان</span>
                    </Td>
                    <Td>{tuition.paymentMethod || "—"}</Td>
                    <Td>
                      <TuitionPeriodBadge period={period} />
                    </Td>
                    <Td>
                      {period
                        ? `${formatNumber(period.usedSessions)} از ${formatNumber(period.totalSessions)}`
                        : "—"}
                    </Td>
                    <Td className="max-w-[220px]">{tuition.note || "—"}</Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        )}
      </section>
    </div>
  );
}

function AttendancePanel({ attendances, attendanceCounts }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="حاضر" value={formatNumber(attendanceCounts.PRESENT)} tone="emerald" />
        <StatCard label="غایب" value={formatNumber(attendanceCounts.ABSENT)} tone="rose" />
        <StatCard label="موجه" value={formatNumber(attendanceCounts.EXCUSED)} tone="sky" />
        <StatCard label="لغو شده" value={formatNumber(attendanceCounts.CANCELLED)} tone="slate" />
      </div>

      <section className="overflow-hidden rounded-2xl border border-neutral-200/70 bg-white shadow-sm shadow-neutral-100">
        {attendances.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="سابقه حضور و غیاب وجود ندارد"
              description="هنوز حضوری برای این شاگرد ثبت نشده است."
            />
          </div>
        ) : (
          <Table>
            <thead>
              <tr className="border-b border-neutral-100 bg-neutral-50/70">
                <Th>تاریخ</Th>
                <Th>کلاس</Th>
                <Th>مربی</Th>
                <Th>وضعیت</Th>
                <Th>توضیح</Th>
              </tr>
            </thead>
            <tbody>
              {attendances.map((attendance) => (
                <tr
                  key={attendance.id}
                  className="border-b border-neutral-50 last:border-0 hover:bg-neutral-50/50"
                >
                  <Td>{formatDate(attendance.date)}</Td>
                  <Td strong>{attendance.class?.title || "—"}</Td>
                  <Td>
                    {attendance.class?.coach
                      ? `${attendance.class.coach.firstname || ""} ${attendance.class.coach.lastname || ""}`.trim()
                      : "—"}
                  </Td>
                  <Td>
                    <StatusBadge status={attendance.status} />
                  </Td>
                  <Td className="max-w-[240px]">{attendance.note || "—"}</Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </section>
    </div>
  );
}

function EvaluationPanel({ evaluations }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-neutral-200/70 bg-white shadow-sm shadow-neutral-100">
      {evaluations.length === 0 ? (
        <div className="p-5">
          <EmptyState
            title="ارزیابی ثبت نشده است"
            description="هنوز ارزیابی‌ای برای این شاگرد ثبت نشده است."
          />
        </div>
      ) : (
        <Table minWidth="min-w-[760px]">
          <thead>
            <tr className="border-b border-neutral-100 bg-neutral-50/70">
              <Th>تاریخ ثبت</Th>
              <Th>کلاس</Th>
              <Th>دوره</Th>
              <Th>نمره</Th>
              <Th>توضیح مدرس</Th>
            </tr>
          </thead>
          <tbody>
            {evaluations.map((evaluation) => (
              <tr
                key={evaluation.id}
                className="border-b border-neutral-50 last:border-0 hover:bg-neutral-50/50"
              >
                <Td>{formatDate(evaluation.createdAt)}</Td>
                <Td strong>{evaluation.period?.class?.title || "—"}</Td>
                <Td>
                  {evaluation.period?.startDate
                    ? `${formatDate(evaluation.period.startDate)} تا ${formatDate(evaluation.period.endDate)}`
                    : "—"}
                </Td>
                <Td>
                  <span className="inline-flex rounded-full bg-accent-50 px-3 py-1 text-[11px] font-black text-accent-700 ring-1 ring-inset ring-accent-100">
                    {getGradeLabel(evaluation.grade)}
                  </span>
                </Td>
                <Td className="max-w-[280px]">{evaluation.note || "—"}</Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </section>
  );
}

// ============================================================
// Main view
// ============================================================

export default function MemberHistoryView({ member }) {
  const evaluations = member.tuitionPeriods.flatMap((period) =>
    (period.evaluations || []).map((evaluation) => ({ ...evaluation, period }))
  );

  const totalPaid = member.tuitions.reduce(
    (sum, tuition) => sum + Number(tuition.amount || 0),
    0
  );

  const tuitionPeriodMap = new Map(
    member.tuitionPeriods.map((period) => [Number(period.tuitionId), period])
  );

  const attendanceCounts = member.attendances.reduce((counts, attendance) => {
    counts[attendance.status] = (counts[attendance.status] || 0) + 1;
    return counts;
  }, {});

  const tabs = [
    {
      key: "attendance",
      label: "حضور و غیاب",
      count: member.attendances.length,
      content: (
        <AttendancePanel
          attendances={member.attendances}
          attendanceCounts={attendanceCounts}
        />
      ),
    },
    {
      key: "tuition",
      label: "شهریه",
      count: member.tuitions.length,
      content: (
        <TuitionPanel
          tuitions={member.tuitions}
          tuitionPeriodMap={tuitionPeriodMap}
          totalPaid={totalPaid}
        />
      ),
    },
    {
      key: "classes",
      label: "کلاس‌ها",
      count: member.enrollments.length,
      content: <ClassesPanel enrollments={member.enrollments} />,
    },
    {
      key: "evaluation",
      label: "ارزیابی",
      count: evaluations.length,
      content: <EvaluationPanel evaluations={evaluations} />,
    },
  ];

  const [activeTab, setActiveTab] = useState(tabs[0].key);
  const active = tabs.find((tab) => tab.key === activeTab) || tabs[0];

  return (
    <main
      className="min-h-screen bg-gradient-to-b from-accent-50/40 via-background to-background p-4 text-right font-sans antialiased md:p-8"
      dir="rtl"
    >
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header */}
        <section className="overflow-hidden rounded-[28px] border border-neutral-200/70 bg-white shadow-sm shadow-neutral-100">
          <div className="relative overflow-hidden bg-gradient-to-l from-primary-600 to-accent-600 p-5 sm:p-7">
            <div className="pointer-events-none absolute -left-10 -top-10 h-40 w-40 rounded-full bg-white/10" />
            <div className="pointer-events-none absolute -bottom-16 right-10 h-48 w-48 rounded-full bg-white/10" />

            <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
              <div className="min-w-0">
                <div className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-white backdrop-blur">
                  پرونده شاگرد · سوابق کامل
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <h1 className="text-2xl font-black text-white sm:text-3xl">
                    {member.firstname} {member.lastname}
                  </h1>

                  <span className="rounded-full bg-white/15 px-3 py-1 text-[11px] font-bold text-white backdrop-blur">
                    کد شاگرد: {member.id}
                  </span>
                </div>

                <p className="mt-2 max-w-2xl text-xs font-medium text-white/70">
                  این صفحه مرجع کامل تاریخچه شهریه، حضور و ارزیابی‌های شاگرد است.
                </p>
              </div>

              <a
                href={`/members/${member.id}`}
                className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-white px-5 text-xs font-black text-primary-700 shadow-lg shadow-primary-950/10 transition hover:bg-primary-50"
              >
                بازگشت به جزئیات شاگرد
              </a>
            </div>
          </div>

          {/* Overview */}
          <div className="grid grid-cols-2 sm:grid-cols-4">
            <div className="border-b border-neutral-100 p-4 sm:border-b-0 sm:border-l">
              <div className="text-[11px] font-bold text-neutral-400">کلاس‌ها</div>
              <div className="mt-1 text-lg font-black text-primary-600">
                {formatNumber(member.enrollments.length)}
              </div>
            </div>

            <div className="border-b border-neutral-100 p-4 sm:border-b-0 sm:border-l">
              <div className="text-[11px] font-bold text-neutral-400">پرداخت‌ها</div>
              <div className="mt-1 text-lg font-black text-accent-600">
                {formatNumber(member.tuitions.length)}
              </div>
            </div>

            <div className="p-4 sm:border-l">
              <div className="text-[11px] font-bold text-neutral-400">حضور و غیاب</div>
              <div className="mt-1 text-lg font-black text-info-600">
                {formatNumber(member.attendances.length)}
              </div>
            </div>

            <div className="p-4">
              <div className="text-[11px] font-bold text-neutral-400">مجموع پرداختی</div>
              <div className="mt-1 text-base font-black text-success-600">
                {formatNumber(totalPaid)}
                <span className="mr-1 text-[10px] font-bold text-neutral-400">تومان</span>
              </div>
            </div>
          </div>
        </section>

        {/* Tabs */}
        <section className="rounded-[28px] border border-neutral-200/70 bg-white p-3 shadow-sm shadow-neutral-100 sm:p-4">
          <div className="flex flex-wrap gap-2">
            {tabs.map((tab) => {
              const isActive = tab.key === activeTab;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`inline-flex items-center gap-2 rounded-2xl px-4 py-2.5 text-xs font-black transition ${
                    isActive
                      ? "bg-primary-600 text-white shadow-md shadow-primary-200"
                      : "bg-neutral-50 text-neutral-500 hover:bg-neutral-100 hover:text-neutral-700"
                  }`}
                >
                  {tab.label}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[10px] font-black ${
                      isActive
                        ? "bg-white/20 text-white"
                        : "bg-white text-neutral-400"
                    }`}
                  >
                    {formatNumber(tab.count)}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* Active tab content */}
        <section>{active.content}</section>
      </div>
    </main>
  );
}
