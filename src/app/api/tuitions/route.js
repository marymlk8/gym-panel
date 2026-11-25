

import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { handleApiError } from "@/lib/api/response";
import { quotePlan } from "@/lib/planPurchases";
import { getGroupEnrollmentCutoff } from "@/lib/groupEnrollment";
import { resolveDiscountCode } from "@/lib/discountCodes";
import { planTuitionPeriod } from "@/lib/tuitionPeriods";
import { ITEM_TYPES, buildTuitionItems, normalizeMoney, resolveShareRule, toNum } from "@/lib/tuitionShare";
import { getClubSetting } from "@/lib/clubSettings";
import { INSTALLMENT_COUNT, splitClassInstallments } from "@/lib/installments";
import { parseDateInput } from "@/lib/finance";

export async function GET(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { searchParams } = new URL(request.url);

    const includeDeleted =
      searchParams.get("includeDeleted") === "true";

    const search = (
      searchParams.get("search") || ""
    ).trim();

    const paymentMethod =
      searchParams.get("paymentMethod") || "";

    const memberIdParam =
      searchParams.get("memberId");

    const parsedMemberId = memberIdParam
      ? Number(memberIdParam)
      : null;

    const where = {
      ...(includeDeleted
        ? {}
        : { deletedAt: null }),

      ...(paymentMethod &&
      ["CASH", "ONLINE", "POS"].includes(
        paymentMethod
      )
        ? { paymentMethod }
        : {}),

      ...(Number.isInteger(parsedMemberId) &&
      parsedMemberId > 0
        ? { memberId: parsedMemberId }
        : {}),
    };

    if (search) {
      where.OR = [
        {
          member: {
            firstname: {
              contains: search,
            },
          },
        },
        {
          member: {
            lastname: {
              contains: search,
            },
          },
        },
        {
          member: {
            nationalCode: {
              contains: search,
            },
          },
        },
        {
          coach: {
            firstname: {
              contains: search,
            },
          },
        },
        {
          coach: {
            lastname: {
              contains: search,
            },
          },
        },
        {
          class: {
            title: {
              contains: search,
            },
          },
        },
      ];
    }

    const tuitions =
      await prisma.tuition.findMany({
        where,

        orderBy: {
          paidAt: "desc",
        },

        include: {
          member: {
            select: {
              id: true,
              firstname: true,
              lastname: true,
              nationalCode: true,
            },
          },

          coach: {
            select: {
              id: true,
              firstname: true,
              lastname: true,
            },
          },

          class: {
            select: {
              id: true,
              title: true,
            },
          },

          items: {
            select: {
              id: true,
              type: true,
              amount: true,
              sharePercent: true,
              coachShareAmount: true,
              // برنامه‌ی اختصاص‌یافته بابت این ردیف (خرید مستقل برنامه)
              workoutPlan: { select: { id: true, title: true } },
              nutritionPlan: { select: { id: true, title: true } },
            },
            orderBy: { id: "asc" },
          },

          // شهریه قسطی: این پرداخت قسط چندم است و وضعیت طرح چیست
          installmentPlan: {
            select: {
              id: true,
              status: true,
              totalAmount: true,
              secondAmount: true,
              dueDate: true,
            },
          },

          discountCode: {
            select: {
              id: true,
              code: true,
              type: true,
              value: true,
              bearer: true,
              coachId: true,
              coach: { select: { id: true, firstname: true, lastname: true } },
            },
          },

          tuitionPeriods: {
            select: {
              id: true,
              memberId: true,
              classId: true,
              tuitionId: true,
              startDate: true,
              endDate: true,
              totalSessions: true,
              usedSessions: true,
              isActive: true,
              // خریدهای مستقلِ قدیمی: برنامه از راه دوره‌ی بدون کلاس وصل شده
              workoutPlans: { select: { id: true, title: true } },
              nutritionPlans: { select: { id: true, title: true } },
            },

            orderBy: {
              startDate: "desc",
            },
          },
        },
      });

    return NextResponse.json(tuitions, {
      status: 200,
    });
  } catch (error) {
    console.error(
      "GET /api/tuitions error:",
      error
    );

    return NextResponse.json(
      {
        error:
          "خطا در دریافت لیست شهریه‌ها",

        details:
          process.env.NODE_ENV ===
          "development"
            ? error.message
            : undefined,
      },
      {
        status: 500,
      }
    );
  }
}


// ==========================================================
// POST — ثبت شهریه
//
// سه حالت (جزئیات در lib/tuitionPeriods.js):
//  ۱) دوره‌ی معلق وجود دارد            → همان دوره فعال می‌شود
//  ۲) دوره‌ی معلق وجود ندارد           → دوره‌ی جدید ساخته می‌شود
//  ۳) دوره‌ی «مهلت پرداخت» وجود دارد   → همان دوره به این پرداخت وصل می‌شود
//     و جلسه‌هایی که در مهلت مصرف شده‌اند حفظ می‌شوند
//  ۴) دوره‌ی پرداخت‌شده‌ی زنده وجود دارد → ثبت ممنوع است (BLOCKED، خطای ۴۰۹)
//
// شهریه قسطی (اختیاری): body.installment = { firstAmount, dueDate }
//  • این پرداخت «قسط اول» است و دوره را فعال می‌کند؛ قسط دوم بعداً با
//    POST /api/tuition-installments/[id]/pay ثبت می‌شود (جزئیات: lib/installments.js).
//  • بدون installment همه‌چیز مثل قبل است.
// ==========================================================
export async function POST(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const data = await request.json();

    const { memberId, classId, paymentMethod, note } = data;
    const discountCodeInput = typeof data.discountCode === "string" ? data.discountCode.trim() : "";

    const parsedMemberId = Number(memberId);
    if (!Number.isInteger(parsedMemberId) || parsedMemberId <= 0) {
      return NextResponse.json({ error: "شناسه شاگرد معتبر نیست." }, { status: 400 });
    }

    const parsedClassId = Number(classId);
    if (!Number.isInteger(parsedClassId) || parsedClassId <= 0) {
      return NextResponse.json({ error: "شناسه کلاس معتبر نیست." }, { status: 400 });
    }

    const member = await prisma.member.findUnique({ where: { id: parsedMemberId } });
    if (!member) {
      return NextResponse.json({ error: "شاگرد پیدا نشد." }, { status: 404 });
    }

    const selectedClass = await prisma.class.findUnique({
      where: { id: parsedClassId },
      select: {
        id: true,
        title: true,
        type: true,
        coachId: true,
        isActive: true,
        tuitionAmount: true,
        totalSessions: true,
      },
    });

    if (!selectedClass) {
      return NextResponse.json({ error: "کلاس پیدا نشد." }, { status: 404 });
    }

    if (!selectedClass.isActive) {
      return NextResponse.json(
        { error: "این کلاس آرشیو شده و امکان ثبت شهریه جدید برای آن وجود ندارد." },
        { status: 409 }
      );
    }

    const enrollment = await prisma.enrollment.findUnique({
      where: {
        memberId_classId: { memberId: parsedMemberId, classId: parsedClassId },
      },
    });

    if (!enrollment) {
      return NextResponse.json(
        { error: "این شاگرد در کلاس انتخاب‌شده ثبت‌نام نشده است." },
        { status: 400 }
      );
    }

    if (enrollment.isActive === false) {
      return NextResponse.json(
        { error: "ثبت‌نام این شاگرد در کلاس غیرفعال است." },
        { status: 409 }
      );
    }

    const amount = Number(selectedClass.tuitionAmount);
    const totalSessions = Number(selectedClass.totalSessions);

    if (!Number.isFinite(amount) || amount <= 0) {
      return NextResponse.json(
        { error: "مبلغ شهریه برای این کلاس تعریف نشده است." },
        { status: 400 }
      );
    }

    if (!Number.isInteger(totalSessions) || totalSessions <= 0) {
      return NextResponse.json(
        { error: "تعداد جلسات برای این کلاس تعریف نشده است." },
        { status: 400 }
      );
    }

    // ------------------------------------------------------
    // برنامه‌های اضافه (هزینه‌ی جدا): قیمت و درصد سهم همیشه از پروفایل مربیِ کلاس خوانده می‌شود
    // (مبلغ دستی پذیرفته نمی‌شود).
    // ------------------------------------------------------
    const coachFinance = await prisma.coach.findUnique({
      where: { id: selectedClass.coachId },
      select: {
        classShareType: true,
        classShareValue: true,
        planShareType: true,
        planShareValue: true,
        workoutPlanPrice: true,
        nutritionPlanPrice: true,
      },
    });

    // سهم باشگاه (تنظیمات مدیر) — قانون نهایی هر مسیر پایین‌تر با resolveShareRule مشخص می‌شود.
    const clubSetting = await getClubSetting(prisma);

    const PLAN_LABELS = {
      [ITEM_TYPES.WORKOUT_PLAN]: "برنامه تمرینی",
      [ITEM_TYPES.NUTRITION_PLAN]: "برنامه غذایی",
    };
    const requestedPlans = [];
    const seenPlanTypes = new Set();

    for (const raw of Array.isArray(data.plans) ? data.plans : []) {
      const type = raw?.type;

      if (!PLAN_LABELS[type]) {
        return NextResponse.json({ error: "نوع برنامه‌ی انتخاب‌شده معتبر نیست." }, { status: 400 });
      }

      if (seenPlanTypes.has(type)) continue;
      seenPlanTypes.add(type);

      // قیمت «فقط» از پروفایل مربیِ کلاس خوانده می‌شود؛ هر price ارسالی از کلاینت نادیده گرفته می‌شود.
      // همان قانون صفحه‌ی فروش برنامه (quotePlan): اگر قیمت یا سهم تعریف نشده باشد، ثبت انجام نمی‌شود.
      const quote = await quotePlan(prisma, { coachId: selectedClass.coachId, type });
      if (!quote.ok) {
        return NextResponse.json({ error: quote.error, code: quote.code }, { status: quote.status });
      }

      requestedPlans.push({ type, price: quote.price });
    }

    const normalizedPaymentMethod = ["CASH", "ONLINE", "POS"].includes(paymentMethod)
      ? paymentMethod
      : "CASH";

    // ------------------------------------------------------
    // شهریه قسطی (اختیاری)
    // ------------------------------------------------------
    const installmentInput =
      data.installment && typeof data.installment === "object" ? data.installment : null;
    let installmentFirstAmount = null;
    let installmentDueDate = null;

    if (installmentInput) {
      installmentFirstAmount = Number(installmentInput.firstAmount);
      if (!Number.isInteger(installmentFirstAmount) || installmentFirstAmount <= 0) {
        return NextResponse.json({ error: "مبلغ قسط اول باید عدد صحیح مثبت (تومان) باشد." }, { status: 400 });
      }

      installmentDueDate = parseDateInput(installmentInput.dueDate, { endOfDay: true });
      if (!installmentDueDate) {
        return NextResponse.json({ error: "تاریخ سررسید قسط دوم معتبر نیست." }, { status: 400 });
      }

      if (INSTALLMENT_COUNT !== 2) {
        return NextResponse.json({ error: "فعلاً فقط پرداخت در دو قسط پشتیبانی می‌شود." }, { status: 400 });
      }
    }

    const paidAt = new Date();

    const result = await prisma.$transaction(
      async (tx) => {
        // ------------------------------------------------------
        // دوره‌های فعال + دوره‌ی معلق این شاگرد در این کلاس
        // ------------------------------------------------------
        const periods = await tx.tuitionPeriod.findMany({
          where: {
            memberId: parsedMemberId,
            classId: parsedClassId,
            OR: [{ isActive: true }, { tuitionId: null }],
          },
          orderBy: { startDate: "desc" },
        });

        // ------------------------------------------------------
        // ثبت‌نام دیرهنگام گروهی (فقط برای «اولین» پرداخت)
        // اگر شاگرد بین شروع جلسه اول و جلسه دوم ثبت‌نام کرده،
        // جلسه‌ی اول برایش غیبت حساب می‌شود.
        // ------------------------------------------------------
        let lateFirstSession = null;

        if (selectedClass.type === "GROUP") {
          const previousTuitions = await tx.tuition.count({
            where: {
              memberId: parsedMemberId,
              classId: parsedClassId,
              deletedAt: null,
            },
          });

          if (previousTuitions === 0 && enrollment.createdAt) {
            const cutoff = await getGroupEnrollmentCutoff(tx, parsedClassId);
            const enrolledAt = new Date(enrollment.createdAt);

            if (
              cutoff.ok &&
              cutoff.firstSession &&
              cutoff.cutoff &&
              enrolledAt >= cutoff.firstSession &&
              enrolledAt < cutoff.cutoff
            ) {
              const existingFirstAttendance = await tx.attendance.findFirst({
                where: {
                  memberId: parsedMemberId,
                  classId: parsedClassId,
                  classScheduleId: cutoff.firstScheduleId,
                  date: cutoff.firstSession,
                },
              });

              if (!existingFirstAttendance) {
                lateFirstSession = {
                  date: cutoff.firstSession,
                  scheduleId: cutoff.firstScheduleId,
                };
              }
            }
          }
        }

        const plan = planTuitionPeriod({
          periods,
          classTotalSessions: totalSessions,
          paidAt,
          // تاریخ شروع دوره باید قبل از غیبت جلسه‌ی اول نباشد،
          // وگرنه آن غیبت بیرون از بازه‌ی دوره می‌افتد.
          sessionStart: lateFirstSession ? lateFirstSession.date : null,
        });

        // شاگرد هنوز دوره‌ی پرداخت‌شده‌ی زنده دارد؛ ثبت شهریه‌ی جدید ممنوع است.
        // (قبلاً این حالت به‌جای پیام درست، خطای ۵۰۰ می‌داد.)
        if (plan.mode === "BLOCKED") {
          const blocked = new Error("LIVE_PERIOD_EXISTS");
          blocked.status = 409;
          blocked.userMessage = `این شاگرد هنوز دوره‌ی فعال با ${plan.remainingSessions} جلسه‌ی باقی‌مانده دارد؛ ثبت شهریه‌ی جدید ممکن نیست.`;
          throw blocked;
        }

        // قسط دومِ پرداخت‌نشده‌ی شهریه‌ی قبلی: تا تسویه نشود شهریه‌ی جدید ثبت نمی‌شود.
        const unpaidPlan = await tx.tuitionInstallmentPlan.findFirst({
          where: { memberId: parsedMemberId, classId: parsedClassId, status: "ACTIVE" },
          select: { id: true },
        });
        if (unpaidPlan) {
          const unpaid = new Error("UNPAID_INSTALLMENT");
          unpaid.status = 409;
          unpaid.userMessage =
            "قسط دومِ شهریه‌ی قبلی این شاگرد هنوز پرداخت نشده است؛ ابتدا آن را ثبت کنید.";
          throw unpaid;
        }

        if (installmentDueDate) {
          if (installmentDueDate.getTime() <= paidAt.getTime()) {
            const bad = new Error("DUE_DATE_PAST");
            bad.status = 400;
            bad.userMessage = "تاریخ سررسید قسط دوم باید بعد از امروز باشد.";
            throw bad;
          }
          if (installmentDueDate.getTime() > plan.endDate.getTime()) {
            const bad = new Error("DUE_DATE_AFTER_PERIOD");
            bad.status = 400;
            bad.userMessage = "سررسید قسط دوم نمی‌تواند بعد از پایان دوره‌ی شهریه باشد.";
            throw bad;
          }
        }

        // ------------------------------------------------------
        // ثبت رکورد شهریه
        // ------------------------------------------------------
        // کد تخفیف همیشه سمت سرور و داخل همین تراکنش محاسبه و مصرف می‌شود.
        const discount = await resolveDiscountCode(tx, {
          code: discountCodeInput,
          classId: parsedClassId,
          amount,
        });

        if (!discount.ok) {
          const discountError = new Error(discount.error);
          discountError.isDiscountError = true;
          throw discountError;
        }

        if (discount.discountCode) {
          // شرط maxUses هنگام مصرف هم چک می‌شود تا دو پرداخت هم‌زمان از سقف رد نشوند.
          const consumed = await tx.discountCode.updateMany({
            where: {
              id: discount.discountCode.id,
              isActive: true,
              ...(discount.discountCode.maxUses != null
                ? { usedCount: { lt: discount.discountCode.maxUses } }
                : {}),
            },
            data: { usedCount: { increment: 1 } },
          });

          if (consumed.count !== 1) {
            const discountError = new Error("ظرفیت استفاده از این کد تخفیف تکمیل شده است.");
            discountError.isDiscountError = true;
            throw discountError;
          }
        }

        // ریز اقلام + سهم مربی (snapshot). Tuition.amount جمع کل می‌ماند.
        const breakdown = buildTuitionItems({
          grossClassAmount: amount,
          finalClassAmount: discount.finalAmount,
          coachDiscountAmount: discount.coachDiscountAmount || 0,
          classRule: resolveShareRule({
            coachType: coachFinance?.classShareType,
            coachValue: coachFinance?.classShareValue,
            clubType: clubSetting.classShareType,
            clubValue: clubSetting.classShareValue,
          }),
          planRule: resolveShareRule({
            coachType: coachFinance?.planShareType,
            coachValue: coachFinance?.planShareValue,
            clubType: clubSetting.planShareType,
            clubValue: clubSetting.planShareValue,
          }),
          plans: requestedPlans,
        });

        // ------------------------------------------------------
        // شهریه قسطی: شهریه‌ی کلاس بین دو قسط تقسیم می‌شود (سهم مربی و تخفیف هم به نسبت).
        // برنامه‌های اضافه فقط در قسط اول و کامل پرداخت می‌شوند.
        // ------------------------------------------------------
        let firstItems = breakdown.items;
        let firstTotal = breakdown.total;
        let firstDiscountAmount = discount.discountAmount;
        let firstDiscountCoachAmount = discount.coachDiscountAmount || 0;
        let installmentPlan = null;

        if (installmentInput) {
          const classItem = breakdown.items.find((item) => item.type === ITEM_TYPES.CLASS);

          const split = splitClassInstallments({
            classAmount: classItem.amount,
            coachShare: classItem.coachShareAmount,
            discountAmount: discount.discountAmount || 0,
            discountCoachAmount: discount.coachDiscountAmount || 0,
            firstAmount: installmentFirstAmount,
          });

          if (!split.ok) {
            const bad = new Error("BAD_INSTALLMENT");
            bad.status = 400;
            bad.userMessage = split.error;
            throw bad;
          }

          firstItems = breakdown.items.map((item) =>
            item.type === ITEM_TYPES.CLASS
              ? { ...item, amount: split.first.amount, coachShareAmount: split.first.coachShare }
              : item
          );
          firstTotal = firstItems.reduce((sum, item) => sum + item.amount, 0);
          firstDiscountAmount = split.first.discountAmount;
          firstDiscountCoachAmount = split.first.discountCoachAmount;

          // تصویر لحظه‌ی ثبتِ قسط دوم؛ بعداً تغییر قانون سهم روی آن اثر نمی‌گذارد.
          installmentPlan = await tx.tuitionInstallmentPlan.create({
            data: {
              memberId: parsedMemberId,
              classId: parsedClassId,
              coachId: selectedClass.coachId,
              totalAmount: classItem.amount,
              secondAmount: split.second.amount,
              secondCoachShare: split.second.coachShare,
              secondSharePercent: classItem.sharePercent,
              secondDiscountAmount: split.second.discountAmount,
              secondDiscountCoachAmount: split.second.discountCoachAmount,
              discountCodeId: discount.discountCode ? discount.discountCode.id : null,
              dueDate: installmentDueDate,
              status: "ACTIVE",
              createdById: Number.isInteger(Number(__auth.user?.id)) ? Number(__auth.user.id) : null,
            },
          });
        }

        const tuition = await tx.tuition.create({
          data: {
            memberId: parsedMemberId,
            classId: parsedClassId,
            coachId: selectedClass.coachId,
            amount: firstTotal,
            discountCodeId: discount.discountCode ? discount.discountCode.id : null,
            discountAmount: firstDiscountAmount,
            discountCoachAmount: firstDiscountCoachAmount,
            paidAt,
            paymentMethod: normalizedPaymentMethod,
            note: typeof note === "string" && note.trim() ? note.trim() : null,
            ...(installmentPlan
              ? { installmentPlanId: installmentPlan.id, installmentNo: 1 }
              : {}),
          },
        });

        await tx.tuitionItem.createMany({
          data: firstItems.map((item) => ({ ...item, tuitionId: tuition.id })),
        });

        // ------------------------------------------------------
        // بستن دوره‌های فعال قبلی (قانون: حداکثر یک دوره‌ی فعال)
        // ------------------------------------------------------
        if (plan.deactivateIds.length > 0) {
          await tx.tuitionPeriod.updateMany({
            where: { id: { in: plan.deactivateIds } },
            data: { isActive: false },
          });
        }

        // ------------------------------------------------------
        // فعال‌سازی دوره‌ی معلق، یا ساخت دوره‌ی جدید
        // ------------------------------------------------------
        // در حالت ACTIVATE_GRACE جلسه‌های مصرف‌شده در مهلت حفظ می‌شود.
        const baseUsedSessions = plan.usedSessions || 0;

        const periodData = {
          tuitionId: tuition.id,
          startDate: plan.startDate,
          endDate: plan.endDate,
          totalSessions: plan.totalSessions,
          usedSessions: baseUsedSessions,
          isActive: baseUsedSessions < plan.totalSessions,
          // پرداخت انجام شد؛ دیگر «در مهلت» نیست.
          graceUntil: null,
        };

        const reusedPeriodId = plan.gracePeriodId ?? plan.pendingPeriodId;

        let tuitionPeriod = reusedPeriodId
          ? await tx.tuitionPeriod.update({
              where: { id: reusedPeriodId },
              data: periodData,
            })
          : await tx.tuitionPeriod.create({
              data: {
                memberId: parsedMemberId,
                classId: parsedClassId,
                ...periodData,
              },
            });

        if (installmentPlan) {
          await tx.tuitionInstallmentPlan.update({
            where: { id: installmentPlan.id },
            data: { tuitionPeriodId: tuitionPeriod.id },
          });
        }

        // سابقه‌ی مهلت: این مهلت با پرداخت تسویه شد.
        if (plan.gracePeriodId) {
          await tx.tuitionPeriodGrace.updateMany({
            where: { tuitionPeriodId: plan.gracePeriodId, settledAt: null },
            data: { settledAt: paidAt },
          });
        }

        // ------------------------------------------------------
        // غیبت جلسه‌ی اول برای ثبت‌نام دیرهنگام
        // ------------------------------------------------------
        if (lateFirstSession) {
          await tx.attendance.create({
            data: {
              memberId: parsedMemberId,
              classId: parsedClassId,
              classScheduleId: lateFirstSession.scheduleId,
              tuitionPeriodId: tuitionPeriod.id,
              date: lateFirstSession.date,
              status: "ABSENT",
              note: "غیبت جلسه اول به دلیل ثبت‌نام پس از شروع جلسه اول",
            },
          });

          tuitionPeriod = await tx.tuitionPeriod.update({
            where: { id: tuitionPeriod.id },
            data: {
              usedSessions: baseUsedSessions + 1,
              isActive: baseUsedSessions + 1 < plan.totalSessions,
            },
          });
        }

        return {
          tuition,
          tuitionPeriod,
          installmentPlan,
          renewal: {
            mode: plan.mode,
            graceSessions: plan.mode === "ACTIVATE_GRACE" ? baseUsedSessions : 0,
          },
        };
      },
      { isolationLevel: "Serializable" }
    );

    const message =
      result.renewal.mode === "ACTIVATE_GRACE"
        ? result.renewal.graceSessions > 0
          ? `شهریه ثبت شد و مهلت پرداخت تسویه شد؛ ${result.renewal.graceSessions} جلسه‌ی مصرف‌شده در مهلت در دوره حفظ شد.`
          : "شهریه ثبت شد و مهلت پرداخت تسویه شد."
        : installmentInput
          ? "قسط اول شهریه ثبت شد و دوره فعال شد."
          : "شهریه با موفقیت ثبت شد.";

    return NextResponse.json(
      { success: true, message, ...result },
      { status: 201 }
    );
  } catch (error) {
    if (error?.userMessage) {
      return NextResponse.json({ error: error.userMessage }, { status: error.status || 400 });
    }

    if (error?.isDiscountError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }

    // تداخل تراکنش Prisma (Serializable)
    if (error?.code === "P2034") {
      return NextResponse.json(
        { error: "همزمان عملیات دیگری روی دوره شهریه انجام شده است. لطفاً دوباره تلاش کنید." },
        { status: 409 }
      );
    }

    // جزئیات فنی (نام جدول/ستون) فقط در development برگردانده می‌شود.
    return handleApiError(error, "خطا در ثبت شهریه", "POST /api/tuitions error:");
  }
}
