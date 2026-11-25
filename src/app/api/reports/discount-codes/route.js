import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";

const BEARERS = ["CLUB", "COACH", "SHARED"];

function fullName(person) {
  if (!person) return "";
  return `${person.firstname || ""} ${person.lastname || ""}`.trim();
}

function num(value) {
  return value ? Number(value) : 0;
}

// GET /api/reports/discount-codes  (فقط ADMIN)
// سابقه‌ی استفاده از کدهای تخفیف:
//   start, end      بازه‌ی تاریخ پرداخت (ISO)
//   owner           "none" = کدهای عمومی/آموزشگاه | شناسه‌ی مربی = کدهای اختصاصی همان مربی
//   bearer          CLUB | COACH | SHARED
//   code            جستجوی بخشی از متن کد
export async function GET(request) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const { searchParams } = new URL(request.url);

    const paidAt = {};
    const startParam = searchParams.get("start");
    const endParam = searchParams.get("end");
    if (startParam) {
      const d = new Date(startParam);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "تاریخ شروع نامعتبر است." }, { status: 400 });
      }
      paidAt.gte = d;
    }
    if (endParam) {
      const d = new Date(endParam);
      if (Number.isNaN(d.getTime())) {
        return NextResponse.json({ error: "تاریخ پایان نامعتبر است." }, { status: 400 });
      }
      paidAt.lte = d;
    }

    const discountCodeWhere = {};

    const owner = searchParams.get("owner");
    if (owner === "none") {
      discountCodeWhere.coachId = null;
    } else if (owner) {
      const ownerId = Number(owner);
      if (Number.isInteger(ownerId) && ownerId > 0) discountCodeWhere.coachId = ownerId;
    }

    const bearer = searchParams.get("bearer");
    if (bearer && BEARERS.includes(bearer)) discountCodeWhere.bearer = bearer;

    const codeText = (searchParams.get("code") || "").trim().toUpperCase();
    if (codeText) discountCodeWhere.code = { contains: codeText };

    const where = {
      deletedAt: null,
      discountCodeId: { not: null },
      ...(Object.keys(paidAt).length ? { paidAt } : {}),
      ...(Object.keys(discountCodeWhere).length ? { discountCode: discountCodeWhere } : {}),
    };

    const [tuitions, coaches] = await Promise.all([
      prisma.tuition.findMany({
        where,
        orderBy: { paidAt: "desc" },
        take: 2000,
        select: {
          id: true,
          paidAt: true,
          amount: true,
          discountAmount: true,
          discountCoachAmount: true,
          installmentNo: true,
          member: { select: { id: true, firstname: true, lastname: true } },
          coach: { select: { id: true, firstname: true, lastname: true } },
          class: { select: { id: true, title: true } },
          discountCode: {
            select: {
              id: true,
              code: true,
              bearer: true,
              coachSharePercent: true,
              coachId: true,
              coach: { select: { id: true, firstname: true, lastname: true } },
            },
          },
        },
      }),
      prisma.coach.findMany({
        orderBy: [{ firstname: "asc" }, { lastname: "asc" }],
        select: { id: true, firstname: true, lastname: true },
      }),
    ]);

    const rows = tuitions.map((t) => {
      const discount = num(t.discountAmount);
      const coachPart = num(t.discountCoachAmount);
      return {
        id: t.id,
        paidAt: t.paidAt,
        code: t.discountCode?.code || "—",
        ownerCoachId: t.discountCode?.coachId ?? null,
        ownerName: t.discountCode?.coach ? fullName(t.discountCode.coach) : null,
        bearer: t.discountCode?.bearer || "CLUB",
        coachSharePercent: t.discountCode?.coachSharePercent || 0,
        memberId: t.member?.id ?? null,
        memberName: fullName(t.member) || "بدون نام",
        className: t.class?.title || null,
        classCoachName: fullName(t.coach) || null,
        originalAmount: num(t.amount) + discount,
        discountAmount: discount,
        coachDiscountAmount: coachPart,
        clubDiscountAmount: discount - coachPart,
        finalAmount: num(t.amount),
        installmentNo: t.installmentNo ?? null,
      };
    });

    const summary = {
      // قسط دوم همان استفاده‌ی قسط اول است؛ دوباره شمرده نمی‌شود.
      usageCount: rows.filter((r) => r.installmentNo !== 2).length,
      totalDiscount: rows.reduce((s, r) => s + r.discountAmount, 0),
      coachDiscount: rows.reduce((s, r) => s + r.coachDiscountAmount, 0),
      clubDiscount: rows.reduce((s, r) => s + r.clubDiscountAmount, 0),
    };

    const ownerMap = new Map();
    for (const r of rows) {
      const key = r.ownerCoachId ?? "none";
      if (!ownerMap.has(key)) {
        ownerMap.set(key, {
          ownerCoachId: r.ownerCoachId,
          ownerName: r.ownerName || "عمومی (آموزشگاه)",
          usageCount: 0,
          totalDiscount: 0,
          coachDiscount: 0,
          clubDiscount: 0,
        });
      }
      const o = ownerMap.get(key);
      if (r.installmentNo !== 2) o.usageCount += 1;
      o.totalDiscount += r.discountAmount;
      o.coachDiscount += r.coachDiscountAmount;
      o.clubDiscount += r.clubDiscountAmount;
    }
    summary.byOwner = [...ownerMap.values()].sort((a, b) => b.totalDiscount - a.totalDiscount);

    return NextResponse.json({
      summary,
      rows,
      truncated: tuitions.length >= 2000,
      filters: { coaches },
    });
  } catch (error) {
    console.error("GET /api/reports/discount-codes error:", error);
    return NextResponse.json({ error: "خطا در دریافت سابقه‌ی کدهای تخفیف." }, { status: 500 });
  }
}
