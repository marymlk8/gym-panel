import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";
import MemberShell from "../components/MemberShell";
import { formatPersianNumber, formatPersianDate } from "@/lib/formatters";

const ATTENDANCE_STATUS_CONFIG = {
  PRESENT: { label: "حاضر", className: "bg-emerald-50 text-emerald-700 border-emerald-200/60 ring-emerald-500/10" },
  ABSENT: { label: "غایب", className: "bg-rose-50 text-rose-700 border-rose-200/60 ring-rose-500/10" },
  LATE: { label: "تأخیر", className: "bg-amber-50 text-amber-700 border-amber-200/60 ring-amber-500/10" },
  EXCUSED: { label: "موجه", className: "bg-sky-50 text-sky-700 border-sky-200/60 ring-sky-500/10" },
  CANCELLED: { label: "لغو شده", className: "bg-slate-100 text-slate-600 border-slate-200 ring-slate-400/10" },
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

function getGradeLabel(grade) {
  return GRADE_LABELS[grade] || grade || "—";
}

function getTuitionPeriodStatus(period) {
  if (period?.tuition?.deletedAt) {
    return {
      label: "حذف‌شده",
      className: "bg-rose-50 text-rose-700 border-rose-200/60",
    };
  }

  const expired = period?.endDate && new Date() > new Date(period.endDate);
  const sessionsFinished =
    Number(period?.usedSessions || 0) >= Number(period?.totalSessions || 0) &&
    Number(period?.totalSessions || 0) > 0;

  return period?.isActive && !expired && !sessionsFinished
    ? {
        label: "دوره فعال",
        className: "bg-emerald-50 text-emerald-700 border-emerald-200/60",
      }
    : {
        label: "پایان‌یافته",
        className: "bg-slate-50 text-slate-500 border-slate-200/70",
      };
}

// --- کامپوننت‌های رابط کاربری ---

function TuitionPeriodBadge({ period }) {
  const status = getTuitionPeriodStatus(period);
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-tight ${status.className}`}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-current opacity-70" />
      {status.label}
    </span>
  );
}

function StatusBadge({ status }) {
  const conf = ATTENDANCE_STATUS_CONFIG[status] || {
    label: status || "—",
    className: "bg-slate-50 text-slate-600 border-slate-200",
  };

  return (
    <span
      className={`inline-flex items-center rounded-lg border px-2.5 py-1 text-[11px] font-semibold ring-1 ring-inset ${conf.className}`}
    >
      {conf.label}
    </span>
  );
}

function SectionShell({ title, count, description, children }) {
  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)] sm:p-6">
      <div className="flex flex-col gap-1 border-b border-slate-100 pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <h2 className="text-base font-bold text-slate-900 sm:text-lg">
              {title}
            </h2>
            <span className="flex h-5 items-center rounded-full bg-slate-100 px-2 text-[11px] font-semibold text-slate-600">
              {formatNumber(count)}
            </span>
          </div>
          <p className="mt-1 text-xs text-slate-400">{description}</p>
        </div>
      </div>

      <div className="pt-4">{children}</div>
    </section>
  );
}

function MoreRows({ count, children, label }) {
  if (count <= 0) return null;

  return (
    <details className="group mt-3">
      <summary className="flex cursor-pointer list-none items-center justify-center gap-2 rounded-xl border border-slate-200/70 bg-slate-50/70 py-2.5 text-xs font-semibold text-slate-600 transition hover:bg-slate-100/70 hover:text-slate-900 [&::-webkit-details-marker]:hidden">
        <span>{label || `مشاهده ${formatNumber(count)} مورد دیگر`}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="h-3.5 w-3.5 transition-transform duration-200 group-open:rotate-180"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </summary>
      <div className="mt-3 space-y-2">{children}</div>
    </details>
  );
}

function EmptyState({ title, description }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/40 py-10 text-center">
      <div className="mx-auto flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-400">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" className="h-4 w-4">
          <circle cx="12" cy="12" r="10" />
          <line x1="8" y1="12" x2="16" y2="12" />
        </svg>
      </div>
      <p className="mt-3 text-xs font-bold text-slate-700">{title}</p>
      <p className="mt-0.5 text-[11px] text-slate-400">{description}</p>
    </div>
  );
}

// --- ردیف‌ها و کارت‌ها ---

function ClassCard({ enrollment }) {
  const schedules =
  enrollment.class?.type === "PRIVATE" ||
  enrollment.class?.type === "SEMI_PRIVATE"
    ? enrollment.memberSchedules || []
    : enrollment.class?.schedules || [];
  return (
    <article className="group flex flex-col justify-between rounded-xl border border-slate-150 bg-slate-50/40 p-4 transition hover:border-slate-300 hover:bg-white">
      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-bold text-slate-800 group-hover:text-slate-950">
              {enrollment.class?.title || `کلاس #${enrollment.classId}`}
            </h3>
            <div className="mt-1 flex items-center gap-2 text-[11px] text-slate-400">
              <span className="font-medium">
               {enrollment.class?.type === "PRIVATE"
                 ? "خصوصی"
                 : enrollment.class?.type === "SEMI_PRIVATE"
                 ? "نیمه‌خصوصی"
                 : "گروهی"}
                    </span>
              <span>•</span>
              <span>ثبت‌نام: {formatDate(enrollment.createdAt)}</span>
            </div>
          </div>

          <span className="shrink-0 rounded-lg border border-slate-200/80 bg-white px-2 py-1 text-[11px] font-medium text-slate-600">
            {enrollment.class?.coach
              ? `${enrollment.class.coach.firstname} ${enrollment.class.coach.lastname}`
              : "مربی نامشخص"}
          </span>
        </div>

        {schedules.length > 0 && (
          <div className="mt-3.5 flex flex-wrap gap-1.5">
            {schedules.map((schedule) => (
              <span
                key={schedule.id}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-200/60 bg-white px-2 py-1 text-[11px] text-slate-600"
              >
                <span className="font-semibold">{DAY_LABELS[schedule.dayOfWeek] || "روز"}</span>
                <span className="text-slate-300">|</span>
                <span dir="ltr">{schedule.startTime} - {schedule.endTime}</span>
              </span>
            ))}
          </div>
        )}
      </div>
    </article>
  );
}

function TuitionRows({ tuitions, tuitionPeriodMap }) {
  return (
    <div className="space-y-2">
      {tuitions.map((tuition) => {
        const period = tuitionPeriodMap.get(Number(tuition.id));
        const coach = tuition.coach || tuition.class?.coach;

        return (
          <article
            key={tuition.id}
            className="flex flex-col gap-3 rounded-xl border border-slate-150 bg-slate-50/30 p-3.5 text-xs transition hover:border-slate-300 hover:bg-white sm:flex-row sm:items-center sm:justify-between"
          >
            <div className="grid grid-cols-2 gap-3 min-w-0 sm:flex sm:items-center sm:gap-6">
              <div>
                <span className="block text-[11px] text-slate-400">تاریخ پرداخت</span>
                <span className="mt-0.5 block font-bold text-slate-700">
                  {formatDate(tuition.paidAt)}
                </span>
              </div>

              <div>
                <span className="block text-[11px] text-slate-400">کلاس / مربی</span>
                <span className="mt-0.5 block max-w-[140px] truncate font-semibold text-slate-800">
                  {tuition.class?.title || "—"}
                </span>
                <span className="text-[11px] text-slate-400">
                  {coach ? `${coach.firstname || ""} ${coach.lastname || ""}`.trim() : "—"}
                </span>
              </div>

              <div>
                <span className="block text-[11px] text-slate-400">مبلغ دریافتی</span>
                <span className="mt-0.5 block font-extrabold text-slate-900">
                  {formatNumber(tuition.amount)} <span className="text-[11px] font-normal text-slate-400">تومان</span>
                </span>
              </div>

              <div>
                <span className="block text-[11px] text-slate-400">جلسات مصرفی</span>
                <span className="mt-0.5 block font-medium text-slate-700">
                  {period ? (
                    <>
                      <span className="font-bold text-slate-900">{formatNumber(period.usedSessions)}</span>
                      <span className="mx-0.5 text-slate-400">از</span>
                      <span>{formatNumber(period.totalSessions)}</span>
                    </>
                  ) : (
                    "—"
                  )}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between border-t border-slate-100 pt-2 sm:border-0 sm:pt-0">
              <TuitionPeriodBadge period={period} />
            </div>
          </article>
        );
      })}
    </div>
  );
}

function AttendanceRows({ attendances }) {
  return (
    <div className="space-y-1.5">
      {attendances.map((attendance) => (
        <article
          key={attendance.id}
          className="flex flex-col gap-2 rounded-xl border border-slate-150 bg-slate-50/30 px-3.5 py-3 text-xs transition hover:border-slate-300 hover:bg-white sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="flex min-w-0 flex-wrap items-center gap-4 sm:gap-6">
            <div className="w-24 shrink-0">
              <span className="block text-[11px] text-slate-400">تاریخ</span>
              <span className="font-bold text-slate-800">{formatDate(attendance.date)}</span>
            </div>

            <div className="min-w-0">
              <span className="block text-[11px] text-slate-400">کلاس و مدرس</span>
              <div className="flex items-center gap-1.5">
                <span className="truncate font-semibold text-slate-800">{attendance.class?.title || "—"}</span>
                <span className="text-slate-300">/</span>
                <span className="text-[11px] text-slate-500">
                  {attendance.class?.coach
                    ? `${attendance.class.coach.firstname} ${attendance.class.coach.lastname}`
                    : "—"}
                </span>
              </div>
            </div>

            {attendance.note && (
              <div className="max-w-xs truncate text-[11px] text-slate-400">
                توضیح: {attendance.note}
              </div>
            )}
          </div>

          <div className="self-end sm:self-center">
            <StatusBadge status={attendance.status} />
          </div>
        </article>
      ))}
    </div>
  );
}


const GRADE_POINTS = { A_PLUS: 7, A: 6, B_PLUS: 5, B: 4, C_PLUS: 3, C: 2, D: 1 };
const POINT_GRADES = ["", "D", "C", "C_PLUS", "B", "B_PLUS", "A", "A_PLUS"];

/** خلاصه‌ی ارزیابی هر کلاس: تعداد، میانگین و جلسات حاضرِ بدون ارزیابی */
function buildEvaluationSummary(member, evaluations) {
  const evaluatedAttendanceIds = new Set(
    evaluations.map((e) => e.attendanceId).filter(Boolean)
  );
  const map = new Map();
  const get = (classId, title) => {
    if (!map.has(classId)) map.set(classId, { classId, title, points: [], pending: 0 });
    return map.get(classId);
  };
  evaluations.forEach((e) => {
    const cls = e.period?.class;
    const entry = get(e.classId, cls?.title || "—");
    if (GRADE_POINTS[e.grade]) entry.points.push(GRADE_POINTS[e.grade]);
  });
  member.attendances.forEach((a) => {
    if (a.status === "PRESENT" && !evaluatedAttendanceIds.has(a.id)) {
      get(a.classId, a.class?.title || "—").pending += 1;
    }
  });
  return [...map.values()].map((x) => {
    const avg = x.points.length ? x.points.reduce((s, p) => s + p, 0) / x.points.length : 0;
    return { ...x, count: x.points.length, average: avg ? POINT_GRADES[Math.round(avg)] : null };
  });
}

function EvaluationSummary({ items }) {
  if (items.length === 0) return null;
  return (
    <div className="mb-4 grid gap-3 sm:grid-cols-2">
      {items.map((item) => (
        <div key={item.classId} className="rounded-xl border border-slate-100 bg-slate-50/60 p-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="truncate text-sm font-bold text-slate-800">{item.title}</h3>
            <span className="inline-flex min-w-[2.5rem] items-center justify-center rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-extrabold text-white">
              {item.average ? getGradeLabel(item.average) : "—"}
            </span>
          </div>
          <p className="mt-2 text-[11px] font-medium text-slate-500">
            {formatNumber(item.count)} ارزیابی ثبت‌شده · میانگین نمره
          </p>
          {item.pending > 0 && (
            <p className="mt-1 text-[11px] font-bold text-amber-700">
              {formatNumber(item.pending)} جلسه حاضر بدون ارزیابی
            </p>
          )}
        </div>
      ))}
    </div>
  );
}

function EvaluationRows({ evaluations }) {
  return (
    <div className="space-y-2">
      {evaluations.map((evaluation) => (
        <article
          key={evaluation.id}
          className="flex flex-col gap-3 rounded-xl border border-slate-150 bg-slate-50/30 p-3.5 text-xs transition hover:border-slate-300 hover:bg-white sm:flex-row sm:items-center sm:justify-between"
        >
          <div className="grid grid-cols-2 gap-3 sm:flex sm:items-center sm:gap-6">
            <div>
              <span className="block text-[11px] text-slate-400">تاریخ جلسه</span>
              <span className="font-bold text-slate-700">{formatDate(evaluation.attendance?.date)}</span>
            </div>

            <div>
              <span className="block text-[11px] text-slate-400">کلاس</span>
              <span className="font-semibold text-slate-800">{evaluation.period?.class?.title || "—"}</span>
            </div>

            {evaluation.note && (
              <div className="col-span-2 sm:col-span-1">
                <span className="block text-[11px] text-slate-400">نظر مدرس</span>
                <p className="line-clamp-1 text-[11px] text-slate-600">{evaluation.note}</p>
              </div>
            )}
          </div>

          <div className="flex items-center justify-end">
            <span className="inline-flex min-w-[2.5rem] items-center justify-center rounded-lg bg-slate-900 px-2.5 py-1 text-xs font-extrabold text-white">
              {getGradeLabel(evaluation.grade)}
            </span>
          </div>
        </article>
      ))}
    </div>
  );
}

// --- کامپوننت سرور صفحه اصلی ---

export default async function MemberHistoryPage({ params }) {
  const { id } = await params;
  const memberId = Number(id);

  if (!Number.isInteger(memberId)) {
    notFound();
  }

  const member = await prisma.member.findUnique({
    where: { id: memberId },
    include: {
      enrollments: {
        orderBy: { createdAt: "desc" },
        include: {
          memberSchedules: true,
          class: { include: { coach: true, schedules: true } },
        },
      },
      tuitions: {
        orderBy: { paidAt: "desc" },
        include: {
          class: { include: { coach: true } },
          coach: true,
          tuitionPeriods: true,
        },
      },
      tuitionPeriods: {
        orderBy: { startDate: "desc" },
        include: {
          class: { include: { coach: true } },
          tuition: true,
          evaluations: { include: { attendance: true } },
        },
      },
      attendances: {
        orderBy: { date: "desc" },
        include: {
          class: { include: { coach: true } },
        },
      },
    },
  });

  if (!member) {
    notFound();
  }

  // نقشه دوره‌های شهریه جهت دسترسی سریع O(1)
  const tuitionPeriodMap = new Map();
  for (const period of member.tuitionPeriods) {
    if (period.tuitionId && !tuitionPeriodMap.has(period.tuitionId)) {
      tuitionPeriodMap.set(period.tuitionId, period);
    }
  }

  // استخراج ارزیابی‌ها به ترتیب زمان
  const evaluations = member.tuitionPeriods
    .flatMap((p) => p.evaluations.map((e) => ({ ...e, period: p })))
    .sort((a, b) => new Date(b.attendance?.date || 0).getTime() - new Date(a.attendance?.date || 0).getTime());

  // محاسبه آمار کلی
  const totalPaid = member.tuitions.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);
  const attendanceCounts = member.attendances.reduce((acc, item) => {
    acc[item.status] = (acc[item.status] || 0) + 1;
    return acc;
  }, {});

  // دسته‌بندی برای لود تدریجی (Details / Summary)
  const firstClasses = member.enrollments.slice(0, 4);
  const extraClasses = member.enrollments.slice(4);

  const firstTuitions = member.tuitions.slice(0, 5);
  const extraTuitions = member.tuitions.slice(5);

  const firstAttendances = member.attendances.slice(0, 8);
  const extraAttendances = member.attendances.slice(8);

  const evaluationSummary = buildEvaluationSummary(member, evaluations);

  const firstEvaluations = evaluations.slice(0, 5);
  const extraEvaluations = evaluations.slice(5);

  return (
    <MemberShell memberId={member.id} activeTab="history">
      <div className="space-y-6">

        <header className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-[0_1px_3px_rgba(0,0,0,0.03)]">
          {/* شاخص‌های کلیدی (KPIs) */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
              <span className="text-[11px] font-medium text-slate-400">کلاس‌های ثبت‌شده</span>
              <div className="mt-1 text-lg font-extrabold text-slate-900">
                {formatNumber(member.enrollments.length)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
              <span className="text-[11px] font-medium text-slate-400">مجموع پرداختی</span>
              <div className="mt-1 text-lg font-extrabold text-slate-900">
                {formatNumber(totalPaid)} <span className="text-[11px] font-normal text-slate-400">تومان</span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
              <span className="text-[11px] font-medium text-slate-400">تعداد حضور</span>
              <div className="mt-1 text-lg font-extrabold text-emerald-600">
                {formatNumber(attendanceCounts["PRESENT"] || 0)}
              </div>
            </div>

            <div className="rounded-xl border border-slate-100 bg-slate-50/60 p-3.5">
              <span className="text-[11px] font-medium text-slate-400">تعداد غیبت</span>
              <div className="mt-1 text-lg font-extrabold text-rose-500">
                {formatNumber(attendanceCounts["ABSENT"] || 0)}
              </div>
            </div>
          </div>
        </header>

        {/* --- بخش ۱: سوابق کلاس‌ها --- */}
        <SectionShell
          title="کلاس‌های ثبت‌نامی"
          count={member.enrollments.length}
          description="برنامه هفتگی، مربی و نوع کلاس‌های این شاگرد"
        >
          {member.enrollments.length === 0 ? (
            <EmptyState title="کلاسی ثبت نشده" description="این شاگرد در حال حاضر در هیچ کلاسی ثبت‌نام ندارد." />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2">
                {firstClasses.map((enrollment) => (
                  <ClassCard key={enrollment.id} enrollment={enrollment} />
                ))}
              </div>
              <MoreRows count={extraClasses.length} label="مشاهده همه کلاس‌ها">
                <div className="grid gap-3 sm:grid-cols-2">
                  {extraClasses.map((enrollment) => (
                    <ClassCard key={enrollment.id} enrollment={enrollment} />
                  ))}
                </div>
              </MoreRows>
            </>
          )}
        </SectionShell>

        {/* --- بخش ۲: سوابق مالی و شهریه --- */}
        <SectionShell
          title="پرداخت‌های شهریه"
          count={member.tuitions.length}
          description="رسیدهای پرداخت، وضعیت دوره و جلسات مصرف‌شده"
        >
         {member.tuitions.length === 0 ? (
  <EmptyState
    title="شهریه‌ای ثبت نشده"
    description="تاکنون تراکنش شهریه‌ای برای این شاگرد وجود ندارد."
  />
) : (
  <>
    <TuitionRows
      tuitions={firstTuitions}
      tuitionPeriodMap={tuitionPeriodMap}
    />

    <MoreRows
      count={extraTuitions.length}
      label="مشاهده تمام تراکنش‌های شهریه"
    >
      <TuitionRows
        tuitions={extraTuitions}
        tuitionPeriodMap={tuitionPeriodMap}
      />
    </MoreRows>
  </>
)}
        </SectionShell>

        {/* --- بخش ۳: سوابق حضور و غیاب --- */}
        <SectionShell
          title="سوابق حضور و غیاب"
          count={member.attendances.length}
          description="تاریخ حضور، وضعیت و کلاس مربوط به هر جلسه"
        >
          {member.attendances.length === 0 ? (
            <EmptyState title="سابقه‌ای ثبت نشده" description="برای این شاگرد هنوز حضور و غیابی ثبت نشده است." />
          ) : (
            <>
              <AttendanceRows attendances={firstAttendances} />
              <MoreRows count={extraAttendances.length} label="مشاهده همه سوابق حضور و غیاب">
                <AttendanceRows attendances={extraAttendances} />
              </MoreRows>
            </>
          )}
        </SectionShell>

        {/* --- بخش ۴: ارزیابی‌ها --- */}
        <SectionShell
          title="ارزیابی‌ها"
          count={evaluations.length}
          description="ارزیابی‌های ثبت‌شده توسط مربی و نمرات مربوط به هر دوره"
        >
          {evaluations.length === 0 ? (
            <EmptyState title="ارزیابی‌ای ثبت نشده" description="برای این شاگرد هنوز ارزیابی ثبت نشده است." />
          ) : (
            <>
              <EvaluationSummary items={evaluationSummary} />
              <EvaluationRows evaluations={firstEvaluations} />
              <MoreRows count={extraEvaluations.length} label="مشاهده همه ارزیابی‌ها">
                <EvaluationRows evaluations={extraEvaluations} />
              </MoreRows>
            </>
          )}
        </SectionShell>
      </div>
    </MemberShell>
  );
}
