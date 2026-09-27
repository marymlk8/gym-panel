// prisma/seed.js
const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const { seedCoaches } = require("./seeds/coaches");
const { seedMembers } = require("./seeds/members");

const prisma = new PrismaClient();

// لیست نمونه آیتم‌های تغذیه برای جلوگیری از ارور
const nutritionFoods = [
  "سینه مرغ آب‌پز",
  "تخم مرغ کامل",
  "سفیده تخم مرغ",
  "فیله ماهی سالمون",
  "جو دوسر پرک",
  "برنج کته قهوه‌ای",
  "سیب‌زمینی تنوری",
  "کره بادام زمینی",
  "موز",
  "بروکلی بخارپز"
];

async function main() {
  console.log("🚀 شروع فرآیند جامع Seeding آکادمی...");

  // =========================
  // 1. ADMIN
  // =========================
  const adminUsername = "manager";
  const adminPassword = process.env.ADMIN_PASSWORD || "Admin@123456";

  if (adminPassword.length < 8) {
    throw new Error("ADMIN_PASSWORD must be at least 8 characters long.");
  }

  const adminPasswordHash = await bcrypt.hash(adminPassword, 12);

  const admin = await prisma.user.upsert({
    where: { username: adminUsername },
    update: {
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      isActive: true,
    },
    create: {
      username: adminUsername,
      passwordHash: adminPasswordHash,
      role: "ADMIN",
      isActive: true,
    },
  });

  console.log("✅ Admin user created/updated:", {
    id: admin.id,
    username: admin.username,
    role: admin.role,
  });

  // =========================
  // 2. RECEPTION
  // =========================
  const receptionUsername = "reception";
  const receptionPassword = process.env.RECEPTION_PASSWORD || "Reception@123456";

  if (receptionPassword.length < 8) {
    throw new Error("RECEPTION_PASSWORD must be at least 8 characters long.");
  }

  const receptionPasswordHash = await bcrypt.hash(receptionPassword, 12);

  const reception = await prisma.user.upsert({
    where: { username: receptionUsername },
    update: {
      passwordHash: receptionPasswordHash,
      role: "RECEPTION",
      isActive: true,
    },
    create: {
      username: receptionUsername,
      passwordHash: receptionPasswordHash,
      role: "RECEPTION",
      isActive: true,
      deviceToken: null,
    },
  });

  console.log("✅ Reception user created/updated:", {
    id: reception.id,
    username: reception.username,
    role: reception.role,
  });

  // =========================
  // 3. NUTRITION FOODS
  // =========================
  for (const name of nutritionFoods) {
    await prisma.nutritionFood.upsert({
      where: { name },
      update: { isActive: true },
      create: { name, isActive: true },
    });
  }
  console.log(`✅ Nutrition foods seeded: ${nutritionFoods.length} items`);

  // =========================
  // 4. COACHES & MEMBERS (ماژول‌های جداگانه)
  // =========================
  await seedCoaches();
  await seedMembers();

  console.log("🎉 کلیه عملیات Seeding با موفقیت به پایان رسید.");
}

main()
  .catch((error) => {
    console.error("❌ Seed error:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
