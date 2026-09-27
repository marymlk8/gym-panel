
import prisma from "@/lib/prisma";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { notFound } from "next/navigation";

import AttendanceForm from "./components/AttendanceForm";
import AddPastAttendanceCard from "./components/AddPastAttendanceCard";
import AttendanceList from "./components/AttendanceList";
import EvaluationForm from "./components/EvaluationForm";
import TuitionForm from "./components/TuitionForm";

import MemberActionsWrapper from "./MemberActionsWrapper";
import MemberEnrollmentManager from "./components/MemberEnrollmentManager";
import { makeSafeMember } from "@/lib/safeMember";

import {
  toPersianDigits,
  formatPersianNumber,
  formatPersianDate,
} from "@/lib/formatters";

/* ============================================================
   Dictionary Helpers
============================================================ */

const LEVEL_LABELS = {
  BEGINNER: "مبتدی",
  ELEMENTARY: "مقدماتی",
  INTERMEDIATE: "متوسط",
  UPPER_INTERMEDIATE: "فوق متوسط",
  ADVANCED: "پیشرفته",
  PROFESSIONAL: "حرفه‌ای",
};

const EDUCATION_LABELS = {
  member: "شاگرد",
  CURRENTLY_STUDYING: "در حال تحصیل",
  DIPLOMA: "دیپلم",
  ASSOCIATE: "کاردانی",
  BACHELOR: "کارشناسی",
  MASTER: "کارشناسی ارشد",
  PHD: "دکترا",
};

const MARITAL_STATUS_LABELS = {
  SINGLE: "مجرد",
  MARRIED: "متاهل",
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

/* ============================================================
   UI Components
============================================================ */

function InfoRow({ label, value }) {
  return (
    <div className="flex items-center justify-between border-b border-neutral-50 py-2.5 last:border-0">
      <span className="text-xs font-medium text-neutral-400">
        {label}:
      </span>

      <span className="max-w-[65%] text-left text-xs font-bold text-neutral-700">
        {value || "—"}
      </span>
    </div>
  );
}

function SectionCard({
  title,
  icon,
  children,
  className = "",
}) {
  return (
    <div
      className={`rounded-3xl border border-neutral-100 bg-white p-6 shadow-sm ${className}`}
    >
      <div className="mb-4 flex items-center gap-2.5 border-b border-neutral-100 pb-3">
        <span className="text-lg text-neutral-500">
          {icon}
        </span>

        <h2 className="text-sm font-bold text-neutral-800">
          {title}
        </h2>
      </div>

      {children}
    </div>
  );
}

function MetricCard({
  label,
  value,
  suffix,
  tone = "neutral",
}) {
  const toneClasses = {
    neutral: "text-neutral-800",
    green: "text-success-600",
    blue: "text-info-600",
    violet: "text-primary-600",
  };

  return (
    <div className="flex flex-col justify-center rounded-2xl border border-neutral-100 bg-white p-4 text-center shadow-sm">
      <span className="text-[11px] font-semibold text-neutral-400">
        {label}
      </span>

      <div className="mt-2 flex items-baseline justify-center gap-1">
        <span
          className={`text-xl font-black ${
            toneClasses[tone] || toneClasses.neutral
          }`}
        >
          {value}
        </span>

        {suffix && (
          <span className="text-[10px] font-bold text-neutral-400">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

function getGradeLabel(grade) {
  const labels = {
    A_PLUS: "A+",
    A: "A",
    B_PLUS: "B+",
    B: "B",
    C_PLUS: "C+",
    C: "C",
    D: "D",
  };

  return labels[grade] || grade || "—";
}

function getGradeTone(grade) {
  if (grade === "A_PLUS") {
    return "bg-success-500";
  }

  if (grade === "A") {
    return "bg-success-400";
  }

  if (grade === "B_PLUS") {
    return "bg-info-500";
  }

  if (grade === "B") {
    return "bg-info-400";
  }

  if (grade === "C_PLUS") {
    return "bg-warning-500";
  }

  if (grade === "C") {
    return "bg-warning-400";
  }

  return "bg-neutral-400";
}

function EvaluationTrend({
  evaluations = [],
  totalSessions = 0,
  evaluationTotal = 0,
}) {
  const completed = evaluations.length;
  const denominator = Math.max(totalSessions || 0, 0);

  const progress = denominator
    ? Math.min(
        100,
        Math.round((completed / denominator) * 100)
      )
    : 0;

  return (
    <div className="rounded-2xl border border-primary-100 bg-white p-4">
      <div className="mb-3 flex items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold text-neutral-500">
            پیشرفت ارزیابی
          </p>

          <p className="mt-1 text-[11px] text-neutral-400">
            ارزیابی هر جلسه به همان حضور و غیاب جلسه متصل است.
          </p>
        </div>

        <span className="rounded-xl bg-primary-50 px-3 py-1.5 text-[11px] font-black text-primary-700">
          {formatPersianNumber(completed)} /{" "}
          {formatPersianNumber(denominator)}
        </span>
      </div>

      <div className="h-2.5 overflow-hidden rounded-full bg-neutral-100">
        <div
          className="h-full rounded-full bg-accent-500 transition-all duration-300"
          style={{
            width: `${progress}%`,
          }}
        />
      </div>

      {evaluations.length > 0 ? (
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {evaluations.map((evaluation, index) => (
            <div
              key={evaluation.id}
              className="flex items-center gap-2 rounded-xl border border-neutral-100 bg-neutral-50 px-3 py-2"
            >
              <span
                className={`h-2.5 w-2.5 rounded-full ${getGradeTone(
                  evaluation.grade
                )}`}
              />

              <span className="text-sm font-black text-neutral-800">
                {getGradeLabel(evaluation.grade)}
              </span>

              <span className="text-[10px] font-medium text-neutral-400">
                جلسه {formatPersianNumber(index + 1)}
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-xs font-bold text-neutral-400">
          هنوز ارزیابی‌ای برای جلسات این دوره ثبت نشده است.
        </p>
      )}
    </div>
  );
}

function LatestTuitionCard({
  tuition,
  period,
}) {
  if (!tuition) {
    return (
      <div className="rounded-2xl border border-dashed border-neutral-200 bg-white px-4 py-5">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-bold text-neutral-700">
              هنوز شهریه‌ای برای این کلاس ثبت نشده است.
            </p>

            <p className="mt-1 text-[11px] text-neutral-400">
              برای فعال شدن دوره، اولین پرداخت را ثبت کنید.
            </p>
          </div>

          <span className="rounded-xl bg-warning-50 px-3 py-2 text-[11px] font-bold text-warning-700">
            بدون شهریه
          </span>
        </div>
      </div>
    );
  }

  const paymentMethodLabels = {
    CASH: "نقدی",
    POS: "کارتخوان",
    ONLINE: "آنلاین",
  };

  const paidAt = tuition.paidAt
    ? formatPersianDate(tuition.paidAt)
    : "—";

  const usedSessions = period
    ? Number(period.usedSessions || 0)
    : 0;

  const totalSessions = period
    ? Number(period.totalSessions || 0)
    : 0;

  const remainingSessions = Math.max(
    totalSessions - usedSessions,
    0
  );

  const expired =
    period?.endDate &&
    new Date() > new Date(period.endDate);

  const sessionsFinished =
    period &&
    usedSessions >= totalSessions &&
    totalSessions > 0;

  const periodActive =
    Boolean(period?.isActive) &&
    !expired &&
    !sessionsFinished;

  return (
    <div className="rounded-2xl border border-neutral-100 bg-white p-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-black text-neutral-900">
              {formatPersianNumber(tuition.amount)}
            </span>

            <span className="text-[11px] font-bold text-neutral-400">
              تومان
            </span>

            <span
              className={`rounded-xl px-2.5 py-1 text-[10px] font-black ${
                periodActive
                  ? "bg-success-50 text-success-700"
                  : "bg-neutral-100 text-neutral-500"
              }`}
            >
              {periodActive
                ? "دوره فعال"
                : "پایان‌یافته"}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-neutral-400">
            <span>
              پرداخت: {paidAt}
            </span>

            <span>
              روش:{" "}
              {paymentMethodLabels[
                tuition.paymentMethod
              ] ||
                tuition.paymentMethod ||
                "—"}
            </span>
          </div>
        </div>

        {period && (
          <div className="grid grid-cols-3 gap-2 sm:min-w-[300px]">
            <div className="rounded-xl bg-neutral-50 px-3 py-2 text-center">
              <div className="text-[10px] font-semibold text-neutral-400">
                کل
              </div>

              <div className="mt-1 text-sm font-black text-neutral-700">
                {formatPersianNumber(totalSessions)}
              </div>
            </div>

            <div className="rounded-xl bg-info-50 px-3 py-2 text-center">
              <div className="text-[10px] font-semibold text-info-400">
                استفاده
              </div>

              <div className="mt-1 text-sm font-black text-info-700">
                {formatPersianNumber(usedSessions)}
              </div>
            </div>

            <div className="rounded-xl bg-primary-50 px-3 py-2 text-center">
              <div className="text-[10px] font-semibold text-primary-400">
                باقی‌مانده
              </div>

              <div className="mt-1 text-sm font-black text-primary-700">
                {formatPersianNumber(remainingSessions)}
              </div>
            </div>
          </div>
        )}
      </div>

      {tuition.note && (
        <div className="mt-3 rounded-xl bg-neutral-50 px-3 py-2 text-[11px] font-medium text-neutral-500">
          {tuition.note}
        </div>
      )}
    </div>
  );
}

function QuickAction({
  icon,
  label,
  variant = "default",
  href = "#",
}) {
  const styles = {
    primary:
      "border-primary-600 bg-primary-600 text-white shadow-sm hover:bg-primary-700",
    success:
      "border-success-500 bg-success-500 text-white shadow-sm hover:bg-success-600",
    default:
      "border-neutral-200 bg-white text-neutral-700 hover:border-neutral-300 hover:bg-neutral-50",
  };

  return (
    <a
      href={href}
      className={`inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border px-4 text-xs font-bold transition duration-150 hover:-translate-y-0.5 active:scale-95 ${styles[variant]}`}
    >
      <span>{icon}</span>
      <span>{label}</span>
    </a>
  );
}

/* ============================================================
   Main Page Component
============================================================ */

export default async function MemberDetailsPage({
  params,
  searchParams,
}) {
  const { id } = await params;

  const query = searchParams
    ? await searchParams
    : {};

  const attendanceClassId =
    query.attendanceClassId || "";

  const attendanceDate =
    query.attendanceDate || "";

  const attendanceScheduleId =
    query.attendanceScheduleId || "";

  const attendanceScheduleType =
    query.attendanceScheduleType || "";

  const targetClassId =
    Number(attendanceClassId) || 0;

  const memberId = Number(id);

  if (isNaN(memberId)) {
    notFound();
  }

  /* ============================================================
     دریافت اطلاعات کامل شاگرد
  ============================================================ */

  const member = await prisma.member.findUnique({
    where: {
      id: memberId,
    },

    include: {
      enrollments: {
        include: {
          memberSchedules: true,

          class: {
            include: {
              coach: true,
              schedules: true,
            },
          },
        },
      },

      attendances: {
        orderBy: {
          date: "desc",
        },

        include: {
          class: {
            include: {
              coach: true,
            },
          },
        },
      },

      tuitions: {
        orderBy: {
          paidAt: "desc",
        },

        include: {
          class: true,
          coach: true,
        },
      },

      evaluations: {
        orderBy: {
          id: "desc",
        },

        include: {
          attendance: {
            select: {
              id: true,
              date: true,
              status: true,
              classScheduleId: true,
              memberScheduleId: true,
            },
          },
        },
      },

      bodyMeasurements: {
        orderBy: {
          createdAt: "desc",
        },

        include: {
          tuitionPeriod: {
            select: {
              id: true,
              startDate: true,
              endDate: true,
            },
          },
        },
      },

      tuitionPeriods: {
        orderBy: {
          startDate: "desc",
        },

        include: {
          class: true,
          tuition: true,
          evaluations: true,
        },
      },
    },
  });

  if (!member) {
    notFound();
  }

  /* ============================================================
     دریافت لیست همه کلاس‌ها
  ============================================================ */

  const allClasses = await prisma.class.findMany({
    include: {
      coach: true,
    },

    orderBy: {
      title: "asc",
    },
  });

  const safeAllClasses = allClasses.map((cls) => ({
    ...cls,

    tuitionAmount:
      cls.tuitionAmount != null
        ? Number(cls.tuitionAmount)
        : null,

    totalSessions:
      cls.totalSessions != null
        ? Number(cls.totalSessions)
        : null,
  }));

  const safeMember =
    makeSafeMember(member);

  /* ============================================================
     اطلاعات پایه شاگرد
  ============================================================ */

  const rawPhoto =
    member.photo ||
    member.profileImage ||
    member.avatar ||
    member.image ||
    safeMember.photo ||
    safeMember.profileImage ||
    safeMember.avatar ||
    safeMember.image ||
    null;

  const memberPhoto =
    rawPhoto &&
    typeof rawPhoto === "string" &&
    !rawPhoto.startsWith("http") &&
    !rawPhoto.startsWith("/")
      ? `/${rawPhoto}`
      : rawPhoto;

  const memberLevel =
    LEVEL_LABELS[
      safeMember.level || member.level
    ] ||
    safeMember.level ||
    "تعیین نشده";

  const rawEduLevel =
    safeMember.educationLevel ||
    member.educationLevel;

  const memberEduLevel =
    EDUCATION_LABELS[rawEduLevel] ||
    rawEduLevel ||
    "—";

  const memberEduField =
    safeMember.educationField ||
    member.educationField ||
    "";

  const fullEducation =
    memberEduField
      ? `${memberEduLevel} (${memberEduField})`
      : memberEduLevel;

  const maritalStatus =
    MARITAL_STATUS_LABELS[
      safeMember.maritalStatus ||
        member.maritalStatus
    ] ||
    safeMember.maritalStatus ||
    member.maritalStatus ||
    "مجرد";

  const rawTraits =
    safeMember.traits || member.traits;

  const memberTraits =
    Array.isArray(rawTraits)
      ? rawTraits
      : typeof rawTraits === "string" &&
        rawTraits.length > 0
      ? rawTraits
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean)
      : [];

  const learningGoal =
    safeMember.learningGoal ||
    member.learningGoal ||
    safeMember.goal ||
    member.goal ||
    "—";

  const strengths =
    safeMember.strengths ||
    member.strengths ||
    safeMember.strength ||
    member.strength ||
    "—";

  const attentionNeeds =
    safeMember.attentionNeeds ||
    member.attentionNeeds ||
    safeMember.needs ||
    member.needs ||
    "—";

  const notes =
    safeMember.notes ||
    member.notes ||
    "—";

  /* ============================================================
     اطلاعات مرتبط
  ============================================================ */

  const currentEnrollments =
    safeMember.enrollments || [];

  const tuitions =
    safeMember.tuitions || [];

  const tuitionPeriods =
    safeMember.tuitionPeriods || [];

  const attendances =
    safeMember.attendances || [];

  const bodyMeasurements =
    member.bodyMeasurements || [];

  /* ============================================================
     کلاس‌های فعلی
  ============================================================ */

  const currentClassIds = new Set(
    currentEnrollments.map((enrollment) =>
      Number(
        enrollment.classId ||
          enrollment.class?.id
      )
    )
  );

  const classCards =
    currentEnrollments.map(
      (enrollment) => {
        const classItem =
          enrollment.class;

        const classId = Number(
          enrollment.classId ||
            classItem?.id
        );

        const schedules =
          classItem?.type === "PRIVATE"
            ? enrollment.memberSchedules || []
            : classItem?.schedules || [];

        const classTuitions =
          tuitions.filter(
            (tuition) =>
              Number(tuition.classId) ===
              classId
          );

        const classPeriods =
          tuitionPeriods.filter(
            (period) =>
              Number(period.classId) ===
              classId
          );

        const now = new Date();

        const activePeriod =
          classPeriods.find((period) => {
            if (!period.isActive) {
              return false;
            }

            const endDate =
              period.endDate
                ? new Date(period.endDate)
                : null;

            const sessionsFinished =
              Number(
                period.usedSessions || 0
              ) >=
              Number(
                period.totalSessions || 0
              );

            const expired =
              endDate && now > endDate;

            return !(
              expired ||
              sessionsFinished
            );
          }) || null;

        const evaluationPeriod =
          activePeriod ||
          classPeriods[0] ||
          null;

        const classAttendances =
          attendances.filter(
            (attendance) =>
              Number(attendance.classId) ===
              classId
          );

        const periodAttendances =
          evaluationPeriod
            ? classAttendances
                .filter(
                  (attendance) =>
                    Number(
                      attendance.tuitionPeriodId
                    ) ===
                      Number(
                        evaluationPeriod.id
                      ) &&
                    [
                      "PRESENT",
                      "ABSENT",
                      "EXCUSED",
                    ].includes(
                      attendance.status
                    )
                )
                .sort(
                  (a, b) =>
                    new Date(
                      a.date
                    ).getTime() -
                    new Date(
                      b.date
                    ).getTime()
                )
            : [];

        const evaluationByAttendanceId =
          new Map(
            (member.evaluations || [])
              .filter(
                (evaluation) =>
                  evaluation.attendance
                    ?.id != null
              )
              .map(
                (evaluation) => [
                  Number(
                    evaluation.attendance.id
                  ),
                  evaluation,
                ]
              )
          );

        const periodEvaluations =
          periodAttendances
            .map(
              (attendance) =>
                evaluationByAttendanceId.get(
                  Number(attendance.id)
                )
            )
            .filter(Boolean);

        const evaluationCount =
          periodEvaluations.length;

        const evaluationTotal =
          periodAttendances.length;

        const latestUnratedPresentAttendance =
          periodAttendances.find(
            (attendance) =>
              attendance.status ===
                "PRESENT" &&
              !evaluationByAttendanceId.has(
                Number(attendance.id)
              )
          ) || null;

        const previousPeriod = null;
        const previousEvaluation = null;

        const currentEvaluation =
          latestUnratedPresentAttendance
            ? evaluationByAttendanceId.get(
                Number(
                  latestUnratedPresentAttendance.id
                )
              ) || null
            : periodEvaluations[
                periodEvaluations.length - 1
              ] || null;

        const displayPeriod =
          activePeriod ||
          classPeriods[0] ||
          null;

        const linkedUsedSessions =
          displayPeriod
            ? classAttendances.filter(
                (attendance) =>
                  Number(
                    attendance.tuitionPeriodId
                  ) ===
                    Number(
                      displayPeriod.id
                    ) &&
                  attendance.status !==
                    "CANCELLED"
              ).length
            : 0;

        const usedSessions =
          displayPeriod
            ? Math.max(
                Number(
                  displayPeriod.usedSessions ||
                    0
                ),
                linkedUsedSessions
              )
            : 0;

        const totalSessions =
          displayPeriod
            ? Number(
                displayPeriod.totalSessions ||
                  0
              )
            : 0;

        const remainingSessions =
          Math.max(
            totalSessions -
              usedSessions,
            0
          );

        const totalPaid =
          classTuitions.reduce(
            (sum, tuition) =>
              sum +
              (Number(
                tuition.amount
              ) || 0),
            0
          );

        const classEvaluationPeriodIds =
          new Set(
            classPeriods.map((period) =>
              Number(period.id)
            )
          );

        const evaluationHistory =
          (member.evaluations || [])
            .filter((evaluation) =>
              classEvaluationPeriodIds.has(
                Number(
                  evaluation.tuitionPeriodId
                )
              )
            )
            .sort((a, b) => {
              const aDate =
                a.attendance?.date ||
                a.createdAt ||
                0;

              const bDate =
                b.attendance?.date ||
                b.createdAt ||
                0;

              return (
                new Date(
                  aDate
                ).getTime() -
                new Date(
                  bDate
                ).getTime()
              );
            });

        const latestTuition =
          classTuitions[0] || null;

        const latestTuitionPeriod =
          latestTuition
            ? classPeriods.find(
                (period) =>
                  Number(
                    period.tuitionId
                  ) ===
                  Number(
                    latestTuition.id
                  )
              ) || null
            : null;

        return {
          type: "current",
          enrollment,
          classItem,
          classId,
          coach:
            classItem?.coach || null,
          schedules,
          classTuitions,
          classPeriods,
          activePeriod,
          evaluationPeriod,
          displayPeriod,
          previousPeriod,
          previousEvaluation,
          currentEvaluation,
          classAttendances,
          usedSessions,
          totalSessions,
          remainingSessions,
          totalPaid,
          evaluationHistory,
          evaluationCount,
          evaluationTotal,
          latestUnratedPresentAttendance,
          latestTuition,
          latestTuitionPeriod,
        };
      }
    );

  /* ============================================================
     کلاس‌های گذشته
  ============================================================ */

  const historicalClassIds =
    new Set([
      ...tuitions
        .map((tuition) =>
          Number(tuition.classId)
        )
        .filter(Boolean),

      ...tuitionPeriods
        .map((period) =>
          Number(period.classId)
        )
        .filter(Boolean),

      ...attendances
        .map((attendance) =>
          Number(attendance.classId)
        )
        .filter(Boolean),
    ]);

  const pastClassIds =
    [...historicalClassIds].filter(
      (classId) =>
        !currentClassIds.has(classId)
    );

  const pastClassCards =
    pastClassIds
      .map((classId) => {
        const classItem =
          allClasses.find(
            (item) =>
              Number(item.id) ===
              classId
          );

        const classTuitions =
          tuitions.filter(
            (tuition) =>
              Number(tuition.classId) ===
              classId
          );

        const classPeriods =
          tuitionPeriods.filter(
            (period) =>
              Number(period.classId) ===
              classId
          );

        const classAttendances =
          attendances.filter(
            (attendance) =>
              Number(attendance.classId) ===
              classId
          );

        const latestPeriod =
          classPeriods[0] || null;

        const usedSessions =
          latestPeriod
            ? Number(
                latestPeriod.usedSessions ||
                  0
              )
            : 0;

        const totalSessions =
          latestPeriod
            ? Number(
                latestPeriod.totalSessions ||
                  0
              )
            : 0;

        const remainingSessions =
          Math.max(
            totalSessions -
              usedSessions,
            0
          );

        const totalPaid =
          classTuitions.reduce(
            (sum, tuition) =>
              sum +
              (Number(
                tuition.amount
              ) || 0),
            0
          );

        return {
          type: "past",
          enrollment: null,
          classItem,
          classId,
          coach:
            classItem?.coach || null,
          schedules: [],
          classTuitions,
          classPeriods,
          activePeriod: null,
          classAttendances,
          usedSessions,
          totalSessions,
          remainingSessions,
          totalPaid,
        };
      })
      .filter(
        (card) => card.classItem
      );

  const isMemberActive =
    classCards.some(
      (card) =>
        card.activePeriod !== null
    );

  return (
    <main
      className="min-h-screen bg-background p-4 text-right font-sans antialiased md:p-8"
      dir="rtl"
    >
      <div className="mx-auto max-w-7xl space-y-6">

        {/* ========================================================
            هدر مشخصات کلی شاگرد
        ======================================================== */}

        <section className="rounded-3xl border border-neutral-100 bg-white p-6 shadow-sm">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-5">
              <div className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-primary-100 bg-primary-50 shadow-md">
                {memberPhoto ? (
                  <img
                    src={memberPhoto}
                    alt={`${safeMember.firstname || ""} ${
                      safeMember.lastname || ""
                    }`}
                    className="h-full w-full object-cover object-center"
                  />
                ) : (
                  <span className="text-2xl font-black text-primary-600">
                    {safeMember.firstname?.charAt(
                      0
                    ) || "ه"}
                  </span>
                )}
              </div>

              <div>
                <div className="flex items-center gap-3">
                  <h1 className="text-2xl font-black tracking-tight text-neutral-900">
                    {safeMember.firstname}{" "}
                    {safeMember.lastname}
                  </h1>

                  <span
                    className={`rounded-full px-3 py-0.5 text-xs font-bold ${
                      isMemberActive
                        ? "bg-success-50 text-success-600"
                        : "bg-neutral-100 text-neutral-500"
                    }`}
                  >
                    {isMemberActive
                      ? "فعال"
                      : "غیرفعال"}
                  </span>
                </div>

                <p className="mt-1 text-xs font-medium text-neutral-400">
                  کد شاگرد:{" "}
                  {toPersianDigits(
                    safeMember.id
                  )}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`/members/${member.id}/information`}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-4 text-xs font-bold text-neutral-700 transition hover:border-neutral-300 hover:bg-neutral-50"
              >
                <span>👤</span>
                <span>اطلاعات کلی شاگرد</span>
              </a>

              <a
                href={`/members/${member.id}/history`}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-primary-200 bg-primary-50 px-4 text-xs font-bold text-primary-700 transition hover:border-primary-300 hover:bg-primary-100"
              >
                <span>📚</span>
                <span>سوابق</span>
              </a>

              <MemberActionsWrapper
                member={safeMember}
              />
            </div>
          </div>
        </section>

        {/* ========================================================
            دسترسی سریع به خدمات دوره فعال
        ======================================================== */}

        {classCards.some((card) => card.activePeriod !== null) && (
          <section className="rounded-3xl border border-neutral-100 bg-white p-5 shadow-sm sm:p-6">
            <div className="mb-4">
              <h2 className="text-sm font-black text-neutral-900">
                دسترسی سریع
              </h2>
              <p className="mt-1 text-[11px] font-medium text-neutral-400">
                با انتخاب هر گزینه، همان بخش از دوره فعال باز می‌شود.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {[
                ["شهریه", "tuition", "💳"],
                ["حضور و غیاب", "attendance", "✓"],
                ["اندازه‌گیری", "measurements", "📏"],
                ["برنامه تمرینی", "workout", "🏋️"],
                ["برنامه غذایی", "nutrition", "🥗"],
                ["ارزیابی", "evaluation", "★"],
              ].map(([label, target, icon]) => (
                <a
                  key={target}
                  href={`#active-${target}`}
                  className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-center text-[11px] font-black text-neutral-700 transition hover:border-primary-200 hover:bg-primary-50 hover:text-primary-700"
                >
                  <span>{icon}</span>
                  <span>{label}</span>
                </a>
              ))}
            </div>
          </section>
        )}

        {/* ========================================================
            فرم انتخاب و ثبت‌نام در کلاس جدید
        ======================================================== */}


        <MemberEnrollmentManager
          memberId={safeMember.id}
          availableClasses={safeAllClasses}
          enrolledClassIds={safeMember.enrollments.map(
            (e) => e.classId
          )}
        />

        {/* ========================================================
            دوره‌ها و کلاس‌های ثبت‌نام شده
        ======================================================== */}

        {classCards.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-3xl border border-dashed border-neutral-200 bg-white p-12 text-center">
            <span className="text-4xl text-neutral-300">
              📚
            </span>

            <h3 className="mt-3 text-base font-bold text-neutral-700">
              هیچ دوره فعالی برای این شاگرد ثبت نشده است
            </h3>

            <p className="mt-1 text-xs text-neutral-400">
              دوره‌های گذشته در بخش «سوابق» قابل مشاهده هستند.
              برای شروع دوره جدید می‌توانید از کادر ثبت‌نام در کلاس استفاده کنید.
            </p>
          </div>
        ) : (
          classCards
            .map((card) => {
            const {
              classItem,
              classId,
              coach,
              schedules,
              classTuitions,
              classPeriods,
              activePeriod,
              evaluationPeriod,
              displayPeriod,
              currentEvaluation,
              classAttendances,
              usedSessions,
              totalSessions,
              remainingSessions,
              evaluationHistory,
              evaluationCount,
              evaluationTotal,
              latestUnratedPresentAttendance,
              latestTuition,
              latestTuitionPeriod,
            } = card;

            const scheduleSummary =
              schedules?.length
                ? schedules
                    .map(
                      (schedule) =>
                        `${DAY_LABELS[
                          Number(
                            schedule.dayOfWeek
                          )
                        ] || "روز نامشخص"} ${toPersianDigits(
                          schedule.startTime
                        )} تا ${toPersianDigits(
                          schedule.endTime
                        )}`
                    )
                    .join(" • ")
                : "برنامه‌ای ثبت نشده";

            const progress =
              totalSessions > 0
                ? Math.min(
                    100,
                    Math.round(
                      (usedSessions /
                        totalSessions) *
                        100
                    )
                  )
                : 0;

            const latestActiveMeasurement =
              displayPeriod
                ? bodyMeasurements.find(
                    (measurement) =>
                      Number(
                        measurement.tuitionPeriodId
                      ) ===
                      Number(displayPeriod.id)
                  ) || null
                : null;

            return (
              <details
                key={classId}
                className="group overflow-hidden rounded-[28px] border border-neutral-200 bg-white shadow-sm transition-shadow duration-200 hover:shadow-md"
                open={true}
              >
                <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
                  <div className="px-5 py-5 sm:px-6 sm:py-6">
                    <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                      <div className="flex min-w-0 items-start gap-4">
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-primary-600 text-lg font-black text-white shadow-sm">
                          {String(
                            classItem?.title ||
                              "ک"
                          )
                            .trim()
                            .charAt(0)}
                        </div>

                        <div className="min-w-0 flex-1 text-right">
                          <div className="flex flex-wrap items-center gap-2">
                            <div>
                              <h2 className="text-lg font-black tracking-tight text-neutral-900 sm:text-xl">
                                {classItem?.title ||
                                  `کلاس #${toPersianDigits(
                                    classId
                                  )}`}
                              </h2>
                              <p className="mt-1 text-[11px] font-bold text-neutral-400">
                                دوره فعال
                              </p>
                            </div>

                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[10px] font-black ${
                                activePeriod
                                  ? "bg-success-50 text-success-700"
                                  : "bg-neutral-100 text-neutral-500"
                              }`}
                            >
                              <span
                                className={`h-1.5 w-1.5 rounded-full ${
                                  activePeriod
                                    ? "bg-success-500"
                                    : "bg-neutral-400"
                                }`}
                              />

                              {activePeriod
                                ? "فعال"
                                : "پایان‌یافته"}
                            </span>
                          </div>

                          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-neutral-500">
                            {coach && (
                              <span>
                                مربی:{" "}
                                {
                                  coach.firstname
                                }{" "}
                                {
                                  coach.lastname
                                }
                              </span>
                            )}

                            <span>
                              {scheduleSummary}
                            </span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-4 lg:min-w-[250px] lg:justify-end">
                        <div className="min-w-[170px] text-right">
                          <div className="flex items-center justify-between gap-3 text-[11px] font-bold text-neutral-500">
                            <span>
                              پیشرفت جلسات
                            </span>

                            <span className="text-neutral-700">
                              {totalSessions > 0
                                ? `${formatPersianNumber(
                                    usedSessions
                                  )} از ${formatPersianNumber(
                                    totalSessions
                                  )}`
                                : "بدون دوره فعال"}
                            </span>
                          </div>

                          <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-100">
                            <div
                              className="h-full rounded-full bg-primary-500 transition-all duration-300"
                              style={{
                                width: `${progress}%`,
                              }}
                            />
                          </div>

                          {evaluationTotal >
                            0 && (
                            <div className="mt-3">
                              <div className="flex items-center justify-between text-[11px] font-bold text-neutral-500">
                                <span>
                                  پیشرفت ارزیابی
                                </span>

                                <span className="text-neutral-700">
                                  {formatPersianNumber(
                                    evaluationCount
                                  )}{" "}
                                  از{" "}
                                  {formatPersianNumber(
                                    totalSessions
                                  )}
                                </span>
                              </div>

                              <div className="mt-2 h-2 overflow-hidden rounded-full bg-neutral-100">
                                <div
                                  className="h-full rounded-full bg-accent-500 transition-all duration-300"
                                  style={{
                                    width: `${
                                      totalSessions >
                                      0
                                        ? Math.min(
                                            100,
                                            Math.round(
                                              (evaluationCount /
                                                totalSessions) *
                                                100
                                            )
                                          )
                                        : 0
                                    }%`,
                                  }}
                                />
                              </div>
                            </div>
                          )}
                        </div>

                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-500 transition-transform duration-200 group-open:rotate-180">
                          <ChevronDown
                            size={18}
                          />
                        </span>
                      </div>
                    </div>
                  </div>
                </summary>

                <div className="border-t border-neutral-100 bg-neutral-50/40 p-4 sm:p-5">
                  <div className="space-y-4">

                    {/* اندازه‌گیری بدن */}
                    <details
                      id={`active-measurements`}
                      className="group/measurements overflow-hidden rounded-2xl border border-neutral-200 bg-white"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 [&::-webkit-details-marker]:hidden">
                        <div className="min-w-0 text-right">
                          <h3 className="text-sm font-black text-neutral-800">
                            اندازه‌گیری بدن
                          </h3>
                          <p className="mt-1 text-[11px] font-medium text-neutral-400">
                            {latestActiveMeasurement
                              ? `وزن ${formatPersianNumber(latestActiveMeasurement.weight ?? 0)} کیلو • چربی ${formatPersianNumber(latestActiveMeasurement.bodyFat ?? 0)}٪ • BMI ${formatPersianNumber(latestActiveMeasurement.bmi ?? 0)}`
                              : "برای این دوره هنوز اندازه‌گیری ثبت نشده است"}
                          </p>
                        </div>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-500 transition-transform duration-200 group-open/measurements:rotate-180">
                          <ChevronDown size={17} />
                        </span>
                      </summary>
                      <div className="border-t border-neutral-100 bg-neutral-50/30 p-4">
                        <div className="flex flex-wrap gap-2">
                          <Link
                            href={`/members/${member.id}/body-measurements`}
                            className="inline-flex h-10 items-center justify-center rounded-xl bg-primary-600 px-4 text-xs font-bold text-white transition hover:bg-primary-700"
                          >
                            مشاهده و مقایسه اندازه‌گیری‌ها
                          </Link>
                          {latestActiveMeasurement ? (
                            <Link
                              href={`/body-measurements/${latestActiveMeasurement.id}`}
                              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-200 bg-white px-4 text-xs font-bold text-neutral-700 transition hover:bg-neutral-50"
                            >
                              ویرایش اندازه‌گیری این دوره
                            </Link>
                          ) : (
                            <Link
                              href={`/body-measurements/new?memberId=${member.id}${
                                displayPeriod
                                  ? `&tuitionPeriodId=${displayPeriod.id}`
                                  : ""
                              }`}
                              className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-200 bg-white px-4 text-xs font-bold text-neutral-700 transition hover:bg-neutral-50"
                            >
                              ثبت اندازه‌گیری این دوره
                            </Link>
                          )}
                        </div>
                      </div>
                    </details>

                    {/* برنامه تمرینی */}
                    <details
                      id={`active-workout`}
                      className="group/workout overflow-hidden rounded-2xl border border-neutral-200 bg-white"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 [&::-webkit-details-marker]:hidden">
                        <div className="min-w-0 text-right">
                          <h3 className="text-sm font-black text-neutral-800">
                            برنامه تمرینی
                          </h3>
                          <p className="mt-1 text-[11px] font-medium text-neutral-400">
                            برنامه اختصاصی شاگرد در صفحه مستقل مدیریت می‌شود.
                          </p>
                        </div>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-500 transition-transform duration-200 group-open/workout:rotate-180">
                          <ChevronDown size={17} />
                        </span>
                      </summary>
                      <div className="border-t border-neutral-100 bg-neutral-50/30 p-4">
                        <Link
                          href={`/workout-plans/member/${member.id}`}
                          className="inline-flex h-10 items-center justify-center rounded-xl bg-primary-600 px-4 text-xs font-bold text-white transition hover:bg-primary-700"
                        >
                          مشاهده برنامه تمرینی
                        </Link>
                      </div>
                    </details>

                    {/* برنامه غذایی */}
                    <details
                      id={`active-nutrition`}
                      className="group/nutrition overflow-hidden rounded-2xl border border-neutral-200 bg-white"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 [&::-webkit-details-marker]:hidden">
                        <div className="min-w-0 text-right">
                          <h3 className="text-sm font-black text-neutral-800">
                            برنامه غذایی
                          </h3>
                          <p className="mt-1 text-[11px] font-medium text-neutral-400">
                            برنامه غذایی در صفحه مستقل مدیریت خواهد شد.
                          </p>
                        </div>
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-500 transition-transform duration-200 group-open/nutrition:rotate-180">
                          <ChevronDown size={17} />
                        </span>
                      </summary>
                      <div className="border-t border-neutral-100 bg-neutral-50/30 p-4">
                        <Link
                          href="/diet-plans"
                          className="inline-flex h-10 items-center justify-center rounded-xl bg-primary-600 px-4 text-xs font-bold text-white transition hover:bg-primary-700"
                        >
                          مشاهده برنامه‌های غذایی
                        </Link>
                      </div>
                    </details>

                    {/* ارزیابی */}
                    <div className="rounded-2xl border border-neutral-200 bg-white p-4 sm:p-5">
                      <EvaluationTrend
                        evaluations={evaluationHistory.filter(
                          (evaluation) =>
                            Number(
                              evaluation.tuitionPeriodId
                            ) ===
                              Number(
                                displayPeriod?.id
                              ) &&
                            evaluation.attendance
                              ?.id != null
                        )}
                        totalSessions={
                          totalSessions
                        }
                        evaluationTotal={
                          evaluationTotal
                        }
                      />
                    </div>

                    {/* شهریه */}
                    <details
                      id={`active-tuition`}
                      className="group/tuition overflow-hidden rounded-2xl border border-neutral-200 bg-white"
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 [&::-webkit-details-marker]:hidden">
                        <div className="min-w-0 text-right">
                          <h3 className="text-sm font-black text-neutral-800">
                            شهریه
                          </h3>

                          <p className="mt-1 text-[11px] font-medium text-neutral-400">
                            {latestTuition
                              ? `آخرین پرداخت: ${formatPersianNumber(
                                  latestTuition.amount
                                )} تومان`
                              : "هنوز پرداختی برای این کلاس ثبت نشده است"}
                          </p>
                        </div>

                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-500 transition-transform duration-200 group-open/tuition:rotate-180">
                          <ChevronDown
                            size={17}
                          />
                        </span>
                      </summary>

                      <div className="border-t border-neutral-100 bg-neutral-50/30 p-4">
                        <div className="space-y-4">
                          <LatestTuitionCard
                            tuition={
                              latestTuition
                            }
                            period={
                              latestTuitionPeriod
                            }
                          />

                          <details className="group/form rounded-2xl border border-neutral-200 bg-white">
                            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3.5 [&::-webkit-details-marker]:hidden">
                              <span className="text-xs font-black text-neutral-800">
                                ثبت شهریه جدید
                              </span>

                              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-primary-50 text-lg font-black text-primary-600 transition-transform group-open/form:rotate-45">
                                +
                              </span>
                            </summary>

                            <div className="border-t border-neutral-100 p-4">
                              <TuitionForm
                                memberId={
                                  safeMember.id
                                }
                                enrollments={[
                                  card.enrollment,
                                ]}
                              />
                            </div>
                          </details>
                        </div>
                      </div>
                    </details>

                    {/* ارزیابی جلسه جاری */}
                    {evaluationPeriod && (
                      <details
                        id={`active-evaluation`}
                        className="group/evaluation overflow-hidden rounded-2xl border border-accent-100 bg-white"
                        open={Boolean(
                          latestUnratedPresentAttendance
                        )}
                      >
                        <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 [&::-webkit-details-marker]:hidden">
                          <div className="min-w-0 text-right">
                            <h3 className="text-sm font-black text-neutral-800">
                              ثبت ارزیابی جلسه
                            </h3>

                            <p className="mt-1 text-[11px] font-medium text-neutral-400">
                              {latestUnratedPresentAttendance
                                ? "⚠️ حضور ثبت شده؛ لطفاً ارزیابی این جلسه را هم ثبت کنید."
                                : "همه جلسات ثبت‌شده ارزیابی دارند."}
                            </p>
                          </div>

                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-accent-100 bg-accent-50 text-accent-500 transition-transform duration-200 group-open/evaluation:rotate-180">
                            <ChevronDown
                              size={17}
                            />
                          </span>
                        </summary>

                        <div className="border-t border-accent-100 bg-accent-50/20 p-4">
                          {latestUnratedPresentAttendance ? (
                            <EvaluationForm
                              memberId={
                                member.id
                              }
                              classId={classId}
                              tuitionPeriodId={
                                evaluationPeriod.id
                              }
                              attendanceId={
                                latestUnratedPresentAttendance.id
                              }
                              existingEvaluation={
                                null
                              }
                              attendanceDate={
                                latestUnratedPresentAttendance.date
                              }
                            />
                          ) : (
                            <div className="rounded-2xl border border-dashed border-accent-200 bg-white px-4 py-5 text-center">
                              <p className="text-xs font-medium text-neutral-500">
                                برای ثبت ارزیابی جلسه جدید، ابتدا حضور و غیاب همان جلسه را ثبت کنید.
                              </p>
                            </div>
                          )}
                        </div>
                      </details>
                    )}

                    {/* حضور و غیاب */}
                    <details
                      id={`active-attendance`}
                      className="group/attendance overflow-hidden rounded-2xl border border-neutral-200 bg-white"
                      open={
                        targetClassId ===
                        classId
                      }
                    >
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 px-4 py-4 [&::-webkit-details-marker]:hidden">
                        <div className="min-w-0 text-right">
                          <h3 className="text-sm font-black text-neutral-800">
                            حضور و غیاب
                          </h3>

                          <p className="mt-1 text-[11px] font-medium text-neutral-400">
                            {classAttendances.length >
                            0
                              ? `${formatPersianNumber(
                                  classAttendances.length
                                )} جلسه ثبت شده • ${formatPersianNumber(
                                  remainingSessions
                                )} جلسه باقی‌مانده`
                              : "هنوز جلسه‌ای ثبت نشده است"}
                          </p>
                        </div>

                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200 bg-neutral-50 text-neutral-500 transition-transform duration-200 group-open/attendance:rotate-180">
                          <ChevronDown
                            size={17}
                          />
                        </span>
                      </summary>

                      <div className="border-t border-neutral-100 bg-neutral-50/30 p-4">
                        <div className="space-y-4">
                          <AttendanceForm
                            memberId={
                              safeMember.id
                            }
                            enrollments={[
                              card.enrollment,
                            ]}
                            initialClassId={
                              attendanceClassId ===
                              String(classId)
                                ? attendanceClassId
                                : ""
                            }
                            attendanceDate={
                              attendanceDate
                            }
                            scheduleId={
                              attendanceScheduleId
                            }
                            scheduleType={
                              attendanceScheduleType
                            }
                          />

                          <div
                            id={`past-attendance-${classId}`}
                            className="scroll-mt-6"
                          >
                            <AddPastAttendanceCard
                              memberId={
                                safeMember.id
                              }
                              enrollments={[
                                card.enrollment,
                              ]}
                            />
                          </div>

                          <AttendanceList
                            attendances={
                              classAttendances
                            }
                          />
                        </div>
                      </div>
                    </details>

                  </div>
                </div>
              </details>
            );
          })
        )}
      </div>
    </main>
  );
}
