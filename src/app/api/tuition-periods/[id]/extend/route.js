import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import {
  computeExtendedEndDate,
  getRemainingSessions,
} from "@/lib/tuitionPeriods";
import { GRACE_BLOCKS_PERIOD_EXTENSION_MESSAGE } from "@/lib/graceLock";
import {
  MAX_EXTENSIONS_PER_PERIOD,
  PERIOD_EXTENSION_LIMIT_MESSAGE,
  periodExtensionState,
} from "@/lib/periodExtension";

// ==========================================================
// /api/tuition-periods/[id]/extend
//
// POST — تمدید مهلت یک دوره‌ی شهریه (بدون پرداخت، بدون دوره‌ی جدید)
// GET  — سابقه‌ی تمدیدهای همان دوره
//
// مثال: ماه تمام شده و شاگرد ۲ جلسه باقی دارد؛ باشگاه یک هفته مهلت
// می‌دهد تا همان دو جلسه را بگذراند.
//
// POST body: { days: 7 }   (عدد صحیح، ۱ تا ۳۰؛ پیش‌فرض ۷)
//
// قوانین POST:
//  - دوره باید «پرداخت‌شده» باشد (پرداخت حذف‌نشده)
//  - باید حداقل یک جلسه‌ی باقی‌مانده داشته باشد
//  - اگر شهریه‌ی جدیدتری برای همین شاگرد/کلاس ثبت شده باشد، دوره‌ی
//    قدیمی قابل تمدید نیست
//  - اگر «مهلت پرداخت»ِ پرداخت‌نشده‌ای بعد از این دوره برای همین شاگرد/کلاس ثبت شده باشد،
//    تمدید ممکن نیست (این دو مفهوم جدا هستند و هم‌زمان استفاده‌شان دوره‌ها را بی‌صدا می‌بندد؛
//    همین قاعده در lib/graceLock.js برای UI هم هست)
//  - دوره‌ی منقضی‌شده: مهلت از «امروز» حساب می‌شود
//    دوره‌ی هنوز فعال: به تاریخ پایان فعلی اضافه می‌شود
//  - هر دوره فقط یک بار قابل تمدید است (بار دوم ۴۰۹)؛ برای ادامه باید شهریه‌ی جدید ثبت شود
//  - هر تمدید در جدول TuitionPeriodExtension ثبت می‌شود
//    (چه کسی، چه زمانی، چند روز، تاریخ پایان قبلی و جدید)
// ==========================================================

const MIN_DAYS = 1;
const MAX_DAYS = 30;
const DEFAULT_DAYS = 7;

// سقف تعداد تمدید هر دوره: MAX_EXTENSIONS_PER_PERIOD در lib/periodExtension.js (فعلاً فقط یک بار)

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

// ----------------------------------------------------------
// GET — سابقه‌ی تمدیدها
// ----------------------------------------------------------
export async function GET(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { id } = await params;
    const periodId = parseId(id);

    if (!periodId) {
      return NextResponse.json(
        { error: "شناسه دوره شهریه معتبر نیست." },
        { status: 400 }
      );
    }

    const extensions = await prisma.tuitionPeriodExtension.findMany({
      where: { tuitionPeriodId: periodId },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        days: true,
        previousEndDate: true,
        newEndDate: true,
        remainingSessions: true,
        createdAt: true,
        createdBy: {
          select: { id: true, username: true },
        },
      },
    });

    return NextResponse.json(
      { extensions, maxExtensions: MAX_EXTENSIONS_PER_PERIOD, ...periodExtensionState(extensions.length) },
      { status: 200 }
    );
  } catch (error) {
    console.error("GET /api/tuition-periods/[id]/extend error:", error);

    return NextResponse.json(
      { error: "خطا در دریافت سابقه‌ی تمدیدها" },
      { status: 500 }
    );
  }
}

// ----------------------------------------------------------
// POST — تمدید مهلت
// ----------------------------------------------------------
export async function POST(request, { params }) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  try {
    const { id } = await params;
    const periodId = parseId(id);

    if (!periodId) {
      return NextResponse.json(
        { error: "شناسه دوره شهریه معتبر نیست." },
        { status: 400 }
      );
    }

    // کاربری که تمدید را انجام می‌دهد (برای ثبت در سابقه)
    const actorId = parseId(__auth.user?.id);

    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const days =
      body?.days === undefined || body?.days === null || body?.days === ""
        ? DEFAULT_DAYS
        : Number(body.days);

    if (!Number.isInteger(days) || days < MIN_DAYS || days > MAX_DAYS) {
      return NextResponse.json(
        {
          error: `تعداد روز تمدید باید عدد صحیح بین ${MIN_DAYS} تا ${MAX_DAYS} باشد.`,
        },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const period = await tx.tuitionPeriod.findUnique({
          where: { id: periodId },
          include: {
            tuition: { select: { id: true, deletedAt: true } },
          },
        });

        if (!period) {
          const err = new Error("NOT_FOUND");
          err.status = 404;
          err.userMessage = "دوره شهریه پیدا نشد.";
          throw err;
        }

        // فقط دوره‌ی پرداخت‌شده
        if (!period.tuitionId || !period.tuition || period.tuition.deletedAt) {
          const err = new Error("NOT_PAID");
          err.status = 409;
          err.userMessage =
            "این دوره پرداخت‌شده نیست (یا پرداخت آن حذف شده)؛ تمدید مهلت ممکن نیست.";
          throw err;
        }

        const remaining = getRemainingSessions(period);

        if (remaining <= 0) {
          const err = new Error("NO_REMAINING");
          err.status = 409;
          err.userMessage =
            "همه‌ی جلسات این دوره استفاده شده است؛ تمدید مهلت لازم نیست.";
          throw err;
        }

        // اگر شهریه‌ی جدیدتری ثبت شده، دوره‌ی قدیمی قابل تمدید نیست.
        const newerPaidPeriod = await tx.tuitionPeriod.findFirst({
          where: {
            memberId: period.memberId,
            classId: period.classId,
            id: { not: period.id },
            tuitionId: { not: null },
            tuition: { deletedAt: null },
            startDate: { gt: period.startDate },
          },
          select: { id: true },
        });

        if (newerPaidPeriod) {
          const err = new Error("NEWER_PERIOD_EXISTS");
          err.status = 409;
          err.userMessage =
            "برای این شاگرد در این کلاس شهریه‌ی جدیدتری ثبت شده است؛ این دوره‌ی قدیمی قابل تمدید نیست.";
          throw err;
        }

        // قفل دوطرفه با «مهلت پرداخت» (lib/graceLock.js): دو عملیات نباید روی یک کلاس با هم زنده باشند
        const supersedingGrace = await tx.tuitionPeriod.findFirst({
          where: {
            memberId: period.memberId,
            classId: period.classId,
            id: { not: period.id },
            tuitionId: null,
            graceUntil: { not: null },
            startDate: { gt: period.startDate },
          },
          select: { id: true },
        });

        if (supersedingGrace) {
          const err = new Error("GRACE_EXISTS");
          err.status = 409;
          err.userMessage = GRACE_BLOCKS_PERIOD_EXTENSION_MESSAGE;
          throw err;
        }

        // سقف تعداد تمدید: هر دوره فقط یک بار (lib/periodExtension.js)
        const previousExtensionsCount = await tx.tuitionPeriodExtension.count({
          where: { tuitionPeriodId: period.id },
        });

        if (
          MAX_EXTENSIONS_PER_PERIOD !== null &&
          previousExtensionsCount >= MAX_EXTENSIONS_PER_PERIOD
        ) {
          const err = new Error("EXTENSION_LIMIT");
          err.status = 409;
          err.userMessage = PERIOD_EXTENSION_LIMIT_MESSAGE;
          throw err;
        }

        const now = new Date();

        const newEndDate = computeExtendedEndDate({
          endDate: period.endDate,
          now,
          days,
        });

        // این دوره آخرین دوره‌ی پرداخت‌شده است؛ هر دوره‌ی فعال دیگر
        // قدیمی‌تر است و بسته می‌شود تا فقط یک دوره‌ی فعال بماند.
        await tx.tuitionPeriod.updateMany({
          where: {
            memberId: period.memberId,
            classId: period.classId,
            isActive: true,
            id: { not: period.id },
          },
          data: { isActive: false },
        });

        const updated = await tx.tuitionPeriod.update({
          where: { id: period.id },
          data: {
            endDate: newEndDate,
            isActive: true,
          },
        });

        // ثبت سابقه — در همان تراکنش، پس یا هر دو انجام می‌شود یا هیچ‌کدام
        const extension = await tx.tuitionPeriodExtension.create({
          data: {
            tuitionPeriodId: period.id,
            days,
            previousEndDate: period.endDate,
            newEndDate,
            remainingSessions: remaining,
            createdById: actorId,
          },
        });

        return {
          period: updated,
          extension,
          extensionCount: previousExtensionsCount + 1,
          previousEndDate: period.endDate,
          newEndDate,
          remainingSessions: remaining,
          days,
        };
      },
      { isolationLevel: "Serializable" }
    );

    return NextResponse.json(
      {
        success: true,
        message: `مهلت دوره ${result.days} روز تمدید شد (${result.remainingSessions} جلسه باقی‌مانده).`,
        ...result,
      },
      { status: 200 }
    );
  } catch (error) {
    if (error?.userMessage) {
      return NextResponse.json(
        { error: error.userMessage },
        { status: error.status || 400 }
      );
    }

    console.error("POST /api/tuition-periods/[id]/extend error:", error);

    if (error?.code === "P2034") {
      return NextResponse.json(
        { error: "همزمان عملیات دیگری روی این دوره انجام شده است. لطفاً دوباره تلاش کنید." },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { error: "خطا در تمدید مهلت دوره" },
      { status: 500 }
    );
  }
}
