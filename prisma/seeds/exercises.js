// اجرا از ریشه پروژه:node prisma/seeds/exercises.js
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const exercises = [
  // =========================
  // ۱. سینه (CHEST)
  // =========================
  { name: "پرس سینه هالتر", muscleGroup: "CHEST" },
  { name: "پرس سینه دمبل", muscleGroup: "CHEST" },
  { name: "بالا سینه هالتر", muscleGroup: "CHEST" },
  { name: "بالا سینه دمبل", muscleGroup: "CHEST" },
  { name: "زیر سینه هالتر", muscleGroup: "CHEST" },
  { name: "زیر سینه دمبل", muscleGroup: "CHEST" },
  { name: "فلای سینه دمبل (قفسه سینه)", muscleGroup: "CHEST" },
  { name: "فلای سینه سیم‌کش (کراس اور)", muscleGroup: "CHEST" },
  { name: "پرس سینه دستگاه", muscleGroup: "CHEST" },
  { name: "پک دک (پروانه)", muscleGroup: "CHEST" },
  { name: "شنا سوئدی (Push-up)", muscleGroup: "CHEST" },
  { name: "دیپ پارالل سینه", muscleGroup: "CHEST" },
  { name: "پول‌اور دمبل", muscleGroup: "CHEST" },

  // =========================
  // ۲. زیربغل و پشت (BACK)
  // =========================
  { name: "لت سیم‌کش از جلو (Lat Pulldown)", muscleGroup: "BACK" },
  { name: "لت مچ برعکس دست جمع", muscleGroup: "BACK" },
  { name: "بارفیکس دست باز", muscleGroup: "BACK" },
  { name: "بارفیکس مچ برعکس (Chin-up)", muscleGroup: "BACK" },
  { name: "قایقی سیم‌کش (سیتد رو)", muscleGroup: "BACK" },
  { name: "زیربغل هالتر خم", muscleGroup: "BACK" },
  { name: "زیربغل دمبل تک خم (اره‌ای)", muscleGroup: "BACK" },
  { name: "زیربغل تی‌بار (T-Bar)", muscleGroup: "BACK" },
  { name: "ددلیفت رومانیایی", muscleGroup: "BACK" },
  { name: "ددلیفت مرسوم (Conventional Deadlift)", muscleGroup: "BACK" },
  { name: "فیله کمر روی میز (Hyperextension)", muscleGroup: "BACK" },
  { name: "پول‌اور سیم‌کش دست صاف", muscleGroup: "BACK" },

  // =========================
  // ۳. پا و چهارسر ران (LEGS)
  // =========================
  { name: "اسکوات با هالتر از پشت (Back Squat)", muscleGroup: "LEGS" },
  { name: "اسکوات هالتر از جلو (Front Squat)", muscleGroup: "LEGS" },
  { name: "هاگ پا دستگاه", muscleGroup: "LEGS" },
  { name: "پرس پا دستگاه", muscleGroup: "LEGS" },
  { name: "جلو پا ماشین (Leg Extension)", muscleGroup: "LEGS" },
  { name: "پشت پا ماشین خوابیده (Lying Leg Curl)", muscleGroup: "LEGS" },
  { name: "پشت پا ماشین نشسته (Seated Leg Curl)", muscleGroup: "LEGS" },
  { name: "لانجز (قیچی) با دمبل پیاده‌روی", muscleGroup: "LEGS" },
  { name: "اسپلیت اسکوات بلغاری با دمبل", muscleGroup: "LEGS" },
  { name: "گابلت اسکوات با دمبل/کتل‌بل", muscleGroup: "LEGS" },
  { name: "سیسی اسکوات", muscleGroup: "LEGS" },

  // =========================
  // ۴. باسن و سرینی (GLUTES)
  // =========================
  { name: "هیپ تراست با هالتر (Hip Thrust)", muscleGroup: "GLUTES" },
  { name: "پل باسن روی زمین (Glute Bridge)", muscleGroup: "GLUTES" },
  { name: "کیک بک سیم‌کش برای باسن", muscleGroup: "GLUTES" },
  { name: "کیک بک باسن دستگاه", muscleGroup: "GLUTES" },
  { name: "خارج پا دستگاه (ابداکتور)", muscleGroup: "GLUTES" },
  { name: "داخل پا دستگاه (اداکتور)", muscleGroup: "LEGS" },
  { name: "استپ آپ روی باکس با دمبل", muscleGroup: "GLUTES" },

  // =========================
  // ۵. سرشانه و کول (SHOULDERS)
  // =========================
  { name: "پرس سرشانه هالتر نظامی", muscleGroup: "SHOULDERS" },
  { name: "پرس سرشانه دمبل نشسته", muscleGroup: "SHOULDERS" },
  { name: "پرس سرشانه آرنولدی", muscleGroup: "SHOULDERS" },
  { name: "نشر جانب دمبل (نشر از بغل)", muscleGroup: "SHOULDERS" },
  { name: "نشر جانب سیم‌کش", muscleGroup: "SHOULDERS" },
  { name: "نشر جلو دمبل", muscleGroup: "SHOULDERS" },
  { name: "نشر جلو با صفحه هالتر", muscleGroup: "SHOULDERS" },
  { name: "نشر خم دمبل (دلتوئید خلفی)", muscleGroup: "SHOULDERS" },
  { name: "فیس‌پول با سیم‌کش طنابی", muscleGroup: "SHOULDERS" },
  { name: "شراگ دمبل (کول)", muscleGroup: "SHOULDERS" },
  { name: "شراگ هالتر (کول)", muscleGroup: "SHOULDERS" },
  { name: "کول هالتر دست جمع (Upright Row)", muscleGroup: "SHOULDERS" },

  // =========================
  // ۶. جلوبازو (BICEPS)
  // =========================
  { name: "جلوبازو هالتر ایستاده", muscleGroup: "BICEPS" },
  { name: "جلوبازو دمبل متناوب", muscleGroup: "BICEPS" },
  { name: "جلوبازو دمبل چکشی (Hammer Curl)", muscleGroup: "BICEPS" },
  { name: "جلوبازو لاری با هالتر EZ", muscleGroup: "BICEPS" },
  { name: "جلوبازو لاری با دمبل تک", muscleGroup: "BICEPS" },
  { name: "جلوبازو سیم‌کش فیگوری", muscleGroup: "BICEPS" },
  { name: "جلوبازو روی میز بالاسینه با دمبل", muscleGroup: "BICEPS" },
  { name: "جلوبازو تمرکزی تک دمبل", muscleGroup: "BICEPS" },

  // =========================
  // ۷. پشت‌بازو (TRICEPS)
  // =========================
  { name: "پشت‌بازو سیم‌کش با طناب", muscleGroup: "TRICEPS" },
  { name: "پشت‌بازو سیم‌کش با میله V", muscleGroup: "TRICEPS" },
  { name: "پشت‌بازو هالتر خوابیده (Skull Crusher)", muscleGroup: "TRICEPS" },
  { name: "پشت‌بازو دمبل پشت سر تک/جفت", muscleGroup: "TRICEPS" },
  { name: "دیپ پشت‌بازو روی لبه میز/نیمکت", muscleGroup: "TRICEPS" },
  { name: "پشت‌بازو کیک‌بک با دمبل", muscleGroup: "TRICEPS" },
  { name: "پرس سینه دست جمع (پشت‌بازو)", muscleGroup: "TRICEPS" },

  // =========================
  // ۸. ساق پا (CALVES)
  // =========================
  { name: "ساق پا ایستاده دستگاه", muscleGroup: "CALVES" },
  { name: "ساق پا نشسته دستگاه", muscleGroup: "CALVES" },
  { name: "ساق پا دانکی (Donkey Calf Raise)", muscleGroup: "CALVES" },
  { name: "ساق پا تک پا با دمبل روی پله", muscleGroup: "CALVES" },

  // =========================
  // ۹. شکم و میان‌تنه (ABS)
  // =========================
  { name: "کرانچ روی زمین", muscleGroup: "ABS" },
  { name: "کرانچ سیم‌کش زانو زده (Rope Crunch)", muscleGroup: "ABS" },
  { name: "زیرشکم خلبانی (آویز از میله یا پارالل)", muscleGroup: "ABS" },
  { name: "پلانک ثابت (Plank)", muscleGroup: "ABS" },
  { name: "رولر شکم (Ab Wheel)", muscleGroup: "ABS" },
  { name: "چرخش روسی (Russian Twist)", muscleGroup: "ABS" },
  { name: "کرانچ دوچرخه (Bicycle Crunch)", muscleGroup: "ABS" },
  { name: "کرانچ روی میز شیبدار معکوس", muscleGroup: "ABS" },

  // =========================
  // ۱۰. ساعد (FOREARMS)
  // =========================
  { name: "ساعد هالتر مچ برعکس روی نیمکت", muscleGroup: "FOREARMS" },
  { name: "ساعد هالتر مچ به بالا روی نیمکت", muscleGroup: "FOREARMS" },
  { name: "رولر مچ دست با وزنه", muscleGroup: "FOREARMS" },

  // =========================
  // ۱۱. هوازی و کاردیو (CARDIO)
  // =========================
  { name: "تردمیل (پیاده‌روی و دویدن)", muscleGroup: "CARDIO" },
  { name: "دوچرخه ثابت (اسپینینگ)", muscleGroup: "CARDIO" },
  { name: "الپتیکال (اسکی فضایی)", muscleGroup: "CARDIO" },
  { name: "دستگاه پله (Stair Climber)", muscleGroup: "CARDIO" },
  { name: "دستگاه روئینگ (قایقی شبیه‌ساز)", muscleGroup: "CARDIO" },
  { name: "طناب زدن سرعتی", muscleGroup: "CARDIO" },
];

async function seedExercises() {
  console.log("🏋️ شروع ثبت بانک حرکات ورزشی...");

  for (const item of exercises) {
    await prisma.exercise.upsert({
      where: { name: item.name },
      update: { muscleGroup: item.muscleGroup },
      create: {
        name: item.name,
        muscleGroup: item.muscleGroup,
      },
    });
  }

  console.log(`✅ تعداد ${exercises.length} حرکت ورزشی با دسته‌بندی دقیق ثبت/بروزرسانی شدند.`);
}

if (require.main === module) {
  seedExercises()
    .catch((e) => {
      console.error("❌ خطا در اجرای سید حرکات ورزشی:", e);
      process.exit(1);
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = { seedExercises };
