import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import {
  computeGraceUntil,
  isGracePeriod,
  isLivePeriod,
} from "@/lib/tuitionPeriods";
import { graceExtensionState, nextGraceUntil } from "@/lib/graceExtension";

// ==========================================================
// /api/tuition-grace
//
// GET  — وضعیت مهلت پرداخت یک شاگرد در یک کلاس (برای نمایش در UI؛ ادمین و منشی):
//        ?memberId=&classId=  →  { state: NONE | PAID | GRACE | GRACE_EXPIRED, ... }
// POST — اعطا یا «تمدید» مهلت پرداخت به شاگردی که هنوز شهریه نداده
//
// body: { memberId, classId, days }   (days: عدد صحیح ۱ تا ۳۰؛ معمولاً ۷، ۱۰ یا ۱۵)
//
// نتیجه: یک دوره‌ی فعال با tuitionId=null و graceUntil=الان+days.
// endDate همان graceUntil است، پس بعد از سررسید خودبه‌خود حضور ثبت نمی‌شود.
// جلسه‌هایی که در مهلت ثبت شوند به همین دوره می‌چسبند. با ثبت شهریه
// (POST /api/tuitions) همین دوره به پرداخت وصل می‌شود و جلسه‌ها حفظ می‌شوند.
// اگر پرداخت نشود، مهلت تمام می‌شود و دوره غیرفعال می‌ماند.
//
// قوانین:
//  - فقط مدیر (ADMIN) می‌تواند مهلت بدهد
//  - شاگرد باید در کلاس ثبت‌نام فعال داشته باشد و کلاس آرشیو نباشد
//  - اگر دوره‌ی پرداخت‌شده‌ی زنده دارد، مهلت لازم نیست
//  - اگر الان در مهلتِ فعال است یا مهلتش تمام شده، همین درخواست «تمدید» حساب می‌شود:
//      مهلت فعال  → روزها به انتهای مهلت فعلی اضافه می‌شود
//      مهلت تمام‌شده → از همین الان شروع می‌شود
//  - تعداد تمدیدها محدود است (MAX_GRACE_EXTENSIONS_PER_PERIOD در lib/graceExtension.js)
//  - این «تمدید مهلت پرداخت» است، نه «تمدید مهلت دوره»؛ آن یکی برای دوره‌ی پرداخت‌شده است
// ==========================================================

const MIN_DAYS = 1;
const MAX_DAYS = 30;

// دوره‌های مرتبط با مهلت این شاگرد در این کلاس (پرداخت‌شده‌ها، دوره‌ی مهلت‌دار و دوره‌ی معلق)
function loadGracePeriods(db, memberId, classId) {
  return db.tuitionPeriod.findMany({
    where: { memberId, classId, OR: [{ isActive: true }, { tuitionId: null }] },
    include: { tuition: { select: { deletedAt: true } } },
    orderBy: { startDate: "desc" },
  });
}

function findPaidLive(periods, now) {
  return periods.find(
    (p) => p.tuitionId && !p.tuition?.deletedAt && !isGracePeriod(p) && isLivePeriod(p, now)
  );
}

function parseId(value) {
  const id = Number(value);
  return Number.isInteger(id) && id > 0 ? id : null;
}

function fail(status, userMessage) {
  const err = new Error(userMessage);
  err.status = status;
  err.userMessage = userMessage;
  return err;
}

export async function GET(request) {
  const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
  if (__auth.response) return __auth.response;

  // فقط‌خواندنی است؛ اعطا/تمدید (POST) همچنان فقط ادمین. UI با canGrant می‌فهمد دکمه را نشان بدهد یا نه.
  const canGrant = __auth.user?.role === "ADMIN";

  try {
    const { searchParams } = new URL(request.url);
    const memberId = parseId(searchParams.get("memberId"));
    const classId = parseId(searchParams.get("classId"));
    if (!memberId || !classId) {
      return NextResponse.json({ error: "شناسه شاگرد و کلاس لازم است." }, { status: 400 });
    }

    const now = new Date();
    const [selectedClass, periods] = await Promise.all([
      prisma.class.findUnique({ where: { id: classId }, select: { totalSessions: true } }),
      loadGracePeriods(prisma, memberId, classId),
    ]);

    if (findPaidLive(periods, now)) return NextResponse.json({ state: "PAID", canGrant });

    const grace = periods.find((p) => isGracePeriod(p)) || null;
    if (!grace) return NextResponse.json({ state: "NONE", canGrant, minDays: MIN_DAYS, maxDays: MAX_DAYS });

    const previousCount = await prisma.tuitionPeriodGrace.count({ where: { tuitionPeriodId: grace.id } });
    const ext = graceExtensionState({
      grace,
      previousCount,
      now,
      totalSessions: Number(selectedClass?.totalSessions) || Number(grace.totalSessions) || 0,
    });

    return NextResponse.json({
      state: ext.active ? "GRACE" : "GRACE_EXPIRED",
      graceUntil: grace.graceUntil,
      usedSessions: Number(grace.usedSessions) || 0,
      totalSessions: Number(grace.totalSessions) || 0,
      extensionsUsed: ext.extensionsUsed,
      extensionsLeft: ext.extensionsLeft, // null = بدون محدودیت
      canGrant,
      canExtend: ext.canExtend,
      reason: ext.reason,
      minDays: MIN_DAYS,
      maxDays: MAX_DAYS,
    });
  } catch (error) {
    console.error("GET /api/tuition-grace error:", error);
    return NextResponse.json({ error: "خطا در دریافت وضعیت مهلت پرداخت" }, { status: 500 });
  }
}

export async function POST(request) {
  const __auth = await requireAuth(["ADMIN"]);
  if (__auth.response) return __auth.response;

  try {
    let body = {};
    try {
      body = await request.json();
    } catch {
      body = {};
    }

    const memberId = parseId(body?.memberId);
    const classId = parseId(body?.classId);
    const days = Number(body?.days);
    const actorId = parseId(__auth.user?.id);

    if (!memberId) {
      return NextResponse.json({ error: "شناسه شاگرد معتبر نیست." }, { status: 400 });
    }
    if (!classId) {
      return NextResponse.json({ error: "شناسه کلاس معتبر نیست." }, { status: 400 });
    }
    if (!Number.isInteger(days) || days < MIN_DAYS || days > MAX_DAYS) {
      return NextResponse.json(
        { error: `تعداد روز مهلت باید عدد صحیح بین ${MIN_DAYS} تا ${MAX_DAYS} باشد.` },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(
      async (tx) => {
        const now = new Date();

        const selectedClass = await tx.class.findUnique({
          where: { id: classId },
          select: { id: true, isActive: true, totalSessions: true },
        });

        if (!selectedClass) throw fail(404, "کلاس پیدا نشد.");
        if (!selectedClass.isActive) {
          throw fail(409, "این کلاس آرشیو شده و امکان اعطای مهلت برای آن وجود ندارد.");
        }

        const totalSessions = Number(selectedClass.totalSessions);
        if (!Number.isInteger(totalSessions) || totalSessions <= 0) {
          throw fail(400, "تعداد جلسات برای این کلاس تعریف نشده است.");
        }

        const enrollment = await tx.enrollment.findUnique({
          where: { memberId_classId: { memberId, classId } },
        });

        if (!enrollment) throw fail(400, "این شاگرد در کلاس انتخاب‌شده ثبت‌نام نشده است.");
        if (enrollment.isActive === false) throw fail(409, "ثبت‌نام این شاگرد در کلاس غیرفعال است.");

        const periods = await loadGracePeriods(tx, memberId, classId);

        // دوره‌ی پرداخت‌شده‌ی زنده → نیازی به مهلت نیست
        const paidLive = findPaidLive(periods, now);

        if (paidLive) {
          throw fail(409, "این شاگرد دوره‌ی پرداخت‌شده‌ی فعال دارد؛ نیازی به مهلت پرداخت نیست.");
        }

        const existingGrace = periods.find((p) => isGracePeriod(p)) || null;

        let period;
        let graceUntil;
        let extended = false;

        if (existingGrace) {
          // دوره‌ی مهلت‌دار از قبل هست → این درخواست «تمدید» است (چه مهلت فعال باشد چه تمام‌شده)
          const previousCount = await tx.tuitionPeriodGrace.count({
            where: { tuitionPeriodId: existingGrace.id },
          });

          const state = graceExtensionState({
            grace: existingGrace,
            previousCount,
            now,
            totalSessions,
          });
          if (!state.canExtend) throw fail(409, state.reason);

          graceUntil = nextGraceUntil({
            currentGraceUntil: existingGrace.graceUntil,
            active: state.active,
            now,
            days,
          });
          extended = true;

          period = await tx.tuitionPeriod.update({
            where: { id: existingGrace.id },
            data: { isActive: true, graceUntil, endDate: graceUntil },
          });
        } else {
          // دوره‌ی معلقِ ثبت‌نام (tuitionId=null، غیرفعال، بدون مهلت) به دوره‌ی مهلت تبدیل می‌شود
          const pending = periods.find((p) => !p.isActive && !p.tuitionId) || null;

          graceUntil = computeGraceUntil({ now, days });

          const data = {
            isActive: true,
            tuitionId: null,
            startDate: now,
            endDate: graceUntil,
            graceUntil,
            totalSessions,
            usedSessions: 0,
          };

          period = pending
            ? await tx.tuitionPeriod.update({ where: { id: pending.id }, data })
            : await tx.tuitionPeriod.create({ data: { memberId, classId, ...data } });
        }

        // قانون: حداکثر یک دوره‌ی فعال (دوره‌های منقضیِ هنوز-فعال بسته می‌شوند)
        await tx.tuitionPeriod.updateMany({
          where: { memberId, classId, isActive: true, id: { not: period.id } },
          data: { isActive: false },
        });

        const grace = await tx.tuitionPeriodGrace.create({
          data: {
            tuitionPeriodId: period.id,
            days,
            graceUntil,
            createdById: actorId,
          },
        });

        return { period, grace, graceUntil, days, extended };
      },
      { isolationLevel: "Serializable" }
    );

    return NextResponse.json(
      {
        success: true,
        message: result.extended
          ? `مهلت پرداخت ${result.days} روز تمدید شد (تا ${result.graceUntil.toLocaleDateString("fa-IR")}).`
          : `${result.days} روز مهلت پرداخت داده شد (تا ${result.graceUntil.toLocaleDateString("fa-IR")}).`,
        ...result,
      },
      { status: 201 }
    );
  } catch (error) {
    if (error?.userMessage) {
      return NextResponse.json({ error: error.userMessage }, { status: error.status || 400 });
    }

    if (error?.code === "P2034") {
      return NextResponse.json(
        { error: "همزمان عملیات دیگری روی این دوره انجام شده است. لطفاً دوباره تلاش کنید." },
        { status: 409 }
      );
    }

    console.error("POST /api/tuition-grace error:", error);
    return NextResponse.json({ error: "خطا در اعطای مهلت پرداخت" }, { status: 500 });
  }
}
