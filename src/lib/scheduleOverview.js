// ======================================================
// خلاصه‌ی وضعیت برنامه‌ی باشگاه (توابع خالص، بدون وابستگی به DB/React)
//
// ورودی: آرایه‌ای از «نوبت» (slot). هر نوبت یعنی یک ترکیب یکتای
//   کلاس + روز + ساعت شروع + ساعت پایان
// و memberIds = شاگردان فعالِ همان نوبت.
//
// تعریف‌ها (عمداً دقیق، تا اعداد قابل اتکا باشند):
//  • کلاس    = تعداد کلاسِ یکتا که حداقل یک نوبت در آن روز/بازه دارد.
//  • نوبت    = تعداد برنامه‌ی ثبت‌شده (کلاس + روز + بازه)؛ چند شاگرد در یک
//              نوبتِ نیمه‌خصوصی یک نوبت حساب می‌شود.
//  • عضو فعال = شاگردِ یکتا (هر نفر فقط یک بار) با ثبت‌نام فعال در کلاس فعال.
//              کلاس گروهی: همه‌ی ثبت‌نام‌های فعال کلاس؛
//              خصوصی/نیمه‌خصوصی: شاگردانی که خودشان در آن نوبت قرار دارند.
//  • مربی    = مربیِ یکتای کلاس‌هایی که در آن روز/بازه نوبت دارند.
// ======================================================

export const DAY_LABELS = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنج‌شنبه", "جمعه"];
export const CLASS_TYPE_ORDER = ["PRIVATE", "SEMI_PRIVATE", "GROUP"];

const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function timeToMinutes(value) {
  const m = TIME_RE.exec(String(value || ""));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
}

export function isValidRange(start, end) {
  const a = timeToMinutes(start);
  const b = timeToMinutes(end);
  return a !== null && b !== null && a < b;
}

/** آمار یک مجموعه نوبت */
export function summarizeSlots(slots) {
  const classTypes = new Map(); // classId -> type
  const members = new Set();
  const coaches = new Set();

  for (const slot of slots) {
    classTypes.set(slot.classId, slot.classType);
    if (slot.coachId != null) coaches.add(slot.coachId);
    for (const id of slot.memberIds || []) members.add(id);
  }

  const byType = { PRIVATE: 0, SEMI_PRIVATE: 0, GROUP: 0 };
  for (const type of classTypes.values()) {
    if (type in byType) byType[type] += 1;
  }

  return {
    classes: classTypes.size,
    slots: slots.length,
    members: members.size,
    coaches: coaches.size,
    byType,
  };
}

/** آمار هر هفت روز (شنبه=۰ … جمعه=۶) */
export function summarizeByDay(slots) {
  return DAY_LABELS.map((label, dayOfWeek) => ({
    dayOfWeek,
    label,
    ...summarizeSlots(slots.filter((s) => Number(s.dayOfWeek) === dayOfWeek)),
  }));
}

/** نوبت‌های هم‌پوشان با یک بازه در یک روز، مرتب بر اساس ساعت */
export function slotsOverlapping(slots, dayOfWeek, start, end) {
  const a = timeToMinutes(start);
  const b = timeToMinutes(end);
  if (a === null || b === null || a >= b) return [];

  return slots
    .filter((s) => {
      if (Number(s.dayOfWeek) !== Number(dayOfWeek)) return false;
      const sa = timeToMinutes(s.startTime);
      const sb = timeToMinutes(s.endTime);
      return sa !== null && sb !== null && sa < b && sb > a;
    })
    .sort(
      (x, y) =>
        timeToMinutes(x.startTime) - timeToMinutes(y.startTime) ||
        timeToMinutes(x.endTime) - timeToMinutes(y.endTime)
    );
}

/** بازه‌ی ساعتی قابل نمایش: حداقل ۶ تا ۲۲، و در صورت نیاز گسترده‌تر */
export function hourWindow(slots, minFrom = 6, minTo = 22) {
  let from = minFrom;
  let to = minTo;
  for (const s of slots) {
    const a = timeToMinutes(s.startTime);
    const b = timeToMinutes(s.endTime);
    if (a !== null) from = Math.min(from, Math.floor(a / 60));
    if (b !== null) to = Math.max(to, Math.ceil(b / 60));
  }
  return { from, to: Math.min(to, 24) };
}

/**
 * شلوغی هر ساعت از یک روز: برای ساعت h بازه‌ی [h:00, h+1:00)
 * خروجی: [{ hour, slots, members }]
 */
export function hourlyLoad(slots, dayOfWeek, fromHour, toHour) {
  const daySlots = slots.filter((s) => Number(s.dayOfWeek) === Number(dayOfWeek));
  const rows = [];

  for (let hour = fromHour; hour < toHour; hour += 1) {
    const start = hour * 60;
    const end = start + 60;
    const inHour = daySlots.filter((s) => {
      const sa = timeToMinutes(s.startTime);
      const sb = timeToMinutes(s.endTime);
      return sa !== null && sb !== null && sa < end && sb > start;
    });
    const { slots: slotCount, members } = summarizeSlots(inHour);
    rows.push({ hour, slots: slotCount, members });
  }
  return rows;
}

/** مربیان مشغول در مجموعه‌ی نوبت‌ها: [{ coachId, name, slots }] به ترتیب بیشترین نوبت */
export function coachesBusy(slots) {
  const map = new Map();
  for (const s of slots) {
    if (s.coachId == null) continue;
    const entry = map.get(s.coachId) || { coachId: s.coachId, name: s.coachName || "-", slots: 0 };
    entry.slots += 1;
    map.set(s.coachId, entry);
  }
  return [...map.values()].sort((a, b) => b.slots - a.slots || a.name.localeCompare(b.name, "fa"));
}
