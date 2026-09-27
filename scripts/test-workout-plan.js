
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const exercises = [
  {
    name: "اسکوات (Squat)",
    muscleGroup: "پا و باسن",
    sets: 3,
    reps: 12,
    load: 20,
    restSeconds: 60,
    notes: "اجرای کنترل‌شده و حفظ فرم صحیح",
  },
  {
    name: "لانج جلو (Forward Lunge)",
    muscleGroup: "پا و باسن",
    sets: 3,
    reps: 10,
    load: 10,
    restSeconds: 60,
    notes: "برای هر پا ۱۰ تکرار",
  },
  {
    name: "پل باسن (Glute Bridge)",
    muscleGroup: "باسن و همسترینگ",
    sets: 3,
    reps: 15,
    load: 10,
    restSeconds: 45,
    notes: "در بالاترین نقطه مکث کوتاه",
  },
  {
    name: "ددلیفت رومانیایی (Romanian Deadlift)",
    muscleGroup: "پشت پا و باسن",
    sets: 3,
    reps: 10,
    load: 20,
    restSeconds: 75,
    notes: "کمر صاف و حرکت کنترل‌شده",
  },
  {
    name: "استپ‌آپ (Step Up)",
    muscleGroup: "پا و باسن",
    sets: 3,
    reps: 10,
    load: 8,
    restSeconds: 60,
    notes: "برای هر پا ۱۰ تکرار",
  },
  {
    name: "شنا سوئدی (Push-Up)",
    muscleGroup: "سینه و پشت بازو",
    sets: 3,
    reps: 10,
    load: 0,
    restSeconds: 60,
    notes: "بدن در یک خط صاف قرار بگیرد",
  },
  {
    name: "پرس سینه دمبل",
    muscleGroup: "سینه و پشت بازو",
    sets: 3,
    reps: 12,
    load: 10,
    restSeconds: 60,
    notes: "حرکت کامل و کنترل‌شده",
  },
  {
    name: "قایقی با دمبل (Dumbbell Row)",
    muscleGroup: "پشت و بازو",
    sets: 3,
    reps: 12,
    load: 10,
    restSeconds: 60,
    notes: "تمرکز روی عضلات پشت",
  },
  {
    name: "پرس سرشانه دمبل",
    muscleGroup: "سرشانه و بازو",
    sets: 3,
    reps: 12,
    load: 8,
    restSeconds: 60,
    notes: "بدون قفل کردن آرنج",
  },
  {
    name: "نشر جانب دمبل",
    muscleGroup: "سرشانه",
    sets: 3,
    reps: 15,
    load: 5,
    restSeconds: 45,
    notes: "وزنه سبک و حرکت کنترل‌شده",
  },
  {
    name: "جلو بازو دمبل",
    muscleGroup: "جلو بازو",
    sets: 3,
    reps: 12,
    load: 8,
    restSeconds: 45,
    notes: "بدون تاب دادن بدن",
  },
  {
    name: "پشت بازو دمبل",
    muscleGroup: "پشت بازو",
    sets: 3,
    reps: 12,
    load: 8,
    restSeconds: 45,
    notes: "آرنج‌ها ثابت بمانند",
  },
  {
    name: "پلانک (Plank)",
    muscleGroup: "شکم و میان‌تنه",
    sets: 3,
    reps: 30,
    load: 0,
    restSeconds: 45,
    notes: "۳۰ ثانیه نگه‌داشتن",
  },
  {
    name: "کرانچ شکم (Crunch)",
    muscleGroup: "شکم",
    sets: 3,
    reps: 15,
    load: 0,
    restSeconds: 45,
    notes: "تمرکز روی عضلات شکم",
  },
  {
    name: "بالا آوردن پا (Leg Raise)",
    muscleGroup: "شکم",
    sets: 3,
    reps: 12,
    load: 0,
    restSeconds: 45,
    notes: "حرکت آهسته و کنترل‌شده",
  },
  {
    name: "کوهنوردی (Mountain Climber)",
    muscleGroup: "شکم و کل بدن",
    sets: 3,
    reps: 20,
    load: 0,
    restSeconds: 45,
    notes: "ریتم یکنواخت حفظ شود",
  },
  {
    name: "برپی (Burpee)",
    muscleGroup: "کل بدن",
    sets: 3,
    reps: 10,
    load: 0,
    restSeconds: 60,
    notes: "اجرای سریع ولی با فرم صحیح",
  },
  {
    name: "پروانه (Jumping Jack)",
    muscleGroup: "کل بدن و هوازی",
    sets: 3,
    reps: 30,
    load: 0,
    restSeconds: 30,
    notes: "۳۰ تکرار با ریتم ثابت",
  },
];

async function main() {
  console.log("در حال پیدا کردن مربی...");

  const coach = await prisma.coach.findFirst({
    orderBy: {
      id: "asc",
    },
    select: {
      id: true,
      firstname: true,
      lastname: true,
    },
  });

  if (!coach) {
    throw new Error(
      "هیچ مربی‌ای در دیتابیس پیدا نشد. ابتدا حداقل یک Coach ایجاد کنید."
    );
  }

  console.log(
    `مربی انتخاب‌شده: ${coach.firstname} ${coach.lastname} (ID: ${coach.id})`
  );

  const plan = await prisma.$transaction(async (tx) => {
    const createdPlan =
      await tx.workoutPlanTemplate.create({
        data: {
          coachId: coach.id,
          title: "برنامه تست نمایش تمرینات",
          description:
            "این برنامه فقط برای تست نمایش اطلاعات تمرین در جدول ساخته شده است.",
          goal: "تست سیستم",
          daysPerWeek: 7,
          isActive: true,
        },
      });

    for (let i = 0; i < exercises.length; i++) {
      const exercise = exercises[i];

      const dayNumber = i + 1;

      const day = await tx.workoutPlanDay.create({
        data: {
          templateId: createdPlan.id,
          dayNumber,
        },
      });

      await tx.workoutExercise.create({
        data: {
          dayId: day.id,
          name: exercise.name,
          muscleGroup: exercise.muscleGroup,
          sets: exercise.sets,
          reps: exercise.reps,
          load: exercise.load,
          restSeconds: exercise.restSeconds,
          notes: exercise.notes,
          order: 1,
        },
      });
    }

    return tx.workoutPlanTemplate.findUnique({
      where: {
        id: createdPlan.id,
      },
      include: {
        days: {
          orderBy: {
            dayNumber: "asc",
          },
          include: {
            exercises: {
              orderBy: {
                order: "asc",
              },
            },
          },
        },
      },
    });
  });

  console.log("");
  console.log("✅ برنامه تستی با موفقیت ساخته شد.");
  console.log(`ID برنامه: ${plan.id}`);
  console.log(`تعداد روزها: ${plan.days.length}`);
  console.log(
    `تعداد تمرین‌ها: ${plan.days.reduce(
      (total, day) => total + day.exercises.length,
      0
    )}`
  );
  console.log("");
  console.log(
    `صفحه جزئیات برنامه را با ID ${plan.id} باز کن.`
  );
}

main()
  .catch((error) => {
    console.error("");
    console.error("❌ خطا:");
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
