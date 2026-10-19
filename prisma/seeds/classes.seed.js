// prisma/seeds/classes.seed.js
const { PrismaClient, Prisma } = require("@prisma/client");

const prisma = new PrismaClient();

// تعریف ساختار ۲ کلاس برای هر مربی
const classTemplates = [
  {
    titleSuffix: "فیتنس و کراس‌فیت گروهی",
    type: "GROUP",
    totalSessions: 12,
    tuitionAmount: "1850000", // ۱ میلیون و ۸۵۰ هزار تومان
    // روزهای زوج: شنبه (۰)، دوشنبه (۲)، چهارشنبه (۴)
    schedules: [
      { dayOfWeek: 0, startTime: "10:00", endTime: "11:30" },
      { dayOfWeek: 2, startTime: "10:00", endTime: "11:30" },
      { dayOfWeek: 4, startTime: "10:00", endTime: "11:30" },
    ],
  },
  {
    titleSuffix: "بدنسازی و فرم‌دهی تخصصی",
    type: "GROUP",
    totalSessions: 12,
    tuitionAmount: "2200000", // ۲ میلیون و ۲۰۰ هزار تومان
    // روزهای فرد: یکشنبه (۱)، سه‌شنبه (۳)، پنج‌شنبه (۵)
    schedules: [
      { dayOfWeek: 1, startTime: "18:00", endTime: "19:30" },
      { dayOfWeek: 3, startTime: "18:00", endTime: "19:30" },
      { dayOfWeek: 5, startTime: "18:00", endTime: "19:30" },
    ],
  },
];

async function seedCoachClasses() {
  console.log("🚀 شروع ایجاد کلاس‌های آزمایشی مربیان...");

  const coaches = await prisma.coach.findMany({
    select: {
      id: true,
      firstname: true,
      lastname: true,
    },
    orderBy: { id: "asc" },
  });

  if (coaches.length === 0) {
    console.log("⚠️ هیچ مربی‌ای در دیتابیس یافت نشد. لطفاً ابتدا مربیان را سید کنید.");
    return;
  }

  for (const coach of coaches) {
    const coachFullName = `${coach.firstname} ${coach.lastname}`.trim();

    await prisma.$transaction(async (tx) => {
      for (const tpl of classTemplates) {
        const fullTitle = `${tpl.titleSuffix} (استاد ${coachFullName})`;

        // ۱. بررسی وجود کلاس برای جلوگیری از تکرار
        let classRecord = await tx.class.findFirst({
          where: {
            coachId: coach.id,
            title: fullTitle,
          },
        });

        // ۲. ساخت کلاس در صورت عدم وجود
        if (!classRecord) {
          classRecord = await tx.class.create({
            data: {
              title: fullTitle,
              coachId: coach.id,
              type: tpl.type,
              totalSessions: tpl.totalSessions,
              tuitionAmount: new Prisma.Decimal(tpl.tuitionAmount),
              isActive: true,
              startDate: new Date(),
            },
          });
        }

        // ۳. ساخت یا بروزرسانی زمان‌بندی‌های کلاس (Schedules)
        for (const sch of tpl.schedules) {
          await tx.classSchedule.upsert({
            where: {
              classId_dayOfWeek_startTime_endTime: {
                classId: classRecord.id,
                dayOfWeek: sch.dayOfWeek,
                startTime: sch.startTime,
                endTime: sch.endTime,
              },
            },
            update: {},
            create: {
              classId: classRecord.id,
              dayOfWeek: sch.dayOfWeek,
              startTime: sch.startTime,
              endTime: sch.endTime,
            },
          });
        }
      }
    });

    console.log(`✅ ۲ کلاس با موفقیت برای مربی «${coachFullName}» ثبت شد.`);
  }

  console.log("🎉 تمام کلاس‌ها با زمان‌بندی دقیق ایجاد شدند!");
}

if (require.main === module) {
  seedCoachClasses()
    .then(async () => {
      await prisma.$disconnect();
    })
    .catch(async (error) => {
      console.error("❌ خطا در ایجاد کلاس‌ها:", error);
      await prisma.$disconnect();
      process.exit(1);
    });
}

module.exports = { seedCoachClasses };
