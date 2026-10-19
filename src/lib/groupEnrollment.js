// قوانین ثبت‌نام کلاس گروهی
// جلسه اول = اولین occurrence برنامه کلاس در تاریخ startDate
// جلسه دوم = اولین occurrence بعد از جلسه اول
// از شروع جلسه دوم به بعد، ثبت‌نام جدید ممنوع است.

const TEHRAN_OFFSET = "+03:30";

function parseTime(value) {
  const match = /^(\d{1,2}):(\d{2})$/.exec(String(value || "").trim());
  if (!match) return null;

  const hour = Number(match[1]);
  const minute = Number(match[2]);

  if (hour > 23 || minute > 59) return null;
  return hour * 60 + minute;
}

function getTehranCalendarDate(date) {
  // تاریخ‌های این پروژه با زمان ایران تفسیر می‌شوند.
  // با افزودن offset، اجزای UTC همان تاریخ/روز ایران را نشان می‌دهند.
  const shifted = new Date(date.getTime() + 3.5 * 60 * 60 * 1000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    dayOfWeek: shifted.getUTCDay(),
  };
}

function projectDayOfWeek(date) {
  // پروژه: شنبه=0، یکشنبه=1، ...، جمعه=6
  return (getTehranCalendarDate(date).dayOfWeek + 1) % 7;
}

function dateKeyFromTehran(date) {
  const local = getTehranCalendarDate(date);
  return `${local.year}-${String(local.month + 1).padStart(2, "0")}-${String(local.day).padStart(2, "0")}`;
}

function buildOccurrence(dateKey, startTime) {
  const minutes = parseTime(startTime);
  if (minutes === null) return null;

  const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
  const minute = String(minutes % 60).padStart(2, "0");

  const occurrence = new Date(
    `${dateKey}T${hour}:${minute}:00${TEHRAN_OFFSET}`
  );

  return Number.isNaN(occurrence.getTime()) ? null : occurrence;
}

/**
 * اولین و دومین جلسه واقعی کلاس گروهی را از روی startDate و Schedule پیدا می‌کند.
 * startDate فقط تاریخ شروع دوره است و ساعت جلسه از ClassSchedule خوانده می‌شود.
 *
 * توجه: در این پروژه هیچ فرمی مقدار Class.startDate را ثبت نمی‌کند، پس این مقدار
 * همیشه null است. به همین دلیل وقتی startDate خالی باشد، مبنای محاسبه را اولین
 * زمان ثبت برنامه‌ی کلاس (createdAt قدیمی‌ترین Schedule) در نظر می‌گیریم؛ در غیر
 * این صورت ثبت‌نام برای همه‌ی کلاس‌های گروهی همیشه با خطای «برنامه کامل نشده»
 * مسدود می‌ماند، حتی اگر روز و ساعت کلاس کامل تنظیم شده باشد.
 * همچنین جلسه‌ی اول لازم نیست دقیقاً روی روز هفته‌ی همان تاریخ مبنا بیفتد؛
 * از تاریخ مبنا به جلو، بین روزهای واقعی برنامه‌ی کلاس می‌گردیم.
 */
export function getGroupSessionStarts({ startDate, schedules }) {
  if (!Array.isArray(schedules) || schedules.length === 0) {
    return null;
  }

  const validSchedules = schedules
    .map((schedule) => ({
      id: schedule.id,
      dayOfWeek: Number(schedule.dayOfWeek),
      startTime: String(schedule.startTime || "").trim(),
      endTime: String(schedule.endTime || "").trim(),
      startMinutes: parseTime(schedule.startTime),
    }))
    .filter(
      (schedule) =>
        Number.isInteger(schedule.dayOfWeek) &&
        schedule.dayOfWeek >= 0 &&
        schedule.dayOfWeek <= 6 &&
        schedule.startMinutes !== null
    );

  if (validSchedules.length === 0) return null;

  let baseDate = startDate ? new Date(startDate) : null;
  if (!baseDate || Number.isNaN(baseDate.getTime())) {
    const createdTimes = schedules
      .map((schedule) => (schedule.createdAt ? new Date(schedule.createdAt) : null))
      .filter((date) => date && !Number.isNaN(date.getTime()))
      .map((date) => date.getTime());

    if (!createdTimes.length) return null;
    baseDate = new Date(Math.min(...createdTimes));
  }

  const baseLocal = getTehranCalendarDate(baseDate);
  const occurrences = [];

  // اولین و دومین occurrence را از تاریخ مبنا به بعد، در بین روزهای واقعی برنامه، پیدا کن.
  for (let offset = 0; offset <= 15 && occurrences.length < 2; offset += 1) {
    const candidateCalendar = new Date(
      Date.UTC(baseLocal.year, baseLocal.month, baseLocal.day + offset, 12, 0, 0)
    );

    const candidateDay = (candidateCalendar.getUTCDay() + 1) % 7;
    const candidateDateKey = `${candidateCalendar.getUTCFullYear()}-${String(
      candidateCalendar.getUTCMonth() + 1
    ).padStart(2, "0")}-${String(candidateCalendar.getUTCDate()).padStart(2, "0")}`;

    const daySchedules = validSchedules
      .filter((schedule) => schedule.dayOfWeek === candidateDay)
      .sort((a, b) => a.startMinutes - b.startMinutes);

    for (const schedule of daySchedules) {
      const occurrence = buildOccurrence(candidateDateKey, schedule.startTime);
      if (!occurrence || occurrence < baseDate) continue;

      occurrences.push({ time: occurrence, scheduleId: schedule.id });
      if (occurrences.length === 2) break;
    }
  }

  if (occurrences.length < 2) return null;

  return {
    firstSession: occurrences[0].time,
    firstScheduleId: occurrences[0].scheduleId,
    secondSession: occurrences[1].time,
  };
}

export async function getGroupEnrollmentCutoff(prisma, classId) {
  const targetClass = await prisma.class.findUnique({
    where: { id: classId },
    select: {
      id: true,
      type: true,
      startDate: true,
      schedules: {
        select: {
          id: true,
          dayOfWeek: true,
          startTime: true,
          createdAt: true,
        },
      },
    },
  });

  if (!targetClass) {
    return { ok: false, reason: "CLASS_NOT_FOUND" };
  }

  // کلاس خصوصی کاملاً از قانون cutoff مستثنی است.
  if (targetClass.type !== "GROUP") {
    return { ok: true, cutoff: null };
  }

  const sessions = getGroupSessionStarts(targetClass);

  if (!sessions) {
    return { ok: false, reason: "GROUP_SCHEDULE_NOT_READY" };
  }

  return {
    ok: true,
    cutoff: sessions.secondSession,
    firstSession: sessions.firstSession,
    firstScheduleId: sessions.firstScheduleId,
  };
}
