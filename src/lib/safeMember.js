import { toPersianDigits } from "./formatters";

export function makeSafeMember(member) {
  if (!member) return null;

  return {
    id: member.id,
    firstname: member.firstname,
    lastname: member.lastname,
    fathername: member.fathername || "",
    phone: member.phone ? toPersianDigits(member.phone) : "-",
    nationalCode: member.nationalCode ? toPersianDigits(member.nationalCode) : "-",

    birthDay: member.birthDay ? new Date(member.birthDay).toISOString() : null,
    createdAt: member.createdAt ? new Date(member.createdAt).toISOString() : null,
    level: member.level || "-",
    profileImage: member.profileImage || "",
    emergencyPhone: member.emergencyPhone || "",
    educationLevel: member.educationLevel || "",
    educationField: member.educationField || "",
    address: member.address || "",
    traits: member.traits || "",
    notes: member.notes || "",
    coachOpinion: member.coachOpinion || "",
    insuranceCode: member.insuranceCode || "",
    insuranceExpiryDate: member.insuranceExpiryDate
      ? new Date(member.insuranceExpiryDate).toISOString()
      : null,
    initialWeight: member.initialWeight ?? null,
    height: member.height ?? null,
    bodyFat: member.bodyFat ?? null,
    bmi: member.bmi ?? null,
    medicalConditions: member.medicalConditions || "",
    medications: member.medications || "",
    physicalLimitations: member.physicalLimitations || "",
    correctiveExerciseNotes: member.correctiveExerciseNotes || "",
    gender: member.gender || null,
    fitnessGoal: member.fitnessGoal || null,
    fitnessGoalOther: member.fitnessGoalOther || "",

    attendances:
      member.attendances?.map((a) => ({
        id: a.id,
        classId: a.classId, // ← حیاتی برای فیلتر در page.jsx
        class:
          a.class && { id: a.class.id, title: a.class.title, coach: a.class.coach },
        date: a.date || null, // ← بدون toISOString تا روز جلسه در تقویم شمسی جابه‌جا نشود
        note: a.note || "",
        status: a.status || "",
        tuitionPeriodId: a.tuitionPeriodId ?? null,
      })) || [],

    tuitions:
      member.tuitions?.map((t) => ({
        id: t.id,
        classId: t.classId,
        amount: Number(t.amount || 0),
        discountAmount: Number(t.discountAmount || 0),
        paidAt: t.paidAt ? new Date(t.paidAt).toISOString() : null,
        paymentMethod: t.paymentMethod || "-",
        note: t.note || "",
        discountCode: t.discountCode
          ? {
              id: t.discountCode.id,
              code: t.discountCode.code,
              bearer: t.discountCode.bearer || "CLUB",
              coach: t.discountCode.coach
                ? {
                    id: t.discountCode.coach.id,
                    firstname: t.discountCode.coach.firstname,
                    lastname: t.discountCode.coach.lastname,
                  }
                : null,
            }
          : null,
        // ✨ اضافه شدن رابطه کلاس جهت نمایش نام کلاس در سوابق پرداختی
        class: t.class
          ? {
              id: t.class.id,
              title: t.class.title,
            }
          : null,
        coach: t.coach
          ? {
              id: t.coach.id,
              firstname: t.coach.firstname,
              lastname: t.coach.lastname,
            }
          : null,
      })) || [],

    tuitionPeriods:
      member.tuitionPeriods?.map((p) => ({
        id: p.id,
        tuitionId: p.tuitionId,
        classId: p.classId,
        startDate: p.startDate ? new Date(p.startDate).toISOString() : null,
        endDate: p.endDate ? new Date(p.endDate).toISOString() : null,
        totalSessions: p.totalSessions ?? 0,
        usedSessions: p.usedSessions ?? 0,
        isActive: p.isActive ?? false,
      })) || [],

    // 🎓 کلاس‌های ثبت‌نام شده هنرجو
 enrollments:
  member.enrollments?.map((en) => ({
    id: en.id,
    classId: en.classId,
    createdAt: en.createdAt
      ? new Date(en.createdAt).toISOString()
      : null,

    memberSchedules:
      en.memberSchedules?.map((schedule) => ({
        id: schedule.id,
        dayOfWeek: schedule.dayOfWeek,
        startTime: schedule.startTime,
        endTime: schedule.endTime,
      })) || [],

    class: en.class
  ? {
      id: en.class.id,
      title: en.class.title,
      type: en.class.type,

      // اطلاعات شهریه تعریف‌شده برای کلاس
      tuitionAmount:
        en.class.tuitionAmount != null
          ? Number(en.class.tuitionAmount)
          : null,

      totalSessions:
        en.class.totalSessions != null
          ? Number(en.class.totalSessions)
          : null,

      schedules:
        en.class.schedules?.map((schedule) => ({
          id: schedule.id,
          dayOfWeek: schedule.dayOfWeek,
          startTime: schedule.startTime,
          endTime: schedule.endTime,
        })) || [],

      coach: en.class.coach
        ? {
            id: en.class.coach.id,
            firstname: en.class.coach.firstname,
            lastname: en.class.coach.lastname,
          }
        : null,
    }
  : null,
  })) || [],

  };
}
