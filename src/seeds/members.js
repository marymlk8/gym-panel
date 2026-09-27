const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();

function makeNationalCode(i) {
  return `201${String(i).padStart(7, "0")}`;
}

function makePhone(i) {
  return `0935${String(i).padStart(7, "0")}`;
}

async function seedMembers() {
  console.log("⏳ در حال ثبت ۱۵ شاگرد در دیتابیس...");

  const memberNames = [
    { first: "مهدی", last: "خسروی" },
    { first: "فاطمه", last: "موسوی" },
    { first: "امیرحسین", last: "تهرانی" },
    { first: "روژان", last: "حسینی" },
    { first: "پویا", last: "احمدی" },
    { first: "نرگس", last: "صالحی" },
    { first: "کیان", last: "صفری" },
    { first: "پریا", last: "نوری" },
    { first: "آرش", last: "مرادی" },
    { first: "دنیا", last: "ابراهیمی" },
    { first: "سینا", last: "یوسفی" },
    { first: "یلدا", last: "فلاح" },
    { first: "حمیدرضا", last: "شاکری" },
    { first: "بهار", last: "صادقی" },
    { first: "پارسا", last: "جعفری" },
  ];

  for (let idx = 0; idx < memberNames.length; idx++) {
    const item = memberNames[idx];
    const i = idx + 1;
    const nationalCode = makeNationalCode(i);

    await prisma.member.upsert({
      where: { nationalCode },
      update: {
        firstname: item.first,
        lastname: item.last,
      },
      create: {
        firstname: item.first,
        lastname: item.last,
        fathername: "—",
        nationalCode: nationalCode,
        phone: makePhone(i),
        emergencyPhone: `0912${String(9000000 + i)}`,
        educationLevel: "STUDENT",
        level: "BEGINNER",
        height: 165 + (i % 15),
        initialWeight: 55 + (i % 25),
        fitnessGoal: i % 2 === 0 ? "WEIGHT_LOSS" : "MUSCLE_GAIN",
        address: "تهران",
        notes: "ثبت‌نام اولیه برای تست پنل آکادمی",
        traits: "منظم و علاقه‌مند به تمرین",
      },
    });
  }

  console.log("✅ ۱۵ شاگرد با موفقیت ثبت/بروزرسانی شدند.");
}

// اگر فایل مستقیماً با دستور node اجرا شد:
if (require.main === module) {
  seedMembers()
    .then(async () => await prisma.$disconnect())
    .catch(async (e) => {
      console.error("❌ خطا در ثبت شاگردها:", e);
      await prisma.$disconnect();
      process.exit(1);
    });
}

module.exports = { seedMembers };
