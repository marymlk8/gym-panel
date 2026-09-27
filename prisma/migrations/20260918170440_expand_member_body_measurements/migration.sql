/*
  Warnings:

  - You are about to drop the column `arm` on the `MemberBodyMeasurement` table. All the data in the column will be lost.
  - You are about to drop the column `thigh` on the `MemberBodyMeasurement` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "MemberBodyMeasurement" DROP COLUMN "arm",
DROP COLUMN "thigh",
ADD COLUMN     "abdomen" DOUBLE PRECISION,
ADD COLUMN     "ankleLeft" DOUBLE PRECISION,
ADD COLUMN     "ankleRight" DOUBLE PRECISION,
ADD COLUMN     "armLeft" DOUBLE PRECISION,
ADD COLUMN     "armRight" DOUBLE PRECISION,
ADD COLUMN     "bmi" DOUBLE PRECISION,
ADD COLUMN     "bodyFat" DOUBLE PRECISION,
ADD COLUMN     "bodyWater" DOUBLE PRECISION,
ADD COLUMN     "calfLeft" DOUBLE PRECISION,
ADD COLUMN     "calfRight" DOUBLE PRECISION,
ADD COLUMN     "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "fatMass" DOUBLE PRECISION,
ADD COLUMN     "forearmLeft" DOUBLE PRECISION,
ADD COLUMN     "forearmRight" DOUBLE PRECISION,
ADD COLUMN     "muscleMass" DOUBLE PRECISION,
ADD COLUMN     "shoulder" DOUBLE PRECISION,
ADD COLUMN     "thighLeft" DOUBLE PRECISION,
ADD COLUMN     "thighRight" DOUBLE PRECISION,
ADD COLUMN     "wristLeft" DOUBLE PRECISION,
ADD COLUMN     "wristRight" DOUBLE PRECISION;
