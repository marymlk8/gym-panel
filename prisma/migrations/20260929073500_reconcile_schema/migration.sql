-- Reconcile existing database schema with Prisma migration history.
-- This migration is intentionally idempotent because the current database
-- already contains part of the intended schema.

-- ------------------------------------------------------------
-- 1. DiscountType enum
-- ------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'DiscountType'
  ) THEN
    CREATE TYPE "DiscountType" AS ENUM ('PERCENT', 'FIXED');
  END IF;
END
$$;

-- ------------------------------------------------------------
-- 2. DiscountBearer enum
-- ------------------------------------------------------------

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_type
    WHERE typname = 'DiscountBearer'
  ) THEN
    CREATE TYPE "DiscountBearer" AS ENUM ('CLUB', 'COACH', 'SHARED');
  END IF;
END
$$;

-- ------------------------------------------------------------
-- 3. DiscountCode table
-- ------------------------------------------------------------

CREATE TABLE IF NOT EXISTS "DiscountCode" (
    "id" SERIAL NOT NULL,
    "code" TEXT NOT NULL,
    "type" "DiscountType" NOT NULL,
    "value" DECIMAL(65,30) NOT NULL,
    "bearer" "DiscountBearer" NOT NULL DEFAULT 'CLUB',
    "coachSharePercent" INTEGER NOT NULL DEFAULT 0,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "expiresAt" TIMESTAMP(3),
    "maxUses" INTEGER,
    "usedCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "DiscountCode_pkey" PRIMARY KEY ("id")
);

-- If DiscountCode already existed, add only the missing columns.

ALTER TABLE "DiscountCode"
ADD COLUMN IF NOT EXISTS "bearer" "DiscountBearer" NOT NULL DEFAULT 'CLUB';

ALTER TABLE "DiscountCode"
ADD COLUMN IF NOT EXISTS "coachSharePercent" INTEGER NOT NULL DEFAULT 0;

CREATE UNIQUE INDEX IF NOT EXISTS "DiscountCode_code_key"
ON "DiscountCode"("code");

-- ------------------------------------------------------------
-- 4. Tuition discount fields
-- ------------------------------------------------------------

ALTER TABLE "Tuition"
ADD COLUMN IF NOT EXISTS "discountAmount" DECIMAL(65,30) NOT NULL DEFAULT 0;

ALTER TABLE "Tuition"
ADD COLUMN IF NOT EXISTS "discountCoachAmount" DECIMAL(65,30) NOT NULL DEFAULT 0;

ALTER TABLE "Tuition"
ADD COLUMN IF NOT EXISTS "discountCodeId" INTEGER;

CREATE INDEX IF NOT EXISTS "Tuition_discountCodeId_idx"
ON "Tuition"("discountCodeId");

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'Tuition_discountCodeId_fkey'
  ) THEN
    ALTER TABLE "Tuition"
    ADD CONSTRAINT "Tuition_discountCodeId_fkey"
    FOREIGN KEY ("discountCodeId")
    REFERENCES "DiscountCode"("id")
    ON DELETE SET NULL
    ON UPDATE CASCADE;
  END IF;
END
$$;

-- ------------------------------------------------------------
-- 5. NutritionPlanTemplate target fields
-- ------------------------------------------------------------

ALTER TABLE "NutritionPlanTemplate"
ADD COLUMN IF NOT EXISTS "targetCalories" DOUBLE PRECISION;

ALTER TABLE "NutritionPlanTemplate"
ADD COLUMN IF NOT EXISTS "targetCarbs" DOUBLE PRECISION;

ALTER TABLE "NutritionPlanTemplate"
ADD COLUMN IF NOT EXISTS "targetFat" DOUBLE PRECISION;

ALTER TABLE "NutritionPlanTemplate"
ADD COLUMN IF NOT EXISTS "targetFiber" DOUBLE PRECISION;

ALTER TABLE "NutritionPlanTemplate"
ADD COLUMN IF NOT EXISTS "targetProtein" DOUBLE PRECISION;

-- ------------------------------------------------------------
-- 6. NutritionMealItem.quantity
--
-- Migration history currently says TEXT, while the actual database
-- already has DOUBLE PRECISION.
--
-- Convert TEXT -> DOUBLE only if the current type is TEXT.
-- Existing numeric values are preserved.
-- ------------------------------------------------------------

DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'NutritionMealItem'
      AND column_name = 'quantity'
      AND data_type = 'text'
  ) THEN
    ALTER TABLE "NutritionMealItem"
    ALTER COLUMN "quantity" TYPE DOUBLE PRECISION
    USING "quantity"::DOUBLE PRECISION;
  END IF;
END
$$;
