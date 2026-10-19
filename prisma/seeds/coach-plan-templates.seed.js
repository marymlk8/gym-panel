// Seed قالب‌های آزمایشی تمرین و تغذیه برای همه مربیان موجود
// اجرا از ریشه پروژه: node prisma/seeds/coach-plan-templates.seed.js
const { PrismaClient } = require("@prisma/client");
const prisma = new PrismaClient();
const TAG = "[SEED:COACH-PLAN-TEMPLATES]";

const workouts = [
  { title: "مبتدی | فول‌بادی سه‌روزه", goal: "FITNESS", days: [
    [["اسکوات جام", "LEGS", 3, 12], ["پرس سینه دمبل", "CHEST", 3, 12], ["لت سیم‌کش از جلو", "BACK", 3, 12], ["پل باسن", "GLUTES", 3, 15], ["پلانک", "ABS", 3, 30]],
    [["ددلیفت رومانیایی", "BACK", 3, 10], ["پرس سرشانه دمبل نشسته", "SHOULDERS", 3, 12], ["قایقی سیم‌کش", "BACK", 3, 12], ["لانجز دمبل", "LEGS", 3, 10], ["کرانچ روی زمین", "ABS", 3, 15]],
    [["پرس پا دستگاه", "LEGS", 3, 12], ["شنا سوئدی", "CHEST", 3, 10], ["زیربغل دمبل تک خم", "BACK", 3, 12], ["نشر جانب دمبل", "SHOULDERS", 3, 15], ["دوچرخه ثابت", "CARDIO", 1, 15]],
  ]},
  { title: "متوسط | بالاتنه و پایین‌تنه چهارروزه", goal: "STRENGTH", days: [
    [["پرس سینه هالتر", "CHEST", 4, 8], ["زیربغل هالتر خم", "BACK", 4, 8], ["پرس سرشانه هالتر", "SHOULDERS", 3, 10], ["جلوبازو هالتر", "BICEPS", 3, 10], ["پشت‌بازو سیم‌کش با طناب", "TRICEPS", 3, 12]],
    [["اسکوات با هالتر", "LEGS", 4, 8], ["ددلیفت رومانیایی", "BACK", 3, 10], ["هیپ تراست با هالتر", "GLUTES", 4, 10], ["پشت پا ماشین خوابیده", "LEGS", 3, 12], ["ساق پا ایستاده دستگاه", "CALVES", 3, 15]],
    [["پرس بالا سینه دمبل", "CHEST", 4, 10], ["لت سیم‌کش از جلو", "BACK", 4, 10], ["فلای سینه سیم‌کش", "CHEST", 3, 12], ["نشر خم دمبل", "SHOULDERS", 3, 12], ["کرانچ سیم‌کش", "ABS", 3, 15]],
    [["پرس پا دستگاه", "LEGS", 4, 10], ["اسپلیت اسکوات بلغاری", "LEGS", 3, 10], ["کیک بک سیم‌کش برای باسن", "GLUTES", 3, 12], ["پشت پا ماشین نشسته", "LEGS", 3, 12], ["تردمیل", "CARDIO", 1, 20]],
  ]},
];

// ارزش تغذیه‌ای در هر ۱۰۰ گرم؛ مقادیر نمونه و صرفاً نمایشی هستند.
const foodRows = [
 ["جو دوسر","GRAINS",389,17,66,7,10,"GRAM",1], ["شیر کم‌چرب","DAIRY",42,3.4,5,1,0,"ML",1],
 ["موز","FRUIT",89,1.1,23,0.3,2.6,"GRAM",1], ["تخم‌مرغ کامل","EGGS",143,13,1.1,10,0,"GRAM",1],
 ["نان سبوس‌دار","GRAINS",247,13,41,4.2,7,"GRAM",1], ["ماست یونانی کم‌چرب","DAIRY",73,10,4,2,0,"GRAM",1],
 ["بادام","NUTS_SEEDS",579,21,22,50,12.5,"GRAM",1], ["سیب","FRUIT",52,0.3,14,0.2,2.4,"GRAM",1],
 ["سینه مرغ پخته","MEAT",165,31,0,3.6,0,"GRAM",1], ["برنج پخته","GRAINS",130,2.7,28,0.3,0.4,"GRAM",1],
 ["سالاد سبزیجات","VEGETABLE",25,1.5,5,0.3,2,"GRAM",1], ["روغن زیتون","FAT_OIL",884,0,0,100,0,"ML",1],
 ["سیب‌زمینی پخته","VEGETABLE",87,1.9,20,0.1,1.8,"GRAM",1], ["ماهی سالمون","SEAFOOD",208,20,0,13,0,"GRAM",1],
 ["نان سنگک","GRAINS",260,9,52,1.5,5,"GRAM",1], ["پنیر کم‌چرب","DAIRY",174,24,2,7,0,"GRAM",1],
 ["خرما","DRIED_FRUIT",282,2.5,75,0.4,8,"GRAM",1], ["عدس پخته","LEGUMES",116,9,20,0.4,8,"GRAM",1],
 ["خیار","VEGETABLE",15,0.7,3.6,0.1,0.5,"GRAM",1], ["گوجه‌فرنگی","VEGETABLE",18,0.9,3.9,0.2,1.2,"GRAM",1],
];
// اصلاح مقدار پروتئین پنیر به عددی، مستقل از نمایش RTL
foodRows[15][3] = 24;
const menus = {
 BREAKFAST: [["جو دوسر",60],["شیر کم‌چرب",200],["موز",100]],
 SNACK_1: [["ماست یونانی کم‌چرب",150],["بادام",15]],
 LUNCH: [["سینه مرغ پخته",150],["برنج پخته",180],["سالاد سبزیجات",150],["روغن زیتون",5]],
 SNACK_2: [["سیب",150],["پنیر کم‌چرب",40]],
 DINNER: [["تخم‌مرغ کامل",100],["نان سبوس‌دار",60],["خیار",100],["گوجه‌فرنگی",100]],
};
const swaps = {
 BREAKFAST: [["تخم‌مرغ کامل",100],["نان سنگک",60],["گوجه‌فرنگی",100]],
 SNACK_1: [["سیب",150],["بادام",15]],
 LUNCH: [["ماهی سالمون",140],["سیب‌زمینی پخته",200],["سالاد سبزیجات",150],["روغن زیتون",5]],
 SNACK_2: [["خرما",25],["ماست یونانی کم‌چرب",120]],
 DINNER: [["عدس پخته",180],["نان سنگک",45],["خیار",100]],
};

async function main() {
  const coaches = await prisma.coach.findMany({ orderBy: { id: "asc" } });
  if (!coaches.length) throw new Error("هیچ مربی‌ای پیدا نشد؛ ابتدا seed مربی‌ها را اجرا کنید.");
  for (const row of foodRows) {
    const [name, category, calories, protein, carbs, fat, fiber, baseUnit, servingBaseAmount] = row;
    await prisma.nutritionFood.upsert({
      where: { name },
      update: { category, calories, protein, carbs, fat, fiber, baseUnit, servingUnit: "GRAM", servingBaseAmount, isActive: true, isApproved: true },
      create: { name, category, calories, protein, carbs, fat, fiber, baseUnit, servingUnit: "GRAM", servingBaseAmount, isActive: true, isApproved: true },
    });
  }
  const foods = await prisma.nutritionFood.findMany({ where: { name: { in: foodRows.map(x => x[0]) } }, select: { id: true, name: true } });
  const foodId = Object.fromEntries(foods.map(f => [f.name, f.id]));
  let workoutCount = 0, nutritionCount = 0;
  for (const coach of coaches) {
    // حذف محدود به رکوردهای برچسب‌دار همین seed؛ اجرای مجدد داده‌های تکراری نمی‌سازد.
    const oldW = await prisma.workoutPlanTemplate.findMany({ where: { coachId: coach.id, description: { startsWith: TAG } }, select: { id: true } });
    if (oldW.length) {
      const linked = await prisma.memberWorkoutPlan.count({ where: { templateId: { in: oldW.map(x => x.id) } } });
      if (linked) throw new Error(`قالب تمرینی نمونه مربی ${coach.id} به شاگرد تخصیص یافته؛ حذف/بازسازی امن نیست.`);
      await prisma.workoutPlanTemplate.deleteMany({ where: { id: { in: oldW.map(x => x.id) } } });
    }
    const oldN = await prisma.nutritionPlanTemplate.findMany({ where: { coachId: coach.id, description: { startsWith: TAG } }, select: { id: true } });
    if (oldN.length) {
      const linked = await prisma.memberNutritionPlan.count({ where: { templateId: { in: oldN.map(x => x.id) } } });
      if (linked) throw new Error(`قالب غذایی نمونه مربی ${coach.id} به شاگرد تخصیص یافته؛ حذف/بازسازی امن نیست.`);
      await prisma.nutritionPlanTemplate.deleteMany({ where: { id: { in: oldN.map(x => x.id) } } });
    }

    for (const [p, template] of workouts.entries()) {
      await prisma.workoutPlanTemplate.create({ data: {
        coachId: coach.id, title: template.title, description: `${TAG} برنامه نمونه برای بررسی پنل`, goal: template.goal,
        daysPerWeek: template.days.length, isActive: true, visibility: "PRIVATE",
        days: { create: template.days.map((items, d) => ({ dayNumber: d + 1, exercises: { create: items.map((e, i) => ({
          name: e[0], muscleGroup: e[1], sets: e[2], reps: e[3], restSeconds: e[1] === "CARDIO" ? 0 : 75,
          order: i + 1, notes: "وزنه متناسب با توان ورزشکار؛ اجرای کنترل‌شده", rpe: p === 0 ? 6 : 7,
        })) } })) },
      } });
      workoutCount++;
    }
    for (const [p, title] of ["کاهش چربی | الگوی هفت‌روزه", "حفظ وزن | الگوی هفت‌روزه"].entries()) {
      const duration = "WEEKLY";
      await prisma.nutritionPlanTemplate.create({ data: {
        coachId: coach.id, title, description: `${TAG} الگوی نمایشی؛ مقادیر غذایی تقریبی و نیازمند تطبیق فردی`,
        duration, isActive: true, visibility: "PRIVATE", targetCalories: p ? 2200 : 1900,
        targetProtein: p ? 140 : 130, targetCarbs: p ? 250 : 210, targetFat: 65, targetFiber: 28,
        days: { create: Array.from({ length: 7 }, (_, d) => ({ dayNumber: d + 1,
          meals: { create: Object.entries(menus).map(([type, items], mi) => {
            const chosen = (d + p) % 2 === 0 ? items : swaps[type];
            return { type, order: mi + 1, note: "آب کافی بنوشید؛ مواد و مقدار با شرایط فردی قابل جایگزینی است.",
              items: { create: chosen.map(([name, quantity], ii) => ({ foodId: foodId[name], name, quantity, unit: "GRAM", order: ii + 1 })) } };
          }) },
        })) },
      } });
      nutritionCount++;
    }
  }
  console.log(`Done: ${coaches.length} coaches, ${workoutCount} workout templates, ${nutritionCount} nutrition templates, ${foodRows.length} foods.`);
}
main().catch(err => { console.error(err); process.exitCode = 1; }).finally(async () => prisma.$disconnect());
