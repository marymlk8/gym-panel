
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const exerciseData = {
  "اسکوات (Squat)": {
    muscleGroup: "پا و باسن",
    sets: 3,
    reps: 12,
    load: 20,
    restSeconds: 60,
    notes: "با کنترل کامل حرکت انجام شود.",
  },

  "لانج جلو (Forward Lunge)": {
    muscleGroup: "پا و باسن",
    sets: 3,
    reps: 10,
    load: 10,
    restSeconds: 60,
    notes: "هر پا 10 تکرار.",
  },

  "پل باسن (Glute Bridge)": {
    muscleGroup: "باسن و همسترینگ",
    sets: 3,
    reps: 15,
    load: 10,
    restSeconds: 45,
    notes: "در بالاترین نقطه مکث کوتاه داشته باشید.",
  },

  "ددلیفت رومانیایی (Romanian Deadlift)": {
    muscleGroup: "پشت پا و باسن",
    sets: 3,
    reps: 10,
    load: 20,
    restSeconds: 75,
    notes: "کمر در وضعیت خنثی حفظ شود.",
  },

  "استپ‌آپ (Step Up)": {
    muscleGroup: "پا و باسن",
    sets: 3,
    reps: 10,
    load: 8,
    restSeconds: 60,
    notes: "هر پا 10 تکرار.",
  },

  "شنا سوئدی (Push-Up)": {
    muscleGroup: "سینه و پشت بازو",
    sets: 3,
    reps: 10,
    load: 0,
    restSeconds: 60,
    notes: "بدن در یک خط مستقیم حفظ شود.",
  },

  "پرس سینه دمبل": {
    muscleGroup: "سینه و پشت بازو",
    sets: 3,
    reps: 12,
    load: 10,
    restSeconds: 60,
    notes: "حرکت با کنترل کامل انجام شود.",
  },

  "قایقی با دمبل (Dumbbell Row)": {
    muscleGroup: "پشت و بازو",
    sets: 3,
    reps: 12,
    load: 10,
    restSeconds: 60,
    notes: "کمر ثابت و صاف باشد.",
  },

  "پرس سرشانه دمبل": {
    muscleGroup: "سرشانه و بازو",
    sets: 3,
    reps: 12,
    load: 8,
    restSeconds: 60,
    notes: "از تاب دادن بدن خودداری شود.",
  },

  "نشر جانب دمبل": {
    muscleGroup: "سرشانه",
    sets: 3,
    reps: 15,
    load: 5,
    restSeconds: 45,
    notes: "وزنه سبک و حرکت کنترل‌شده.",
  },

  "جلو بازو دمبل": {
    muscleGroup: "جلو بازو",
    sets: 3,
    reps: 12,
    load: 8,
    restSeconds: 45,
    notes: "آرنج‌ها ثابت بمانند.",
  },

  "پشت بازو دمبل": {
    muscleGroup: "پشت بازو",
    sets: 3,
    reps: 12,
    load: 8,
    restSeconds: 45,
    notes: "حرکت آهسته و کنترل‌شده.",
  },

  "پلانک (Plank)": {
    muscleGroup: "شکم و میان‌تنه",
    sets: 3,
    reps: 30,
    load: 0,
    restSeconds: 45,
    notes: "30 ثانیه نگه داشتن.",
  },

  "کرانچ شکم (Crunch)": {
    muscleGroup: "شکم",
    sets: 3,
    reps: 15,
    load: 0,
    restSeconds: 45,
    notes: "از فشار آوردن به گردن خودداری شود.",
  },

  "بالا آوردن پا (Leg Raise)": {
    muscleGroup: "شکم",
    sets: 3,
    reps: 12,
    load: 0,
    restSeconds: 45,
    notes: "کمر تا حد امکان ثابت بماند.",
  },

  "کوهنوردی (Mountain Climber)": {
    muscleGroup: "شکم و کل بدن",
    sets: 3,
    reps: 20,
    load: 0,
    restSeconds: 45,
    notes: "حرکت با ریتم کنترل‌شده انجام شود.",
  },

  "برپی (Burpee)": {
    muscleGroup: "کل بدن",
    sets: 3,
    reps: 10,
    load: 0,
    restSeconds: 60,
    notes: "با شدت مناسب سطح ورزشکار انجام شود.",
  },

  "پروانه (Jumping Jack)": {
    muscleGroup: "کل بدن و هوازی",
    sets: 3,
    reps: 30,
    load: 0,
    restSeconds: 30,
    notes: "حرکت ریتمیک و پیوسته انجام شود.",
  },
};

async function main() {
  console.log("شروع به‌روزرسانی تمرین‌های قبلی...\n");

  let updated = 0;
  let notFound = 0;

  for (const [name, data] of Object.entries(exerciseData)) {
    const result = await prisma.workoutExercise.updateMany({
      where: {
        name,
        sets: null,
      },
      data,
    });

    if (result.count > 0) {
      console.log(`✓ ${name} → ${result.count} مورد به‌روزرسانی شد`);
      updated += result.count;
    } else {
      console.log(`- ${name} → مورد خالی پیدا نشد`);
      notFound++;
    }
  }

  console.log("\n-----------------------------");
  console.log(`تعداد تمرین‌های به‌روزرسانی‌شده: ${updated}`);
  console.log(`تعداد تمرین‌های پیدا نشده/قبلاً پرشده: ${notFound}`);
  console.log("-----------------------------\n");

  console.log("انجام شد.");
}

main()
  .catch((error) => {
    console.error("خطا:", error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
