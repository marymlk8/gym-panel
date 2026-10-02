import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import { parseClubShare, toNum } from "@/lib/tuitionShare";
import { CLUB_SETTING_ID, getClubSetting, serializeClubSetting } from "@/lib/clubSettings";

const coachSelect = {
  id: true,
  firstname: true,
  lastname: true,
  classShareType: true,
  classShareValue: true,
  planShareType: true,
  planShareValue: true,
};

async function loadCoaches() {
  const coaches = await prisma.coach.findMany({
    select: coachSelect,
    orderBy: [{ lastname: "asc" }, { firstname: "asc" }],
  });
  return coaches.map((c) => ({
    id: c.id,
    name: `${c.firstname} ${c.lastname}`.trim(),
    classShareType: c.classShareType ?? null,
    classShareValue: toNum(c.classShareValue),
    planShareType: c.planShareType ?? null,
    planShareValue: toNum(c.planShareValue),
  }));
}

// GET /api/settings/club-share (فقط ADMIN)
// سهم پیش‌فرض باشگاه + استثنای اختصاصی هر مربی
export async function GET() {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const [setting, coaches] = await Promise.all([getClubSetting(prisma), loadCoaches()]);
    return NextResponse.json({ setting, coaches });
  } catch (error) {
    console.error("GET /api/settings/club-share error:", error);
    return NextResponse.json({ error: "خطا در دریافت تنظیمات سهم باشگاه." }, { status: 500 });
  }
}

// PUT /api/settings/club-share (فقط ADMIN)
// body: {
//   setting: { classShareType, classShareValue, planShareType, planShareValue },
//   coaches: [{ id, classShareType, classShareValue, planShareType, planShareValue }]
// }
// نوع: "PERCENT" | "FIXED"؛ نوع و مقدار خالی = تعریف نشده (برای مربی یعنی «همان پیش‌فرض»).
// فقط پرداخت‌های جدید را تحت تأثیر قرار می‌دهد؛ سهم پرداخت‌های قبلی تغییر نمی‌کند.
export async function PUT(request) {
  const auth = await requireAuth(["ADMIN"]);
  if (auth.response) return auth.response;

  try {
    const body = await request.json().catch(() => ({}));
    const s = body.setting || {};

    const cls = parseClubShare(s.classShareType, s.classShareValue, "شهریه‌ی کلاس");
    if (cls.error) return NextResponse.json({ error: cls.error }, { status: 400 });
    const plan = parseClubShare(s.planShareType, s.planShareValue, "برنامه‌ها");
    if (plan.error) return NextResponse.json({ error: plan.error }, { status: 400 });

    const settingData = {
      classShareType: cls.type,
      classShareValue: cls.value,
      planShareType: plan.type,
      planShareValue: plan.value,
    };

    // اعتبارسنجی همه‌ی مربی‌ها قبل از هر نوشتن
    const coachUpdates = [];
    for (const raw of Array.isArray(body.coaches) ? body.coaches : []) {
      const id = Number(raw?.id);
      if (!Number.isInteger(id) || id <= 0) {
        return NextResponse.json({ error: "شناسه‌ی مربی معتبر نیست." }, { status: 400 });
      }
      const name = raw.name ? `«${raw.name}»` : `#${id}`;
      const c = parseClubShare(raw.classShareType, raw.classShareValue, `شهریه‌ی کلاس مربی ${name}`);
      if (c.error) return NextResponse.json({ error: c.error }, { status: 400 });
      const p = parseClubShare(raw.planShareType, raw.planShareValue, `برنامه‌های مربی ${name}`);
      if (p.error) return NextResponse.json({ error: p.error }, { status: 400 });
      coachUpdates.push({
        id,
        data: {
          classShareType: c.type,
          classShareValue: c.value,
          planShareType: p.type,
          planShareValue: p.value,
        },
      });
    }

    await prisma.$transaction([
      prisma.clubSetting.upsert({
        where: { id: CLUB_SETTING_ID },
        create: { id: CLUB_SETTING_ID, ...settingData },
        update: settingData,
      }),
      ...coachUpdates.map((u) => prisma.coach.update({ where: { id: u.id }, data: u.data })),
    ]);

    const [setting, coaches] = await Promise.all([getClubSetting(prisma), loadCoaches()]);
    return NextResponse.json({ setting, coaches });
  } catch (error) {
    if (error?.code === "P2025") {
      return NextResponse.json({ error: "یکی از مربی‌ها پیدا نشد." }, { status: 404 });
    }
    console.error("PUT /api/settings/club-share error:", error);
    return NextResponse.json({ error: "خطا در ذخیره‌ی تنظیمات سهم باشگاه." }, { status: 500 });
  }
}
