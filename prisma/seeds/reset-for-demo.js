const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

async function main() {
  await prisma.$transaction(async (tx) => {
    // حذف اطلاعات وابسته به شهریه و گزارش‌ها
    await tx.memberEvaluation.deleteMany();
    await tx.attendance.deleteMany();
    await tx.memberBodyMeasurement.deleteMany();
    await tx.memberNutritionMealItem.deleteMany();
    await tx.memberNutritionMeal.deleteMany();
    await tx.memberNutritionDay.deleteMany();
    await tx.memberNutritionPlan.deleteMany();
    await tx.memberWorkoutExercise.deleteMany();
    await tx.memberWorkoutDay.deleteMany();
    await tx.memberWorkoutPlan.deleteMany();
    await tx.tuitionPeriodExtension.deleteMany();
    await tx.tuitionAuditLog.deleteMany();
    await tx.tuitionItem.deleteMany();
    await tx.tuitionPeriod.deleteMany();
    await tx.tuition.deleteMany();
    await tx.memberSchedule.deleteMany();
    await tx.enrollment.deleteMany();
    await tx.classSchedule.deleteMany();
    await tx.class.deleteMany();
    await tx.coachPayout.deleteMany();
    await tx.expense.deleteMany();
    await tx.discountCode.deleteMany();
    await tx.workoutPlanDay.deleteMany();
    await tx.workoutPlanTemplate.deleteMany();
    await tx.nutritionPlanDay.deleteMany();
    await tx.nutritionMealItem.deleteMany();
    await tx.nutritionMeal.deleteMany();
    await tx.nutritionPlanTemplate.deleteMany();
    await tx.coach.deleteMany();
    await tx.member.deleteMany();
    await tx.user.deleteMany({ where: { role: { not: "ADMIN" } } });
  });

  console.log("پاک‌سازی اطلاعات عملیاتی انجام شد؛ حساب ADMIN حفظ شد.");
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
