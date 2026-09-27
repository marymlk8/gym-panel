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
 */
export function getGroupSessionStarts({ startDate, schedules }) {
  if (!startDate || !Array.isArray(schedules) || schedules.length === 0) {
    return null;
  }

  const courseStart = new Date(startDate);
  if (Number.isNaN(courseStart.getTime())) return null;

  const startLocal = getTehranCalendarDate(courseStart);
  const startDateKey = dateKeyFromTehran(courseStart);
  const firstDayOfWeek = projectDayOfWeek(courseStart);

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

  // جلسه اول باید دقیقاً در تاریخ startDate برگزار شود.
  // روز جلسه اول نیز از خود تاریخ شروع دوره به دست می‌آید.
  const firstDaySchedules = validSchedules
    .filter((schedule) => schedule.dayOfWeek === firstDayOfWeek)
    .sort((a, b) => a.startMinutes - b.startMinutes);

  if (firstDaySchedules.length === 0) return null;

  const firstSchedule = firstDaySchedules[0];
  const firstSession = buildOccurrence(startDateKey, firstSchedule.startTime);

  if (!firstSession) return null;

  // جلسه دوم = اولین occurrence بعد از جلسه اول در برنامه فعلی کلاس.
  for (let offset = 1; offset <= 8; offset += 1) {
    const candidateCalendar = new Date(
      Date.UTC(
        startLocal.year,
        startLocal.month,
        startLocal.day + offset,
        12,
        0,
        0
      )
    );

    const candidateDay = (candidateCalendar.getUTCDay() + 1) % 7;
    const candidateDateKey = `${candidateCalendar.getUTCFullYear()}-${String(
      candidateCalendar.getUTCMonth() + 1
    ).padStart(2, "0")}-${String(candidateCalendar.getUTCDate()).padStart(2, "0")}`;

    const daySchedules = validSchedules
      .filter((schedule) => schedule.dayOfWeek === candidateDay)
      .sort((a, b) => a.startMinutes - b.startMinutes);

    for (const schedule of daySchedules) {
      const candidate = buildOccurrence(candidateDateKey, schedule.startTime);
      if (candidate && candidate > firstSession) {
        return {
          firstSession,
          firstScheduleId: firstSchedule.id,
          secondSession: candidate,
        };
      }
    }
  }

  return null;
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
