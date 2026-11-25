// بازگردانی اطلاعات از فایل بکاپ JSON خود برنامه (Settings → Backup)
//
//   node scripts/restore-from-backup.mjs <مسیر فایل بکاپ> [--wipe]
//
// • فقط روی دیتابیس DATABASE_URL کار می‌کند و قبل از شروع اسمش را نشان می‌دهد و تأیید می‌گیرد.
// • اگر جدول‌ها خالی نباشند، بدون --wipe متوقف می‌شود. با --wipe همه‌ی جدول‌های برنامه
//   (نه تاریخچه‌ی migration) خالی می‌شود و بعد بکاپ بازگردانده می‌شود.
// • رمز کاربران در بکاپ نیست: ADMIN و RECEPTION رمز را از ADMIN_PASSWORD و RECEPTION_PASSWORD
//   در .env می‌گیرند؛ معلم‌ها و هنرجوها رمز تصادفی می‌گیرند و باید از تنظیمات برنامه رمز جدید بگیرند.
// • این جدول‌ها در بکاپ نیستند و بازگردانده نمی‌شوند: studentMessage، absenceExplanation،
//   tuitionPayment، loginAttempt.

import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import readline from "node:readline/promises";
import { pathToFileURL } from "node:url";

// ترتیب درج (والدها قبل از فرزندها). اگر کاربر دیتابیس superuser باشد، ترتیب مهم نیست.
export const TABLES = [
  ["clubSetting", "ClubSetting"],
  ["teachers", "Teacher"],
  ["students", "Student"],
  ["classes", "Class"],
  ["classSchedules", "ClassSchedule"],
  ["enrollments", "Enrollment"],
  ["studentSchedules", "StudentSchedule"],
  ["discountCodes", "DiscountCode"],
  ["tuitions", "Tuition"],
  ["tuitionPeriods", "TuitionPeriod"],
  ["tuitionPeriodExtensions", "TuitionPeriodExtension"],
  ["paymentGraces", "PaymentGrace"],
  ["attendances", "Attendance"],
  ["studentEvaluations", "StudentEvaluation"],
  ["coachPayouts", "CoachPayout"],
  ["expenses", "Expense"],
  ["auditLogs", "AuditLog"],
  ["users", "User"],
];

export const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);

export function dbNameOf(url) {
  try {
    return new URL(url).pathname.replace(/^\//, "");
  } catch {
    return "";
  }
}

export function chunk(arr, size) {
  const out = [];
  for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
  return out;
}

/** کاربران بکاپ، رمز ندارند؛ برای هر نقش یک hash می‌سازیم. */
export async function prepareUsers(rows, hash, env = process.env) {
  const cache = new Map();
  const hashFor = async (plain) => {
    if (!cache.has(plain)) cache.set(plain, await hash(plain));
    return cache.get(plain);
  };

  const out = [];
  for (const u of rows) {
    let plain = null;
    if (u.role === "ADMIN") plain = env.ADMIN_PASSWORD || null;
    if (u.role === "RECEPTION") plain = env.RECEPTION_PASSWORD || null;
    if (!plain) plain = crypto.randomBytes(24).toString("base64url"); // رمز غیرقابل‌حدس؛ بعداً از برنامه عوض می‌شود
    out.push({ ...u, passwordHash: await hashFor(plain) });
  }
  return out;
}

async function main() {
  const file = process.argv[2];
  const wipe = process.argv.includes("--wipe");
  if (!file || file.startsWith("--")) {
    console.log("استفاده: node scripts/restore-from-backup.mjs <فایل بکاپ.json> [--wipe]");
    process.exit(1);
  }
  if (!process.env.DATABASE_URL) {
    console.log("✘ DATABASE_URL در .env نیست.");
    process.exit(1);
  }

  const full = path.resolve(file.replace(/^~/, process.env.HOME || "~"));
  if (!fs.existsSync(full)) {
    console.log(`✘ فایل پیدا نشد: ${full}`);
    process.exit(1);
  }

  const backup = JSON.parse(fs.readFileSync(full, "utf8"));
  if (backup?.meta?.format !== "academy-backup" || !backup.tables) {
    console.log("✘ این فایل، بکاپ این برنامه نیست.");
    process.exit(1);
  }

  console.log(`\nبکاپ تهیه‌شده در: ${backup.meta.exportedAt}`);
  console.log("تعداد ردیف‌ها در بکاپ:");
  for (const [k] of TABLES) console.log(`  ${k}: ${(backup.tables[k] || []).length}`);

  const dbName = dbNameOf(process.env.DATABASE_URL);
  console.log(`\nاطلاعات داخل دیتابیس «${dbName}» بازگردانده می‌شود${wipe ? " (بعد از خالی‌کردن جدول‌ها)" : ""}.`);
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = (await rl.question(`برای تأیید، همین اسم دیتابیس را بنویس (${dbName}): `)).trim();
  rl.close();
  if (answer !== dbName) {
    console.log("لغو شد. تغییری داده نشد.");
    process.exit(1);
  }

  const { PrismaClient, Prisma } = await import("@prisma/client");
  const bcrypt = (await import("bcryptjs")).default;
  const db = new PrismaClient({ datasourceUrl: process.env.DATABASE_URL });

  try {
    // وجود جدول‌ها
    try {
      await db.student.count();
    } catch {
      console.log("✘ جدول‌ها وجود ندارند. اول `npm run db:reset` را اجرا کن.");
      process.exit(1);
    }

    if (wipe) {
      const tables = await db.$queryRawUnsafe(
        "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' AND table_type = 'BASE TABLE' AND table_name <> '_prisma_migrations'"
      );
      if (tables.length) {
        const list = tables.map((t) => `"${t.table_name}"`).join(", ");
        await db.$executeRawUnsafe(`TRUNCATE TABLE ${list} RESTART IDENTITY CASCADE`);
        console.log(`✔ ${tables.length} جدول خالی شد`);
      }
    } else {
      const existing = (await db.student.count()) + (await db.teacher.count()) + (await db.class.count()) + (await db.user.count());
      if (existing > 0) {
        console.log("✘ جدول‌ها خالی نیستند. اگر مطمئنی، با --wipe اجرا کن.");
        process.exit(1);
      }
    }

    const [{ is_superuser }] = await db.$queryRawUnsafe("SHOW is_superuser");
    const relaxFk = is_superuser === "on";

    // فیلدهای Json که مقدار null دارند باید DbNull شوند (اگر Prisma اطلاعات مدل را بدهد)
    const models = Prisma.dmmf?.datamodel?.models || [];
    const jsonFields = (modelName) =>
      (models.find((m) => m.name === modelName)?.fields || []).filter((f) => f.type === "Json").map((f) => f.name);

    await db.$transaction(
      async (tx) => {
        if (relaxFk) await tx.$executeRawUnsafe("SET LOCAL session_replication_role = replica");

        for (const [key, modelName] of TABLES) {
          let rows = backup.tables[key] || [];
          if (!rows.length) continue;

          if (key === "users") rows = await prepareUsers(rows, (p) => bcrypt.hash(p, 10));

          const jf = jsonFields(modelName);
          if (jf.length) {
            rows = rows.map((r) => {
              const c = { ...r };
              for (const f of jf) if (c[f] === null) c[f] = Prisma.DbNull;
              return c;
            });
          }

          for (const part of chunk(rows, 500)) {
            await tx[lowerFirst(modelName)].createMany({ data: part });
          }
          console.log(`✔ ${key}: ${rows.length} ردیف`);
        }
      },
      { timeout: 300000, maxWait: 20000 }
    );

    // شمارنده‌ی شناسه‌ها را بعد از آخرین شناسه تنظیم کن
    for (const [, table] of TABLES) {
      const [{ seq }] = await db.$queryRawUnsafe(`SELECT pg_get_serial_sequence('"${table}"', 'id') AS seq`);
      if (!seq) continue;
      await db.$queryRawUnsafe(
        `SELECT setval('${seq}', COALESCE((SELECT MAX("id") FROM "${table}"), 1), (SELECT COUNT(*) > 0 FROM "${table}"))`
      );
    }
    console.log("✔ شمارنده‌ی شناسه‌ها تنظیم شد");

    console.log("\n=== بازگردانی تمام شد ===");
    console.log("رمز ADMIN و RECEPTION از .env آمده است؛ رمز معلم‌ها و هنرجوها را از تنظیمات برنامه دوباره بساز.\n");
  } catch (e) {
    console.log(`\n✘ خطا: ${e.message?.split("\n").slice(-3).join(" ")}`);
    console.log("هیچ داده‌ای نیمه‌کاره ثبت نشد (عملیات یک تراکنش بود). متن خطا را بفرست.");
    process.exitCode = 1;
  } finally {
    await db.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
