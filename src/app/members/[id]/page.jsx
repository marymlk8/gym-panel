import PlanReviewBanner from "@/components/nutrition/PlanReviewBanner";
import prisma from "@/lib/prisma";
import Link from "next/link";
import { ChevronDown } from "lucide-react";
import { notFound } from "next/navigation";

import AttendanceForm from "./components/AttendanceForm";
import AddPastAttendanceCard from "./components/AddPastAttendanceCard";
import AttendanceList from "./components/AttendanceList";
import SessionEvaluations from "./components/SessionEvaluations";
import TuitionForm from "./components/TuitionForm";
import PlanPurchaseSection from "./components/PlanPurchaseSection";

import MemberActionsWrapper from "./MemberActionsWrapper";
import MemberEnrollmentManager from "./components/MemberEnrollmentManager";
import ClassWorkspace from "./components/ClassWorkspace";
import ClassProgress from "./components/ClassProgress";
import ClassSwitcher from "./components/ClassSwitcher";
import BodyTab from "./components/BodyTab";
import MemberOverview, {
  MemberHeader,
  MemberTabs,
} from "./components/MemberOverview";
import { makeSafeMember } from "@/lib/safeMember";
import { buildBodyAnalysis } from "@/lib/nutrition/bodyAnalysis";
import {
  buildHeaderMetrics,
  pickSavedEnergy,
  pickRecentMeasurements,
} from "@/lib/memberHeaderMetrics";
import DiscountCodeBadge from "@/components/payments/DiscountCodeBadge";
import {
  toPersianDigits,
  formatPersianNumber,
  formatPersianDate,
} from "@/lib/formatters";

/* ============================================================
   Dictionary Helpers
============================================================ */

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

function LatestTuitionCard({
  tuition,
  period,
}) {
  if (!tuition) {
    return (
      <div className="rounded-2xl border border-dashed border-neutral-200 bg-[var(--surface)] px-4 py-5">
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
    <div className="ui-card p-4">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-lg font-extrabold text-neutral-900">
              {formatPersianNumber(tuition.amount)}
            </span>

            <span className="text-[11px] font-bold text-neutral-400">
              تومان
            </span>

            <span
              className={`rounded-xl px-2.5 py-1 text-[11px] font-extrabold ${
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

            {Number(tuition.discountAmount) > 0 && (
              <span className="rounded-lg bg-success-50 px-2 py-0.5 font-bold text-success-700">
                تخفیف:{" "}
                {formatPersianNumber(
                  Number(tuition.discountAmount)
                )}{" "}
                تومان
              </span>
            )}

            {tuition.discountCode && (
              <DiscountCodeBadge
                discountCode={tuition.discountCode}
              />
            )}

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
              <div className="text-[11px] font-semibold text-neutral-400">
                کل
              </div>

              <div className="mt-1 text-sm font-extrabold text-neutral-700">
                {formatPersianNumber(totalSessions)}
              </div>
            </div>

            <div className="rounded-xl bg-info-50 px-3 py-2 text-center">
              <div className="text-[11px] font-semibold text-info-400">
                استفاده
              </div>

              <div className="mt-1 text-sm font-extrabold text-info-700">
                {formatPersianNumber(usedSessions)}
              </div>
            </div>

            <div className="rounded-xl bg-primary-50 px-3 py-2 text-center">
              <div className="text-[11px] font-semibold text-primary-400">
                باقی‌مانده
              </div>

              <div className="mt-1 text-sm font-extrabold text-primary-700">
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
          discountCode: {
            select: {
              id: true,
              code: true,
              bearer: true,
              coach: {
                select: {
                  id: true,
                  firstname: true,
                  lastname: true,
                },
              },
            },
          },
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

  const [workoutPlan, nutritionPlan] = await Promise.all([
    prisma.memberWorkoutPlan.findFirst({
      where: {
        memberId,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        title: true,
        goal: true,
        description: true,
      },
    }),

    prisma.memberNutritionPlan.findFirst({
      where: {
        memberId,
        isActive: true,
      },
      orderBy: {
        createdAt: "desc",
      },
      select: {
        id: true,
        title: true,
        description: true,
        targetCalories: true,
      },
    }),
  ]);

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

  const safeMember = makeSafeMember(member);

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
    currentEnrollments.map((enrollment) => {
      const classItem =
        enrollment.class;

      const classId = Number(
        enrollment.classId ||
          classItem?.id
      );

      const schedules =
        classItem?.type !== "GROUP"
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
            .map((evaluation) => [
              Number(
                evaluation.attendance.id
              ),
              evaluation,
            ])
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

      const evaluationTotal =
        periodAttendances.filter(
          (attendance) =>
            attendance.status === "PRESENT"
        ).length;

      const evaluationCount =
        periodAttendances.filter(
          (attendance) =>
            attendance.status === "PRESENT" &&
            evaluationByAttendanceId.has(
              Number(attendance.id)
            )
        ).length;

      const evaluationSessions =
        periodAttendances.map(
          (attendance) => {
            const ev =
              evaluationByAttendanceId.get(
                Number(attendance.id)
              );

            return {
              attendanceId: attendance.id,
              date: new Date(
                attendance.date
              ).toISOString(),
              status: attendance.status,
              evaluation: ev
                ? {
                    grade: ev.grade,
                    note: ev.note || "",
                  }
                : null,
            };
          }
        );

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
        evaluationSessions,
        latestTuition,
        latestTuitionPeriod,
      };
    });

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

  /* ============================================================
     داده‌های هدر و تب «اطلاعات کلی»
  ============================================================ */

  const hasDeepLink = Boolean(
    query.attendanceClassId ||
      query.attendanceDate ||
      query.attendanceScheduleId
  );

  const activeTab =
    query.tab === "classes" ||
    Boolean(query.panel) ||
    hasDeepLink
      ? "classes"
      : query.tab === "body"
        ? "body"
        : "overview";

  const requestedClassId =
    Number(query.classId) ||
    targetClassId ||
    0;

  const selectedCard =
    classCards.find(
      (card) =>
        card.classId ===
        requestedClassId
    ) ||
    classCards.find(
      (card) =>
        !card.activePeriod ||
        card.latestUnratedPresentAttendance
    ) ||
    classCards[0] ||
    null;

  const overviewClasses =
    classCards.map((card) => ({
      classId: card.classId,
      title:
        card.classItem?.title ||
        `کلاس #${toPersianDigits(
          card.classId
        )}`,
      coachName: card.coach
        ? `${card.coach.firstname} ${card.coach.lastname}`
        : "",
      scheduleSummary: (
        card.schedules || []
      )
        .map(
          (schedule) =>
            DAY_LABELS[
              Number(schedule.dayOfWeek)
            ] || ""
        )
        .filter(Boolean)
        .join(" و "),
      active: Boolean(
        card.activePeriod
      ),
      usedSessions:
        card.usedSessions,
      totalSessions:
        card.totalSessions,
      evaluated:
        card.evaluationCount,
      evaluable:
        card.evaluationTotal,
      sessions: (
        card.evaluationSessions || []
      ).map((item) => ({
        status: item.status,
        grade:
          item.evaluation?.grade || null,
      })),
    }));

  const lastTuition =
    tuitions[0] || null;

  const overviewFinance = {
    settled:
      classCards.length > 0 &&
      classCards.every(
        (card) => card.activePeriod
      ),
    last: lastTuition
      ? {
          amount:
            Number(
              lastTuition.amount
            ) || 0,
          paidAt:
            lastTuition.paidAt,
          paymentMethod:
            lastTuition.paymentMethod,
          discountAmount:
            Number(
              lastTuition.discountAmount
            ) || 0,
          className:
            member.tuitions?.[0]?.class
              ?.title || "",
        }
      : null,
  };

  const recentAttendances =
    attendances
      .filter((item) =>
        [
          "PRESENT",
          "ABSENT",
          "EXCUSED",
        ].includes(item.status)
      )
      .slice(0, 5)
      .map((item) => ({
        id: item.id,
        date: item.date,
        status: item.status,
        className:
          item.class?.title ||
          "کلاس",
      }));

  const latestMeasurement =
    bodyMeasurements[0]
      ? {
          weight:
            bodyMeasurements[0].weight,
          bodyFat:
            bodyMeasurements[0].bodyFat,
          createdAt:
            bodyMeasurements[0].createdAt
              ? new Date(
                  bodyMeasurements[0].createdAt
                ).toISOString()
              : null,
        }
      : null;

  const savedEnergy =
    pickSavedEnergy(bodyMeasurements);

  const recentMeasurements =
    pickRecentMeasurements(
      bodyMeasurements,
      6
    );

  const bodyAnalysis =
    activeTab === "body"
      ? buildBodyAnalysis({
          member: safeMember,
          measurements:
            bodyMeasurements,
          savedEnergy,
          hasMedical: Boolean(
            safeMember.medicalConditions?.trim() ||
              safeMember.medications?.trim()
          ),
        })
      : null;

  const headerMetrics =
    buildHeaderMetrics({
      member,
      latestMeasurement:
        bodyMeasurements[0] || null,
      savedEnergy,
      nutritionPlan,
    });

  return (
    <div
      className="space-y-5 text-right"
      dir="rtl"
    >
      <div className="space-y-5">
        <MemberHeader
          member={safeMember}
          photo={memberPhoto}
          isActive={isMemberActive}
          metrics={headerMetrics}
          actions={
            <MemberActionsWrapper
              member={safeMember}
            />
          }
        />

        <MemberTabs
          memberId={member.id}
          activeTab={activeTab}
          workoutPlanId={
            workoutPlan?.id ?? null
          }
          nutritionPlanId={
            nutritionPlan?.id ?? null
          }
        />

        {(activeTab === "overview" || activeTab === "body") && <PlanReviewBanner memberId={member.id} />}

        {activeTab === "overview" && (
          <>
            <PlanPurchaseSection memberId={member.id} />

            <MemberOverview
            memberId={member.id}
            profile={safeMember}
            classes={overviewClasses}
            finance={overviewFinance}
            recentAttendances={
              recentAttendances
            }
            workoutPlan={workoutPlan}
            nutritionPlan={
              nutritionPlan
            }
          />
          </>
        )}

        {activeTab === "body" && (
          <BodyTab
            memberId={member.id}
            profile={safeMember}
            measurement={
              latestMeasurement
            }
            savedEnergy={savedEnergy}
            recentMeasurements={
              recentMeasurements
            }
            analysis={bodyAnalysis}
            nutritionPlan={
              nutritionPlan
            }
            workoutPlan={workoutPlan}
          />
        )}

        {activeTab === "classes" && (
          <div className="space-y-6">
            {classCards.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong bg-surface p-10 text-center">
                <h3 className="text-base font-extrabold text-foreground">
                  این شاگرد هنوز در هیچ کلاسی ثبت‌نام نشده است
                </h3>

                <p className="mt-1.5 text-xs text-text-muted">
                  برای ثبت پرداخت و حضور، اول او را در یک کلاس ثبت‌نام کنید.
                </p>
              </div>
            ) : (
              <>
                <ClassSwitcher
                  memberId={member.id}
                  selectedId={
                    selectedCard?.classId
                  }
                  items={classCards.map(
                    (card) => ({
                      classId:
                        card.classId,
                      title:
                        card.classItem
                          ?.title ||
                        `کلاس #${toPersianDigits(
                          card.classId
                        )}`,
                      needsAttention:
                        !card.activePeriod ||
                        Boolean(
                          card.latestUnratedPresentAttendance
                        ),
                    })
                  )}
                />

                {[selectedCard].map(
                  (card) => {
                    const {
                      classItem,
                      classId,
                      coach,
                      schedules,
                      classTuitions,
                      activePeriod,
                      evaluationPeriod,
                      displayPeriod,
                      classAttendances,
                      usedSessions,
                      totalSessions,
                      remainingSessions,
                      evaluationHistory,
                      evaluationCount,
                      evaluationTotal,
                      latestUnratedPresentAttendance,
                      evaluationSessions,
                      latestTuition,
                      latestTuitionPeriod,
                    } = card;

                    const scheduleText =
                      schedules?.length
                        ? schedules
                            .map(
                              (
                                schedule
                              ) =>
                                `${
                                  DAY_LABELS[
                                    Number(
                                      schedule.dayOfWeek
                                    )
                                  ] || ""
                                } ${toPersianDigits(
                                  schedule.startTime
                                )}`
                            )
                            .join(" • ")
                        : "برنامه‌ای ثبت نشده";

                    const progress =
                      totalSessions >
                      0
                        ? Math.min(
                            100,
                            Math.round(
                              (usedSessions /
                                totalSessions) *
                                100
                            )
                          )
                        : 0;

                    /* پنل پیش‌فرض: لینک مستقیم > نیاز فوری > حضور */
                    const requestedPanel =
                      query.panel ||
                      "";

                    const isTargetClass =
                      !query.classId ||
                      Number(
                        query.classId
                      ) ===
                        classId;

                    const defaultPanel =
                      hasDeepLink &&
                      targetClassId ===
                        classId
                        ? "attendance"
                        : requestedPanel &&
                            isTargetClass
                          ? requestedPanel
                          : !activePeriod
                            ? "tuition"
                            : latestUnratedPresentAttendance
                              ? "evaluation"
                              : "attendance";

                    const tabs = [
                      {
                        key: "tuition",
                        label:
                          "پرداخت شهریه",
                        badge:
                          !activePeriod
                            ? {
                                text: "نیازمند پرداخت",
                                tone: "warning",
                              }
                            : null,
                        content: (
                          <div className="space-y-5">
                            <TuitionForm
                              memberId={
                                safeMember.id
                              }
                              enrollments={[
                                card.enrollment,
                              ]}
                            />

                            <LatestTuitionCard
                              tuition={
                                latestTuition
                              }
                              period={
                                latestTuitionPeriod
                              }
                            />
                          </div>
                        ),
                      },

                      {
                        key: "attendance",
                        label:
                          "حضور و غیاب",
                        badge:
                          remainingSessions >
                            0 &&
                          totalSessions >
                            0
                            ? {
                                text: `${formatPersianNumber(
                                  remainingSessions
                                )} جلسه مانده`,
                                tone: "success",
                              }
                            : null,
                        content: (
                          <div className="space-y-5">
                            <AttendanceForm
                              memberId={
                                safeMember.id
                              }
                              enrollments={[
                                card.enrollment,
                              ]}
                              initialClassId={
                                attendanceClassId ===
                                String(
                                  classId
                                )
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

                            <details
                              id={`past-attendance-${classId}`}
                              className="group rounded-xl border border-border bg-[var(--surface)]"
                            >
                              <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-xs font-bold text-text-secondary [&::-webkit-details-marker]:hidden">
                                ثبت حضور برای جلسه‌ی گذشته

                                <ChevronDown
                                  size={16}
                                  className="transition-transform group-open:rotate-180"
                                />
                              </summary>

                              <div className="border-t border-border-soft p-4">
                                <AddPastAttendanceCard
                                  memberId={
                                    safeMember.id
                                  }
                                  enrollments={[
                                    card.enrollment,
                                  ]}
                                />
                              </div>
                            </details>

                            <AttendanceList
                              attendances={
                                classAttendances
                              }
                            />
                          </div>
                        ),
                      },

                      ...(evaluationPeriod
                        ? [
                            {
                              key: "evaluation",
                              label:
                                "ارزیابی",
                              badge:
                                latestUnratedPresentAttendance
                                  ? {
                                      text: "ثبت نشده",
                                      tone: "warning",
                                    }
                                  : null,
                              content: (
                                <SessionEvaluations
                                  key={
                                    evaluationPeriod.id
                                  }
                                  memberId={
                                    member.id
                                  }
                                  classId={
                                    classId
                                  }
                                  tuitionPeriodId={
                                    evaluationPeriod.id
                                  }
                                  sessions={
                                    evaluationSessions
                                  }
                                />
                              ),
                            },
                          ]
                        : []),
                    ];

                    return (
                      <section
                        key={classId}
                        className="ui-card overflow-hidden"
                      >
                        {/* خلاصه کلاس */}
                        <div className="flex flex-col gap-4 border-b border-border-soft px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <h2 className="t-section-title">
                                {classItem?.title ||
                                  `کلاس #${toPersianDigits(
                                    classId
                                  )}`}
                              </h2>

                              <span
                                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${
                                  activePeriod
                                    ? "bg-success-50 text-success-800"
                                    : "bg-neutral-100 text-neutral-600"
                                }`}
                              >
                                <span
                                  className={`h-1.5 w-1.5 rounded-full ${
                                    activePeriod
                                      ? "bg-success-600"
                                      : "bg-neutral-400"
                                  }`}
                                />

                                {activePeriod
                                  ? "دوره فعال"
                                  : "بدون دوره فعال"}
                              </span>
                            </div>

                            <p className="t-caption mt-1">
                              {coach
                                ? `مربی: ${coach.firstname} ${coach.lastname} • `
                                : ""}

                              {scheduleText}
                            </p>
                          </div>

                          <div className="w-full sm:w-64">
                            <ClassProgress
                              used={
                                usedSessions
                              }
                              total={
                                totalSessions
                              }
                              evaluated={
                                evaluationCount
                              }
                              evaluable={
                                evaluationTotal
                              }
                              sessions={
                                evaluationSessions.map(
                                  (item) => ({
                                    status:
                                      item.status,
                                    grade:
                                      item.evaluation
                                        ?.grade ||
                                      null,
                                  })
                                )
                              }
                            />
                          </div>
                        </div>

                        <ClassWorkspace
                          classId={
                            classId
                          }
                          defaultTab={
                            defaultPanel
                          }
                          tabs={tabs}
                        />
                      </section>
                    );
                  }
                )}
              </>
            )}

            {/* ثبت‌نام در کلاس جدید — جمع‌شده تا مسیر اصلی را شلوغ نکند */}
            <details
              id="enroll"
              open={
                query.enroll === "1" ||
                classCards.length === 0
              }
              className="group ui-card"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between px-5 py-4 [&::-webkit-details-marker]:hidden">
                <span className="t-section-title">
                  ثبت‌نام در کلاس جدید
                </span>

                <ChevronDown
                  size={18}
                  className="text-text-muted transition-transform group-open:rotate-180"
                />
              </summary>

              <div className="border-t border-border-soft p-4">
                <MemberEnrollmentManager
                  memberId={safeMember.id}
                  availableClasses={
                    safeAllClasses
                  }
                  enrolledClassIds={safeMember.enrollments.map(
                    (e) => e.classId
                  )}
                />
              </div>
            </details>
          </div>
        )}
      </div>
    </div>
  );
}
