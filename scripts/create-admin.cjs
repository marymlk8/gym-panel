// اسکریپت ساخت/آپدیت کاربر ادمین
//
// استفاده:
//   node scripts/create-admin.cjs <username> <password>
//
// مثال:
//   node scripts/create-admin.cjs admin MySecurePass123
//
// اگه یوزرنیم از قبل وجود داشته باشه، فقط پسورد و نقشش آپدیت می‌شه (upsert)،
// در غیر این صورت یوزر جدید با نقش ADMIN ساخته می‌شه.

const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");

const prisma = new PrismaClient();

async function main() {
  const [, , username, password] = process.argv;

  if (!username || !password) {
    console.error("استفاده: node scripts/create-admin.cjs <username> <password>");
    process.exit(1);
  }

  if (password.length < 6) {
    console.error("رمز عبور باید حداقل ۶ کاراکتر باشه.");
    process.exit(1);
  }

  const passwordHash = await bcrypt.hash(password, 10);

  const user = await prisma.user.upsert({
    where: { username },
    update: {
      passwordHash,
      role: "ADMIN",
      isActive: true,
    },
    create: {
      username,
      passwordHash,
      role: "ADMIN",
      isActive: true,
    },
  });

  console.log(`✅ کاربر ادمین آماده است: ${user.username} (id: ${user.id})`);
}

main()
  .catch((error) => {
    console.error("خطا در ساخت کاربر ادمین:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
