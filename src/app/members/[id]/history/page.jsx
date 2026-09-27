import prisma from "@/lib/prisma";
import { notFound } from "next/navigation";
import { formatPersianNumber, formatPersianDate } from "@/lib/formatters";

const ATTENDANCE_STATUS_LABELS = {
  PRESENT: "حاضر",
  ABSENT: "غایب",
  LATE: "تأخیر",
  EXCUSED: "موجه",
  CANCELLED: "لغو شده",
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
  // اگر خود شهریه حذف شده باشد،
  // وضعیت باید مستقل از وضعیت TuitionPeriod «حذف‌شده» باشد.
  if (period?.tuition?.deletedAt) {
    return {
      label: "حذف‌شده",
      tone: "red",
    };
  }

  const expired =
    period?.endDate &&
    new Date() > new Date(period.endDate);

  const sessionsFinished =
    Number(period?.usedSessions || 0) >=
      Number(period?.totalSessions || 0) &&
    Number(period?.totalSessions || 0) > 0;

  return period?.isActive && !expired && !sessionsFinished
    ? {
        label: "فعال",
        tone: "emerald",
      }
    : {
        label: "پایان‌یافته",
        tone: "slate",
      };
}

function TuitionPeriodBadge({ period }) {
  const status = getTuitionPeriodStatus(period);

  const toneClass = {
    emerald:
      "border-success-100 bg-success-50 text-success-700",

    red:
      "border-danger-100 bg-danger-50 text-danger-700",

    slate:
      "border-neutral-200 bg-neutral-50 text-neutral-500",
  };

  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-black ${
        toneClass[status.tone] || toneClass.slate
      }`}
    >
      {status.label}
    </span>
  );
}

function StatusBadge({ status }) {
  const styles = {
    PRESENT: "border-success-100 bg-success-50 text-success-700",
    ABSENT: "border-danger-100 bg-danger-50 text-danger-700",
    LATE: "border-warning-100 bg-warning-50 text-warning-700",
    EXCUSED: "border-info-100 bg-info-50 text-info-700",
    CANCELLED: "border-neutral-200 bg-neutral-100 text-neutral-600",
  };

  return (
    <span
      className={`inline-flex rounded-full border px-2.5 py-1 text-[10px] font-black ${
        styles[status] || "border-neutral-200 bg-neutral-50 text-neutral-600"
      }`}
    >
      {ATTENDANCE_STATUS_LABELS[status] || status || "—"}
    </span>
  );
}

function SectionIcon({ type }) {
  const paths = {
    classes: (
      <>
        <rect x="4" y="4" width="16" height="16" rx="3" />
        <path d="M8 9h8M8 13h5M8 17h3" />
      </>
    ),
    tuition: (
      <>
        <rect x="3.5" y="5" width="17" height="14" rx="3" />
        <path d="M7 9h10M7 13h4M16 16h.01" />
      </>
    ),
    attendance: (
      <>
        <rect x="4" y="5" width="16" height="15" rx="3" />
        <path d="M8 3v4M16 3v4M7 10h10M8 14l2 2 5-5" />
      </>
    ),
    evaluation: (
      <>
        <path d="m12 3 2.5 5.1 5.5.8-4 4 1 5.6-5-2.7-5 2.7 1-5.6-4-4 5.5-.8L12 3Z" />
      </>
    ),
  };

  return (
    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-white/80 text-accent-600 ring-1 ring-inset ring-accent-100">
      <svg
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.7"
        className="h-5 w-5"
      >
        {paths[type]}
      </svg>
    </span>
  );
}

function SectionShell({
  icon,
  eyebrow,
  title,
  count,
  description,
  children,
}) {
  return (
    <section className="overflow-hidden rounded-[28px] border border-neutral-200/70 bg-white shadow-[0_8px_30px_rgba(100,116,139,0.06)]">
      <div className="border-b border-neutral-100 bg-gradient-to-l from-accent-50/70 via-white to-white p-5 sm:p-6">
        <div className="flex items-center gap-3">
          <SectionIcon type={icon} />

          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-black tracking-wider text-accent-500">
              {eyebrow}
            </div>

            <div className="mt-1 flex flex-wrap items-center gap-2">
              <h2 className="text-base font-black text-neutral-900 sm:text-lg">
                {title}
              </h2>

              <span className="rounded-full bg-accent-100 px-2.5 py-1 text-[10px] font-black text-accent-700">
                {formatNumber(count)}
              </span>
            </div>

            <p className="mt-1 text-[11px] font-medium text-neutral-400">
              {description}
            </p>
          </div>
        </div>

        {children}
      </div>
    </section>
  );
}

function MoreRows({ count, children, label }) {
  if (count <= 0) return null;

  return (
    <details className="mt-3 group">
      <summary className="flex cursor-pointer list-none items-center justify-center gap-2 rounded-2xl border border-accent-100 bg-accent-50/70 px-4 py-3 text-[11px] font-black text-accent-700 transition hover:bg-accent-100 [&::-webkit-details-marker]:hidden">
        <span>{label || `مشاهده ${formatNumber(count)} مورد دیگر`}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          className="h-4 w-4 transition group-open:rotate-180"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="m6 9 6 6 6-6" />
        </svg>
      </summary>

      <div className="mt-3">{children}</div>
    </details>
  );
}

function EmptyState({ title, description }) {
  return (
    <div className="rounded-2xl border border-dashed border-neutral-200 bg-neutral-50/70 px-6 py-10 text-center">
      <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-2xl bg-white text-accent-300 shadow-sm ring-1 ring-neutral-100">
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
      <div className="mt-1 text-xs font-medium text-neutral-400">
        {description}
      </div>
    </div>
  );
}

function AttendanceStats({ counts }) {
  const items = [
    ["PRESENT", "حاضر", "emerald"],
    ["ABSENT", "غایب", "rose"],
    ["EXCUSED", "موجه", "sky"],
    ["CANCELLED", "لغو شده", "slate"],
  ];

  const colors = {
    emerald: "bg-success-50 text-success-700 border-success-100",
    rose: "bg-danger-50 text-danger-700 border-danger-100",
    sky: "bg-info-50 text-info-700 border-info-100",
    slate: "bg-neutral-50 text-neutral-600 border-neutral-200",
  };

  return (
    <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
      {items.map(([key, label, tone]) => (
        <div
          key={key}
          className={`rounded-2xl border px-3 py-3 ${colors[tone]}`}
        >
          <div className="text-[10px] font-bold opacity-70">{label}</div>
          <div className="mt-1 text-lg font-black">
            {formatNumber(counts[key] || 0)}
          </div>
        </div>
      ))}
    </div>
  );
}

function TuitionSummary({ totalPaid, count }) {
  return (
    <div className="mt-5 grid grid-cols-2 gap-2">
      <div className="rounded-2xl border border-primary-100 bg-primary-50/70 p-3">
        <div className="text-[10px] font-bold text-primary-500">مجموع پرداختی</div>
        <div className="mt-1 text-base font-black text-primary-700">
          {formatNumber(totalPaid)}
          <span className="mr-1 text-[9px] text-primary-400">تومان</span>
        </div>
      </div>

      <div className="rounded-2xl border border-accent-100 bg-accent-50/70 p-3">
        <div className="text-[10px] font-bold text-accent-500">تعداد پرداخت</div>
        <div className="mt-1 text-lg font-black text-accent-700">
          {formatNumber(count)}
        </div>
      </div>
    </div>
  );
}

function ClassCard({ enrollment }) {
  const schedules =
    enrollment.class?.type === "PRIVATE"
      ? enrollment.memberSchedules || []
      : enrollment.class?.schedules || [];

  return (
    <article className="rounded-2xl border border-neutral-100 bg-neutral-50/50 p-4 transition hover:border-accent-100 hover:bg-accent-50/30">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <h3 className="truncate text-sm font-black text-neutral-800">
            {enrollment.class?.title || `کلاس #${enrollment.classId}`}
          </h3>

          <div className="mt-1 flex flex-wrap items-center gap-2 text-[10px] font-bold text-neutral-400">
            <span>
              {enrollment.class?.type === "PRIVATE" ? "خصوصی" : "گروهی"}
            </span>
            <span>•</span>
            <span>ثبت‌نام {formatDate(enrollment.createdAt)}</span>
          </div>
        </div>

        <span className="shrink-0 rounded-xl bg-white px-2.5 py-1.5 text-[10px] font-black text-accent-600 ring-1 ring-neutral-100">
          {enrollment.class?.coach
            ? `${enrollment.class.coach.firstname} ${enrollment.class.coach.lastname}`
            : "مربی نامشخص"}
        </span>
      </div>

      {schedules.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-2">
          {schedules.map((schedule) => (
            <span
              key={schedule.id}
              className="rounded-xl border border-white bg-white px-3 py-2 text-[10px] font-bold text-neutral-500 shadow-sm"
            >
              {DAY_LABELS[schedule.dayOfWeek] || "روز نامشخص"}
              <span className="mx-1 text-neutral-300">·</span>
              {schedule.startTime} تا {schedule.endTime}
            </span>
          ))}
        </div>
      )}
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
            className="grid gap-3 rounded-2xl border border-neutral-100 bg-neutral-50/50 p-4 sm:grid-cols-[1.2fr_1.4fr_1.1fr_1fr_auto]"
          >
            <div>
              <div className="text-[10px] font-bold text-neutral-400">تاریخ پرداخت</div>
              <div className="mt-1 text-xs font-black text-neutral-700">
                {formatDate(tuition.paidAt)}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold text-neutral-400">کلاس / مربی</div>
              <div className="mt-1 text-xs font-black text-neutral-700">
                {tuition.class?.title || "—"}
              </div>
              <div className="mt-0.5 text-[10px] font-medium text-neutral-400">
                {coach
                  ? `${coach.firstname || ""} ${coach.lastname || ""}`.trim()
                  : "مربی نامشخص"}
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold text-neutral-400">مبلغ</div>
              <div className="mt-1 text-xs font-black text-primary-700">
                {formatNumber(tuition.amount)} تومان
              </div>
            </div>

            <div>
              <div className="text-[10px] font-bold text-neutral-400">جلسات</div>
              <div className="mt-1 text-xs font-black text-neutral-700">
                {period
                  ? `${formatNumber(period.usedSessions)} از ${formatNumber(period.totalSessions)}`
                  : "—"}
              </div>
            </div>

            <div className="flex items-center justify-start sm:justify-end">
              <TuitionPeriodBadge period={period} />
            </div>

            {tuition.note && (
              <div className="border-t border-neutral-100 pt-3 text-[10px] font-medium text-neutral-400 sm:col-span-5">
                توضیح: {tuition.note}
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
}

function AttendanceRows({ attendances }) {
  return (
    <div className="space-y-2">
      {attendances.map((attendance) => (
        <article
          key={attendance.id}
          className="grid gap-3 rounded-2xl border border-neutral-100 bg-neutral-50/50 p-4 sm:grid-cols-[1fr_1.4fr_1.2fr_auto_1.5fr]"
        >
          <div>
            <div className="text-[10px] font-bold text-neutral-400">تاریخ</div>
            <div className="mt-1 text-xs font-black text-neutral-700">
              {formatDate(attendance.date)}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold text-neutral-400">کلاس</div>
            <div className="mt-1 text-xs font-black text-neutral-700">
              {attendance.class?.title || "—"}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold text-neutral-400">مربی</div>
            <div className="mt-1 text-xs font-medium text-neutral-500">
              {attendance.class?.coach
                ? `${attendance.class.coach.firstname || ""} ${attendance.class.coach.lastname || ""}`.trim()
                : "—"}
            </div>
          </div>

          <div>
            <div className="mb-1 text-[10px] font-bold text-neutral-400">وضعیت</div>
            <StatusBadge status={attendance.status} />
          </div>

          <div>
            <div className="text-[10px] font-bold text-neutral-400">توضیح</div>
            <div className="mt-1 text-[10px] font-medium text-neutral-500">
              {attendance.note || "—"}
            </div>
          </div>
        </article>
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
          className="grid gap-3 rounded-2xl border border-neutral-100 bg-neutral-50/50 p-4 sm:grid-cols-[1fr_1.3fr_1.5fr_auto_1.6fr]"
        >
          <div>
            <div className="text-[10px] font-bold text-neutral-400">تاریخ ثبت</div>
            <div className="mt-1 text-xs font-black text-neutral-700">
              {formatDate(evaluation.createdAt)}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold text-neutral-400">کلاس</div>
            <div className="mt-1 text-xs font-black text-neutral-700">
              {evaluation.period?.class?.title || "—"}
            </div>
          </div>

          <div>
            <div className="text-[10px] font-bold text-neutral-400">دوره</div>
            <div className="mt-1 text-[10px] font-medium text-neutral-500">
              {evaluation.period?.startDate
                ? `${formatDate(evaluation.period.startDate)} تا ${formatDate(
                    evaluation.period.endDate
                  )}`
                : "—"}
            </div>
          </div>

          <div>
            <div className="mb-1 text-[10px] font-bold text-neutral-400">نمره</div>
            <span className="inline-flex rounded-xl border border-accent-100 bg-accent-50 px-3 py-1.5 text-xs font-black text-accent-700">
              {getGradeLabel(evaluation.grade)}
            </span>
          </div>

          <div>
            <div className="text-[10px] font-bold text-neutral-400">توضیح مدرس</div>
            <div className="mt-1 text-[10px] font-medium text-neutral-500">
              {evaluation.note || "—"}
            </div>
          </div>
        </article>
      ))}
    </div>
  );
}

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
          evaluations: true,
        },
      },
      attendances: {
        orderBy: { date: "desc" },
        include: { class: { include: { coach: true } } },
      },
    },
  });

  if (!member) {
    notFound();
  }

  const evaluations = member.tuitionPeriods.flatMap((period) =>
    (period.evaluations || []).map((evaluation) => ({
      ...evaluation,
      period,
    }))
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

  const firstClasses = member.enrollments.slice(0, 5);
  const extraClasses = member.enrollments.slice(5);

  const firstTuitions = member.tuitions.slice(0, 5);
  const extraTuitions = member.tuitions.slice(5);

  const firstAttendances = member.attendances.slice(0, 10);
  const extraAttendances = member.attendances.slice(10);

  const firstEvaluations = evaluations.slice(0, 5);
  const extraEvaluations = evaluations.slice(5);

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-gradient-to-b from-accent-50/50 via-neutral-50 to-neutral-50 p-4 font-sans text-right antialiased md:p-8"
    >
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header */}
        <header className="overflow-hidden rounded-[30px] border border-accent-100 bg-white shadow-[0_10px_40px_rgba(139,92,246,0.08)]">
          <div className="relative overflow-hidden bg-gradient-to-l from-accent-100 via-primary-50 to-info-50 p-5 sm:p-7">
            <div className="pointer-events-none absolute -left-12 -top-16 h-44 w-44 rounded-full bg-accent-200/40 blur-2xl" />
            <div className="pointer-events-none absolute -bottom-20 right-16 h-52 w-52 rounded-full bg-info-200/40 blur-3xl" />

            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-[22px] bg-white/80 text-xl font-black text-accent-600 shadow-sm ring-1 ring-white">
                  {(member.firstname || "?").slice(0, 1)}
                  {(member.lastname || "").slice(0, 1)}
                </div>

                <div>
                  <div className="text-[10px] font-black tracking-wider text-accent-500">
                    پرونده شاگرد · سوابق کامل
                  </div>

                  <h1 className="mt-1 text-2xl font-black text-neutral-900 sm:text-3xl">
                    {member.firstname} {member.lastname}
                  </h1>

                  <div className="mt-2 flex flex-wrap gap-2">
                    <span className="rounded-full bg-white/80 px-3 py-1 text-[10px] font-black text-neutral-500">
                      کد شاگرد: {member.id}
                    </span>
                    <span className="rounded-full bg-success-50 px-3 py-1 text-[10px] font-black text-success-700">
                      پرونده فعال
                    </span>
                  </div>
                </div>
              </div>

              <a
                href={`/members/${member.id}`}
                className="inline-flex h-10 items-center justify-center rounded-2xl border border-accent-100 bg-white/80 px-5 text-xs font-black text-accent-700 shadow-sm transition hover:bg-white hover:shadow-md"
              >
                بازگشت به جزئیات
              </a>
            </div>
          </div>

          <div className="grid grid-cols-2 divide-x divide-x-reverse divide-neutral-100 sm:grid-cols-4">
            <div className="p-4">
              <div className="text-[10px] font-bold text-neutral-400">کلاس‌ها</div>
              <div className="mt-1 text-xl font-black text-accent-600">
                {formatNumber(member.enrollments.length)}
              </div>
            </div>
            <div className="border-t border-neutral-100 p-4 sm:border-t-0">
              <div className="text-[10px] font-bold text-neutral-400">پرداخت‌ها</div>
              <div className="mt-1 text-xl font-black text-primary-600">
                {formatNumber(member.tuitions.length)}
              </div>
            </div>
            <div className="border-t border-neutral-100 p-4 sm:border-t-0">
              <div className="text-[10px] font-bold text-neutral-400">جلسات</div>
              <div className="mt-1 text-xl font-black text-info-600">
                {formatNumber(member.attendances.length)}
              </div>
            </div>
            <div className="border-t border-neutral-100 p-4 sm:border-t-0">
              <div className="text-[10px] font-bold text-neutral-400">مجموع پرداختی</div>
              <div className="mt-1 text-base font-black text-success-600">
                {formatNumber(totalPaid)}
                <span className="mr-1 text-[9px] font-bold text-neutral-400">تومان</span>
              </div>
            </div>
          </div>
        </header>

        {/* Classes */}
        <SectionShell
          icon="classes"
          eyebrow="ACADEMIC"
          title="سوابق کلاس‌ها"
          count={member.enrollments.length}
          description="ثبت‌نام‌ها، مربی، نوع کلاس و برنامه شاگرد"
        >
          <div className="mt-5">
            {member.enrollments.length === 0 ? (
              <EmptyState
                title="سابقه کلاسی وجود ندارد"
                description="هنوز ثبت‌نامی برای این شاگرد ثبت نشده است."
              />
            ) : (
              <>
                <div className="grid gap-2.5 md:grid-cols-2">
                  {firstClasses.map((enrollment) => (
                    <ClassCard key={enrollment.id} enrollment={enrollment} />
                  ))}
                </div>

                <MoreRows
                  count={extraClasses.length}
                  label="مشاهده همه کلاس‌ها"
                >
                  <div className="grid gap-2.5 md:grid-cols-2">
                    {extraClasses.map((enrollment) => (
                      <ClassCard key={enrollment.id} enrollment={enrollment} />
                    ))}
                  </div>
                </MoreRows>
              </>
            )}
          </div>
        </SectionShell>

        {/* Tuition */}
        <SectionShell
          icon="tuition"
          eyebrow="FINANCIAL"
          title="سوابق شهریه"
          count={member.tuitions.length}
          description="پرداخت‌ها، مبالغ، وضعیت دوره و جلسات مصرف‌شده"
        >
          <TuitionSummary totalPaid={totalPaid} count={member.tuitions.length} />

          <div className="mt-4">
            {member.tuitions.length === 0 ? (
              <EmptyState
                title="پرداختی ثبت نشده است"
                description="برای این شاگرد هنوز شهریه‌ای ثبت نشده است."
              />
            ) : (
              <>
                <TuitionRows
                  tuitions={firstTuitions}
                  tuitionPeriodMap={tuitionPeriodMap}
                />

                <MoreRows
                  count={extraTuitions.length}
                  label="مشاهده همه پرداخت‌ها"
                >
                  <TuitionRows
                    tuitions={extraTuitions}
                    tuitionPeriodMap={tuitionPeriodMap}
                  />
                </MoreRows>
              </>
            )}
          </div>
        </SectionShell>

        {/* Attendance */}
        <SectionShell
          icon="attendance"
          eyebrow="ATTENDANCE"
          title="سوابق حضور و غیاب"
          count={member.attendances.length}
          description="آخرین جلسات ثبت‌شده و وضعیت حضور شاگرد"
        >
          <AttendanceStats counts={attendanceCounts} />

          <div className="mt-4">
            {member.attendances.length === 0 ? (
              <EmptyState
                title="سابقه حضور و غیاب وجود ندارد"
                description="هنوز حضوری برای این شاگرد ثبت نشده است."
              />
            ) : (
              <>
                <AttendanceRows attendances={firstAttendances} />

                <MoreRows
                  count={extraAttendances.length}
                  label="مشاهده همه حضور و غیاب"
                >
                  <AttendanceRows attendances={extraAttendances} />
                </MoreRows>
              </>
            )}
          </div>
        </SectionShell>

        {/* Evaluations */}
        <SectionShell
          icon="evaluation"
          eyebrow="EVALUATION"
          title="سوابق ارزیابی"
          count={evaluations.length}
          description="ارزیابی‌های ثبت‌شده برای دوره‌های آموزشی"
        >
          <div className="mt-5">
            {evaluations.length === 0 ? (
              <EmptyState
                title="ارزیابی ثبت نشده است"
                description="هنوز ارزیابی‌ای برای این شاگرد ثبت نشده است."
              />
            ) : (
              <>
                <EvaluationRows evaluations={firstEvaluations} />

                <MoreRows
                  count={extraEvaluations.length}
                  label="مشاهده همه ارزیابی‌ها"
                >
                  <EvaluationRows evaluations={extraEvaluations} />
                </MoreRows>
              </>
            )}
          </div>
        </SectionShell>
      </div>
    </main>
  );
}
