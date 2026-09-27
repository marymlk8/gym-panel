// ======================================================
// ثابت‌های مربوط به کلاس‌ها
//
// این مقادیر باید هم در بک‌اند (اعتبارسنجی/API) و هم در
// فرانت‌اند (نمایش) یکسان باشند. به‌جای هاردکد کردن این
// اعداد/برچسب‌ها در چند فایل جدا، همیشه از همین‌ها استفاده کنید
// تا در آینده با یک تغییر، همه‌جا هماهنگ بماند.
// ======================================================

import { toPersianDigits } from "@/lib/formatters";

export const CLASS_TYPES = ["PRIVATE", "SEMI_PRIVATE", "GROUP"];

export const CLASS_TYPE_LABELS = {
  PRIVATE: "خصوصی",
  SEMI_PRIVATE: "نیمه‌خصوصی",
  GROUP: "گروهی",
};

// ظرفیت هر Slot (نوبت) بر اساس نوع کلاس
export const PRIVATE_SLOT_CAPACITY = 1;
export const SEMI_PRIVATE_SLOT_CAPACITY = 5;

/**
 * ظرفیت مجاز یک Slot برای نوع کلاس داده‌شده.
 * برای GROUP مقدار null برمی‌گردد (بدون محدودیت تعداد شاگرد در Slot).
 */
export function getClassSlotCapacity(type) {
  if (type === "PRIVATE") return PRIVATE_SLOT_CAPACITY;
  if (type === "SEMI_PRIVATE") return SEMI_PRIVATE_SLOT_CAPACITY;
  return null;
}

/**
 * متن نمایشی ظرفیت برای جدول/کارت‌های UI.
 */
export function getClassCapacityText(type) {
  if (type === "PRIVATE") return `${toPersianDigits(PRIVATE_SLOT_CAPACITY)} نفر`;
  if (type === "SEMI_PRIVATE") {
    return `حداکثر ${toPersianDigits(SEMI_PRIVATE_SLOT_CAPACITY)} نفر`;
  }
  return "بدون محدودیت";
}

export function getClassTypeLabel(type) {
  return CLASS_TYPE_LABELS[type] || type || "-";
}
