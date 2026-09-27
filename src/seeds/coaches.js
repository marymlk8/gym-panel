const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

// تولید کد ملی یکتای ۱۰ رقمی
function makeNationalCode(i) {
  return `101${String(i).padStart(7, "0")}`;
}

// تولید شماره تماس
function makePhone(i) {
  return `0912${String(i).padStart(7, "0")}`;
}

async function seedCoaches() {
  console.log("⏳ در حال ثبت ۵ مربی در دیتابیس...");

  const coachData = [
    { firstname: "سارا", lastname: "راد", specialization: "تغذیه ورزشی و رژیم", teachingYears: 5 },
    { firstname: "علی", lastname: "کاظمی", specialization: "بدنسازی و فیتنس", teachingYears: 8 },
    { firstname: "نیلوفر", lastname: "امینی", specialization: "حرکات اصلاحی و پیلاتس", teachingYears: 4 },
    { firstname: "رضا", lastname: "شریفی", specialization: "کراس‌فیت و فانکشنال", teachingYears: 6 },
    { firstname: "مهسا", lastname: "کمالی", specialization: "یوگا و انعطاف‌پذیری", teachingYears: 3 },
  ];

  for (let idx = 0; idx < coachData.length; idx++) {
    const c = coachData[idx];
    const i = idx + 1;
    const nationalCode = makeNationalCode(i);

    await prisma.coach.upsert({
      where: { nationalCode },
      update: {
        firstname: c.firstname,
        lastname: c.lastname,
        specialization: c.specialization,
        teachingYears: c.teachingYears,
      },
      create: {
        firstname: c.firstname,
        lastname: c.lastname,
        nationalCode: nationalCode,
        phone: makePhone(i),
        specialization: c.specialization,
        teachingYears: c.teachingYears,
        bio: `مربی رسمی آکادمی با تخصص در ${c.specialization}`,
        address: "تهران",
      },
    });
  }

  console.log("✅ ۵ مربی با موفقیت ثبت/بروزرسانی شدند.");
}

// اگر فایل مستقیماً با دستور node اجرا شد:
if (require.main === module) {
  seedCoaches()
    .then(async () => await prisma.$disconnect())
    .catch(async (e) => {
      console.error("❌ خطا در ثبت مربی‌ها:", e);
      await prisma.$disconnect();
      process.exit(1);
    });
}

module.exports = { seedCoaches };
