-- CreateEnum
CREATE TYPE "FitnessGoal" AS ENUM ('WEIGHT_LOSS', 'MUSCLE_GAIN', 'FAT_LOSS', 'FITNESS', 'STRENGTH', 'ENDURANCE', 'FLEXIBILITY', 'REHABILITATION', 'HEALTH', 'OTHER');

-- DropForeignKey
ALTER TABLE "public"."Attendance" DROP CONSTRAINT "Attendance_classId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Attendance" DROP CONSTRAINT "Attendance_classScheduleId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Attendance" DROP CONSTRAINT "Attendance_memberScheduleId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Attendance" DROP CONSTRAINT "Attendance_tuitionPeriodId_fkey";

-- DropForeignKey
ALTER TABLE "public"."Tuition" DROP CONSTRAINT "Tuition_memberId_fkey";

-- DropForeignKey
ALTER TABLE "public"."TuitionPeriod" DROP CONSTRAINT "TuitionPeriod_memberId_fkey";

-- AlterTable
ALTER TABLE "Member" ADD COLUMN     "bmi" DOUBLE PRECISION,
ADD COLUMN     "bodyFat" DOUBLE PRECISION,
ADD COLUMN     "correctiveExerciseNotes" TEXT,
ADD COLUMN     "fitnessGoal" "FitnessGoal",
ADD COLUMN     "fitnessGoalOther" TEXT,
ADD COLUMN     "height" DOUBLE PRECISION,
ADD COLUMN     "initialWeight" DOUBLE PRECISION,
ADD COLUMN     "insuranceCode" TEXT,
ADD COLUMN     "insuranceExpiryDate" TIMESTAMP(3),
ADD COLUMN     "medicalConditions" TEXT,
ADD COLUMN     "medications" TEXT,
ADD COLUMN     "physicalLimitations" TEXT;

-- AlterTable
ALTER TABLE "MemberEvaluation" ADD COLUMN     "abdomen" DOUBLE PRECISION,
ADD COLUMN     "arm" DOUBLE PRECISION,
ADD COLUMN     "chest" DOUBLE PRECISION,
ADD COLUMN     "coachNote" TEXT,
ADD COLUMN     "hip" DOUBLE PRECISION,
ADD COLUMN     "neck" DOUBLE PRECISION,
ADD COLUMN     "thigh" DOUBLE PRECISION,
ADD COLUMN     "waist" DOUBLE PRECISION,
ADD COLUMN     "weight" DOUBLE PRECISION,
ADD COLUMN     "wrist" DOUBLE PRECISION;

-- AlterTable
ALTER TABLE "TuitionPeriod" ALTER COLUMN "startDate" SET DEFAULT CURRENT_TIMESTAMP;

-- CreateTable
CREATE TABLE "WorkoutPlanTemplate" (
    "id" SERIAL NOT NULL,
    "coachId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "goal" TEXT,
    "daysPerWeek" INTEGER NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "classId" INTEGER,

    CONSTRAINT "WorkoutPlanTemplate_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutPlanDay" (
    "id" SERIAL NOT NULL,
    "templateId" INTEGER NOT NULL,
    "dayNumber" INTEGER NOT NULL,

    CONSTRAINT "WorkoutPlanDay_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "WorkoutExercise" (
    "id" SERIAL NOT NULL,
    "dayId" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "order" INTEGER NOT NULL,

    CONSTRAINT "WorkoutExercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "MemberWorkoutPlan" (
    "id" SERIAL NOT NULL,
    "templateId" INTEGER NOT NULL,
    "memberId" INTEGER NOT NULL,
    "coachId" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "goal" TEXT,
    "startDate" TIMESTAMP(3),
    "endDate" TIMESTAMP(3),
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    "classId" INTEGER,

    CONSTRAINT "MemberWorkoutPlan_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "WorkoutPlanTemplate_coachId_idx" ON "WorkoutPlanTemplate"("coachId");

-- CreateIndex
CREATE INDEX "WorkoutPlanTemplate_isActive_idx" ON "WorkoutPlanTemplate"("isActive");

-- CreateIndex
CREATE INDEX "WorkoutPlanDay_templateId_idx" ON "WorkoutPlanDay"("templateId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutPlanDay_templateId_dayNumber_key" ON "WorkoutPlanDay"("templateId", "dayNumber");

-- CreateIndex
CREATE INDEX "WorkoutExercise_dayId_idx" ON "WorkoutExercise"("dayId");

-- CreateIndex
CREATE UNIQUE INDEX "WorkoutExercise_dayId_order_key" ON "WorkoutExercise"("dayId", "order");

-- CreateIndex
CREATE INDEX "MemberWorkoutPlan_templateId_idx" ON "MemberWorkoutPlan"("templateId");

-- CreateIndex
CREATE INDEX "MemberWorkoutPlan_memberId_idx" ON "MemberWorkoutPlan"("memberId");

-- CreateIndex
CREATE INDEX "MemberWorkoutPlan_coachId_idx" ON "MemberWorkoutPlan"("coachId");

-- CreateIndex
CREATE INDEX "MemberWorkoutPlan_isActive_idx" ON "MemberWorkoutPlan"("isActive");

-- CreateIndex
CREATE INDEX "Attendance_classScheduleId_idx" ON "Attendance"("classScheduleId");

-- CreateIndex
CREATE INDEX "Attendance_memberScheduleId_idx" ON "Attendance"("memberScheduleId");

-- CreateIndex
CREATE INDEX "ClassSchedule_dayOfWeek_idx" ON "ClassSchedule"("dayOfWeek");

-- CreateIndex
CREATE INDEX "MemberSchedule_dayOfWeek_idx" ON "MemberSchedule"("dayOfWeek");

-- CreateIndex
CREATE INDEX "Tuition_paidAt_idx" ON "Tuition"("paidAt");

-- CreateIndex
CREATE INDEX "Tuition_deletedAt_idx" ON "Tuition"("deletedAt");

-- CreateIndex
CREATE INDEX "TuitionPeriod_startDate_idx" ON "TuitionPeriod"("startDate");

-- CreateIndex
CREATE INDEX "TuitionPeriod_endDate_idx" ON "TuitionPeriod"("endDate");

-- CreateIndex
CREATE INDEX "TuitionPeriod_isActive_idx" ON "TuitionPeriod"("isActive");

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_classScheduleId_fkey" FOREIGN KEY ("classScheduleId") REFERENCES "ClassSchedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_memberScheduleId_fkey" FOREIGN KEY ("memberScheduleId") REFERENCES "MemberSchedule"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Attendance" ADD CONSTRAINT "Attendance_tuitionPeriodId_fkey" FOREIGN KEY ("tuitionPeriodId") REFERENCES "TuitionPeriod"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Tuition" ADD CONSTRAINT "Tuition_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "TuitionPeriod" ADD CONSTRAINT "TuitionPeriod_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutPlanTemplate" ADD CONSTRAINT "WorkoutPlanTemplate_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "Coach"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutPlanTemplate" ADD CONSTRAINT "WorkoutPlanTemplate_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutPlanDay" ADD CONSTRAINT "WorkoutPlanDay_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "WorkoutPlanTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "WorkoutExercise" ADD CONSTRAINT "WorkoutExercise_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "WorkoutPlanDay"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberWorkoutPlan" ADD CONSTRAINT "MemberWorkoutPlan_templateId_fkey" FOREIGN KEY ("templateId") REFERENCES "WorkoutPlanTemplate"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberWorkoutPlan" ADD CONSTRAINT "MemberWorkoutPlan_memberId_fkey" FOREIGN KEY ("memberId") REFERENCES "Member"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberWorkoutPlan" ADD CONSTRAINT "MemberWorkoutPlan_coachId_fkey" FOREIGN KEY ("coachId") REFERENCES "Coach"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "MemberWorkoutPlan" ADD CONSTRAINT "MemberWorkoutPlan_classId_fkey" FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE SET NULL ON UPDATE CASCADE;
