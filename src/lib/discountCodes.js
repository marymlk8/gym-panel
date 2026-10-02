// منطق اعتبارسنجی و محاسبه‌ی کد تخفیف شهریه.
//
// این تابع هم در پیش‌نمایش (POST /api/discount-codes/validate) و هم در لحظه‌ی
// ثبت واقعی شهریه (POST /api/tuitions) استفاده می‌شود تا محاسبه همیشه سمت سرور
// و یکسان انجام شود. هیچ‌وقت نباید به مبلغ تخفیفی که از فرانت‌اند می‌آید اعتماد
// کرد؛ فرانت‌اند فقط «کد» را می‌فرستد، مبلغ نهایی همیشه اینجا حساب می‌شود.

/**
 * @param {import("@prisma/client").PrismaClient | import("@prisma/client").Prisma.TransactionClient} prisma
 * @param {{ code: string, classId: number, amount: number }} params
 */
export async function resolveDiscountCode(prisma, { code, classId, amount }) {
  const normalizedCode = String(code || "").trim().toUpperCase();
  const baseAmount = Number(amount);

  if (!normalizedCode) {
    return {
      ok: true,
      discountCode: null,
      discountAmount: 0,
      coachDiscountAmount: 0,
      clubDiscountAmount: 0,
      finalAmount: baseAmount,
    };
  }

  if (!Number.isFinite(baseAmount) || baseAmount <= 0) {
    return {
      ok: false,
      reason: "INVALID_AMOUNT",
      error: "مبلغ شهریه این کلاس نامعتبر است.",
    };
  }

  const discountCode = await prisma.discountCode.findUnique({
    where: { code: normalizedCode },
    include: {
      coach: { select: { id: true, firstname: true, lastname: true } },
    },
  });

  if (!discountCode) {
    return { ok: false, reason: "NOT_FOUND", error: "کد تخفیف یافت نشد." };
  }

  if (!discountCode.isActive) {
    return {
      ok: false,
      reason: "INACTIVE",
      error: "این کد تخفیف غیرفعال شده است.",
    };
  }

  if (discountCode.expiresAt && new Date() > new Date(discountCode.expiresAt)) {
    return {
      ok: false,
      reason: "EXPIRED",
      error: "مهلت استفاده از این کد تخفیف تمام شده است.",
    };
  }

  if (discountCode.maxUses != null && discountCode.usedCount >= discountCode.maxUses) {
    return {
      ok: false,
      reason: "MAX_USES_REACHED",
      error: "ظرفیت استفاده از این کد تخفیف تکمیل شده است.",
    };
  }

  // فیلد classId فعلاً در مدل DiscountCode وجود ندارد؛ فقط در صورت افزوده شدن به schema بررسی می‌شود.
  if (
    "classId" in discountCode &&
    discountCode.classId != null &&
    Number(discountCode.classId) !== Number(classId)
  ) {
    return {
      ok: false,
      reason: "CLASS_MISMATCH",
      error: "این کد تخفیف برای این کلاس معتبر نیست.",
    };
  }

  // کدِ اختصاصی مربی: فقط برای کلاس‌های همان مربی معتبر است.
  // coachId == null یعنی کد عمومی (آموزشگاه) و برای همه‌ی کلاس‌ها قابل استفاده است.
  if (discountCode.coachId != null) {
    const targetClass = await prisma.class.findUnique({
      where: { id: Number(classId) },
      select: { coachId: true },
    });

    if (!targetClass || targetClass.coachId !== discountCode.coachId) {
      const coachName = discountCode.coach
        ? `${discountCode.coach.firstname} ${discountCode.coach.lastname}`.trim()
        : "یک مربی خاص";
      return {
        ok: false,
        reason: "COACH_MISMATCH",
        error: `این کد تخفیف اختصاصی مربی «${coachName}» است و برای این کلاس معتبر نیست.`,
      };
    }
  }

  let discountAmount = 0;

  if (discountCode.type === "PERCENT") {
    const percent = Math.min(Math.max(Number(discountCode.value), 0), 100);
    discountAmount = Math.round((baseAmount * percent) / 100);
  } else {
    discountAmount = Math.round(Number(discountCode.value));
  }

  // تخفیف هرگز نمی‌تواند منفی باشد یا از کل مبلغ شهریه بیشتر شود.
  discountAmount = Math.min(Math.max(discountAmount, 0), baseAmount);

  // تقسیم تخفیف بین مربی و آموزشگاه (طبق تنظیم خود کد)
  const bearer = discountCode.bearer || "CLUB";
  let coachPercent = 0;
  if (bearer === "COACH") coachPercent = 100;
  else if (bearer === "SHARED") {
    coachPercent = Math.min(Math.max(Number(discountCode.coachSharePercent || 0), 0), 100);
  }

  const coachDiscountAmount = Math.round((discountAmount * coachPercent) / 100);
  const clubDiscountAmount = discountAmount - coachDiscountAmount;

  return {
    ok: true,
    discountCode,
    discountAmount,
    coachDiscountAmount,
    clubDiscountAmount,
    finalAmount: baseAmount - discountAmount,
  };
}
