-- جنسیت شاگرد (برای محاسبه‌ی دقیق کالری مورد نیاز)
CREATE TYPE "Gender" AS ENUM ('MALE', 'FEMALE');
ALTER TABLE "Member" ADD COLUMN "gender" "Gender";
