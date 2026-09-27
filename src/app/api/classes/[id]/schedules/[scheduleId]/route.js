import { NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { requireAuth } from "@/lib/auth/authGuard";
import {
  parseId,
  normalizeTime,
  isValidTime,
  hasTimeOverlap,
} from "@/lib/classSchedule";
import { SEMI_PRIVATE_SLOT_CAPACITY } from "@/lib/classConstants";

// ======================================================
// PATCH
//
// GROUP        → ClassSchedule
// PRIVATE      → MemberSchedule
// SEMI_PRIVATE → MemberSchedule
// ======================================================

export async function PATCH(request, { params }) {
const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
if (__auth.response) return __auth.response;

try {
const resolvedParams = await params;


const classId = parseId(resolvedParams.id);
const scheduleId = parseId(resolvedParams.scheduleId);

if (!classId || !scheduleId) {
  return NextResponse.json(
    {
      error: "شناسه کلاس یا برنامه نامعتبر است.",
    },
    { status: 400 }
  );
}

const classData = await prisma.class.findUnique({
  where: { id: classId },
  select: {
    id: true,
    type: true,
    coachId: true,
    isActive: true,
  },
});

if (!classData) {
  return NextResponse.json(
    {
      error: "کلاس مورد نظر یافت نشد.",
    },
    { status: 404 }
  );
}

const body = await request.json();

const {
  dayOfWeek,
  startTime,
  endTime,
  memberId,
} = body;

// ==================================================
// GROUP
//
// برنامه متعلق به خود کلاس است.
// ==================================================

if (classData.type === "GROUP") {
  if (!classData.isActive) {
    return NextResponse.json(
      {
        error:
          "این کلاس آرشیو شده و امکان ویرایش برنامه زمانی آن وجود ندارد.",
      },
      { status: 409 }
    );
  }

  const existingSchedule =
    await prisma.classSchedule.findFirst({
      where: {
        id: scheduleId,
        classId,
      },
    });

  if (!existingSchedule) {
    return NextResponse.json(
      {
        error: "برنامه زمانی مورد نظر یافت نشد.",
      },
      { status: 404 }
    );
  }

  let finalDayOfWeek = existingSchedule.dayOfWeek;

  if (
    dayOfWeek !== undefined &&
    dayOfWeek !== null &&
    dayOfWeek !== ""
  ) {
    const parsedDay = Number(dayOfWeek);

    if (
      !Number.isInteger(parsedDay) ||
      parsedDay < 0 ||
      parsedDay > 6
    ) {
      return NextResponse.json(
        {
          error:
            "روز هفته نامعتبر است (باید بین ۰ تا ۶ باشد).",
        },
        { status: 400 }
      );
    }

    finalDayOfWeek = parsedDay;
  }

  const finalStartTime =
    startTime !== undefined &&
    startTime !== null &&
    startTime !== ""
      ? normalizeTime(startTime)
      : existingSchedule.startTime;

  const finalEndTime =
    endTime !== undefined &&
    endTime !== null &&
    endTime !== ""
      ? normalizeTime(endTime)
      : existingSchedule.endTime;

  if (
    !isValidTime(finalStartTime) ||
    !isValidTime(finalEndTime)
  ) {
    return NextResponse.json(
      {
        error:
          "فرمت ساعت باید به صورت HH:mm باشد.",
      },
      { status: 400 }
    );
  }

  if (finalStartTime >= finalEndTime) {
    return NextResponse.json(
      {
        error:
          "ساعت پایان باید بعد از ساعت شروع باشد.",
      },
      { status: 400 }
    );
  }

  const conflicts =
    await prisma.classSchedule.findMany({
      where: {
        classId,
        dayOfWeek: finalDayOfWeek,
        id: {
          not: scheduleId,
        },
      },
      select: {
        id: true,
        startTime: true,
        endTime: true,
      },
    });

  if (
    hasTimeOverlap(
      finalStartTime,
      finalEndTime,
      conflicts
    )
  ) {
    return NextResponse.json(
      {
        error:
          "این بازه زمانی با برنامه دیگری در همین روز تداخل دارد.",
      },
      { status: 409 }
    );
  }

  const updateData = {};

  if (finalDayOfWeek !== existingSchedule.dayOfWeek) {
    updateData.dayOfWeek = finalDayOfWeek;
  }

  if (finalStartTime !== existingSchedule.startTime) {
    updateData.startTime = finalStartTime;
  }

  if (finalEndTime !== existingSchedule.endTime) {
    updateData.endTime = finalEndTime;
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json(
      {
        error:
          "حداقل یکی از اطلاعات برنامه را برای ویرایش ارسال کنید.",
      },
      { status: 400 }
    );
  }

  const updatedSchedule =
    await prisma.classSchedule.update({
      where: {
        id: scheduleId,
      },
      data: updateData,
    });

  return NextResponse.json({
    message: "برنامه با موفقیت ویرایش شد.",
    schedule: updatedSchedule,
  });
}

// ==================================================
// PRIVATE + SEMI_PRIVATE
//
// هر دو بر اساس MemberSchedule هستند.
//
// PRIVATE:
// حداکثر ۱ شاگرد در یک Slot
//
// SEMI_PRIVATE:
// حداکثر ۵ شاگرد در یک Slot
// ==================================================

if (
  classData.type === "PRIVATE" ||
  classData.type === "SEMI_PRIVATE"
) {
  const existingSchedule =
    await prisma.memberSchedule.findFirst({
      where: {
        id: scheduleId,
        classId,
      },
    });

  if (!existingSchedule) {
    return NextResponse.json(
      {
        error: "برنامه زمانی مورد نظر یافت نشد.",
      },
      { status: 404 }
    );
  }

  let finalDayOfWeek = existingSchedule.dayOfWeek;

  if (
    dayOfWeek !== undefined &&
    dayOfWeek !== null &&
    dayOfWeek !== ""
  ) {
    const parsedDay = Number(dayOfWeek);

    if (
      !Number.isInteger(parsedDay) ||
      parsedDay < 0 ||
      parsedDay > 6
    ) {
      return NextResponse.json(
        {
          error:
            "روز هفته نامعتبر است (باید بین ۰ تا ۶ باشد).",
        },
        { status: 400 }
      );
    }

    finalDayOfWeek = parsedDay;
  }

  const finalStartTime =
    startTime !== undefined &&
    startTime !== null &&
    startTime !== ""
      ? normalizeTime(startTime)
      : existingSchedule.startTime;

  const finalEndTime =
    endTime !== undefined &&
    endTime !== null &&
    endTime !== ""
      ? normalizeTime(endTime)
      : existingSchedule.endTime;

  if (
    !isValidTime(finalStartTime) ||
    !isValidTime(finalEndTime)
  ) {
    return NextResponse.json(
      {
        error:
          "فرمت ساعت باید به صورت HH:mm باشد.",
      },
      { status: 400 }
    );
  }

  if (finalStartTime >= finalEndTime) {
    return NextResponse.json(
      {
        error:
          "ساعت پایان باید بعد از ساعت شروع باشد.",
      },
      { status: 400 }
    );
  }

  // -----------------------------------------------
  // شاگرد نهایی
  // -----------------------------------------------

  let finalMemberId = existingSchedule.memberId;
  let finalEnrollmentId = existingSchedule.enrollmentId;

  if (
    memberId !== undefined &&
    memberId !== null &&
    memberId !== ""
  ) {
    const parsedMemberId = parseId(memberId);

    if (!parsedMemberId) {
      return NextResponse.json(
        {
          error: "شناسه شاگرد نامعتبر است.",
        },
        { status: 400 }
      );
    }

    const enrollment =
      await prisma.enrollment.findFirst({
        where: {
          classId,
          memberId: parsedMemberId,
          isActive: true,
        },
      });

    if (!enrollment) {
      return NextResponse.json(
        {
          error:
            "این شاگرد در حال حاضر در این کلاس ثبت‌نام فعال ندارد.",
        },
        { status: 400 }
      );
    }

    finalMemberId = parsedMemberId;
    finalEnrollmentId = enrollment.id;
  }

  // -----------------------------------------------
  // بررسی Slot
  //
  // فقط زمانی که Slot تغییر کند یا شاگرد تغییر کند
  // نیاز به بررسی ظرفیت/تداخل داریم.
  // -----------------------------------------------

  const slotChanged =
    finalDayOfWeek !== existingSchedule.dayOfWeek ||
    finalStartTime !== existingSchedule.startTime ||
    finalEndTime !== existingSchedule.endTime;

  const memberChanged =
    finalMemberId !== existingSchedule.memberId;

  // -----------------------------------------------
  // PRIVATE
  //
  // هر Slot فقط یک شاگرد
  // -----------------------------------------------

  if (
    classData.type === "PRIVATE" &&
    (slotChanged || memberChanged)
  ) {
    const conflicts =
      await prisma.memberSchedule.findMany({
        where: {
          classId,
          dayOfWeek: finalDayOfWeek,
          id: {
            not: scheduleId,
          },
        },
        select: {
          id: true,
          memberId: true,
          startTime: true,
          endTime: true,
        },
      });

    if (
      hasTimeOverlap(
        finalStartTime,
        finalEndTime,
        conflicts
      )
    ) {
      return NextResponse.json(
        {
          error:
            "این بازه زمانی در این کلاس قبلاً برای شاگرد دیگری رزرو شده است.",
        },
        { status: 409 }
      );
    }
  }

  // -----------------------------------------------
  // SEMI_PRIVATE
  //
  // همان Slot می‌تواند ۱ تا ۵ شاگرد داشته باشد.
  //
  // نکته:
  // ظرفیت بر اساس Slot دقیق محاسبه می‌شود:
  //
  // dayOfWeek + startTime + endTime
  // -----------------------------------------------

  if (
    classData.type === "SEMI_PRIVATE" &&
    (slotChanged || memberChanged)
  ) {
    const slotSchedules =
      await prisma.memberSchedule.findMany({
        where: {
          classId,
          dayOfWeek: finalDayOfWeek,
          startTime: finalStartTime,
          endTime: finalEndTime,
          id: {
            not: scheduleId,
          },
        },
        select: {
          id: true,
          memberId: true,
        },
      });

    // ---------------------------------------------
    // جلوگیری از ثبت دوباره همان شاگرد در همان Slot
    // ---------------------------------------------

    const duplicateMember = slotSchedules.some(
      (schedule) =>
        schedule.memberId === finalMemberId
    );

    if (duplicateMember) {
      return NextResponse.json(
        {
          error:
            "این شاگرد قبلاً در همین Slot ثبت شده است.",
        },
        { status: 409 }
      );
    }

    // ---------------------------------------------
    // حداکثر ۵ شاگرد
    // ---------------------------------------------

    if (slotSchedules.length >= SEMI_PRIVATE_SLOT_CAPACITY) {
      return NextResponse.json(
        {
          error: `ظرفیت این Slot نیمه‌خصوصی تکمیل است. حداکثر ${SEMI_PRIVATE_SLOT_CAPACITY} شاگرد می‌توانند در یک Slot باشند.`,
        },
        { status: 409 }
      );
    }
  }

  // -----------------------------------------------
  // اگر Slot عوض شده، برای Semi-Private باید
  // تداخل زمانی با Slotهای متفاوت هم بررسی شود.
  //
  // یک Slot مشترک مجاز است؛
  // اما دو Slot متفاوت که زمانشان روی هم بیفتد،
  // برای یک کلاس قابل ثبت نیستند.
  // -----------------------------------------------

  if (
    classData.type === "SEMI_PRIVATE" &&
    slotChanged
  ) {
    const otherSchedules =
      await prisma.memberSchedule.findMany({
        where: {
          classId,
          dayOfWeek: finalDayOfWeek,
          id: {
            not: scheduleId,
          },
        },
        select: {
          id: true,
          startTime: true,
          endTime: true,
        },
      });

    const differentSlotConflicts =
      otherSchedules.filter(
        (schedule) =>
          !(
            schedule.startTime === finalStartTime &&
            schedule.endTime === finalEndTime
          )
      );

    if (
      hasTimeOverlap(
        finalStartTime,
        finalEndTime,
        differentSlotConflicts
      )
    ) {
      return NextResponse.json(
        {
          error:
            "این بازه زمانی با یک Slot دیگر در همین روز تداخل دارد.",
        },
        { status: 409 }
      );
    }
  }

  // -----------------------------------------------
  // ساخت داده نهایی
  // -----------------------------------------------

  const updateData = {};

  if (
    finalDayOfWeek !== existingSchedule.dayOfWeek
  ) {
    updateData.dayOfWeek = finalDayOfWeek;
  }

  if (
    finalStartTime !== existingSchedule.startTime
  ) {
    updateData.startTime = finalStartTime;
  }

  if (
    finalEndTime !== existingSchedule.endTime
  ) {
    updateData.endTime = finalEndTime;
  }

  if (
    finalMemberId !== existingSchedule.memberId
  ) {
    updateData.memberId = finalMemberId;
  }

  if (
    finalEnrollmentId !==
    existingSchedule.enrollmentId
  ) {
    updateData.enrollmentId = finalEnrollmentId;
  }

  if (Object.keys(updateData).length === 0) {
    return NextResponse.json(
      {
        error:
          "حداقل یکی از اطلاعات برنامه را برای ویرایش ارسال کنید.",
      },
      { status: 400 }
    );
  }

  const updatedSchedule =
    await prisma.memberSchedule.update({
      where: {
        id: scheduleId,
      },
      data: updateData,
      include: {
        member: true,
        class: true,
        enrollment: {
          include: {
            member: true,
            class: true,
          },
        },
      },
    });

  return NextResponse.json({
    message: "برنامه با موفقیت ویرایش شد.",
    schedule: updatedSchedule,
  });
}

// ==================================================
// INVALID CLASS TYPE
// ==================================================

return NextResponse.json(
  {
    error: "نوع کلاس نامعتبر است.",
  },
  { status: 400 }
);


} catch (error) {
console.error("خطا در ویرایش برنامه زمانی:", {
code: error?.code,
message: error?.message,
meta: error?.meta,
stack: error?.stack,
});


if (error?.code === "P2002") {
  return NextResponse.json(
    {
      error:
        "این برنامه زمانی قبلاً ثبت شده است.",
    },
    { status: 409 }
  );
}

if (error?.code === "P2003") {
  return NextResponse.json(
    {
      error:
        "ارتباط کلاس، شاگرد یا ثبت‌نام معتبر نیست.",
    },
    { status: 400 }
  );
}

if (error?.code === "P2025") {
  return NextResponse.json(
    {
      error:
        "رکورد مورد نظر پیدا نشد.",
    },
    { status: 404 }
  );
}

return NextResponse.json(
  {
    error:
      "خطای سرور در ویرایش برنامه زمانی.",
  },
  { status: 500 }
);


}
}

// ======================================================
// DELETE
//
// GROUP        → ClassSchedule
// PRIVATE      → MemberSchedule
// SEMI_PRIVATE → MemberSchedule
// ======================================================

export async function DELETE(request, { params }) {
const __auth = await requireAuth(["ADMIN", "RECEPTION"]);
if (__auth.response) return __auth.response;

try {
const resolvedParams = await params;


const classId = parseId(resolvedParams.id);
const scheduleId = parseId(
  resolvedParams.scheduleId
);

if (!classId || !scheduleId) {
  return NextResponse.json(
    {
      error:
        "شناسه کلاس یا برنامه نامعتبر است.",
    },
    { status: 400 }
  );
}

const classData = await prisma.class.findUnique({
  where: { id: classId },
  select: {
    id: true,
    type: true,
    isActive: true,
  },
});

if (!classData) {
  return NextResponse.json(
    {
      error: "کلاس مورد نظر یافت نشد.",
    },
    { status: 404 }
  );
}

// ==================================================
// GROUP
// ==================================================

if (classData.type === "GROUP") {
  if (!classData.isActive) {
    return NextResponse.json(
      {
        error:
          "این کلاس آرشیو شده و امکان حذف برنامه زمانی آن وجود ندارد.",
      },
      { status: 409 }
    );
  }

  const schedule =
    await prisma.classSchedule.findFirst({
      where: {
        id: scheduleId,
        classId,
      },
    });

  if (!schedule) {
    return NextResponse.json(
      {
        error:
          "برنامه زمانی مورد نظر یافت نشد.",
      },
      { status: 404 }
    );
  }

  await prisma.classSchedule.delete({
    where: {
      id: scheduleId,
    },
  });

  return NextResponse.json({
    message:
      "برنامه کلاس با موفقیت حذف شد.",
  });
}

// ==================================================
// PRIVATE + SEMI_PRIVATE
//
// حذف یک MemberSchedule فقط همان شاگرد را
// از Slot خارج می‌کند.
//
// برای Semi-Private:
// اگر Slot پنج نفر داشته باشد و یکی حذف شود،
// ظرفیت Slot دوباره ۴/۵ می‌شود.
// ==================================================

if (
  classData.type === "PRIVATE" ||
  classData.type === "SEMI_PRIVATE"
) {
  const schedule =
    await prisma.memberSchedule.findFirst({
      where: {
        id: scheduleId,
        classId,
      },
    });

  if (!schedule) {
    return NextResponse.json(
      {
        error:
          "برنامه زمانی مورد نظر یافت نشد.",
      },
      { status: 404 }
    );
  }

  await prisma.memberSchedule.delete({
    where: {
      id: scheduleId,
    },
  });

  return NextResponse.json({
    message:
      classData.type === "SEMI_PRIVATE"
        ? "شاگرد از Slot نیمه‌خصوصی با موفقیت حذف شد."
        : "برنامه شاگرد با موفقیت حذف شد.",
  });
}

return NextResponse.json(
  {
    error: "نوع کلاس نامعتبر است.",
  },
  { status: 400 }
);


} catch (error) {
console.error("خطا در حذف برنامه زمانی:", {
code: error?.code,
message: error?.message,
meta: error?.meta,
stack: error?.stack,
});


if (error?.code === "P2003") {
  return NextResponse.json(
    {
      error:
        "به دلیل وجود اطلاعات مرتبط، حذف این برنامه امکان‌پذیر نیست.",
    },
    { status: 409 }
  );
}

if (error?.code === "P2025") {
  return NextResponse.json(
    {
      error:
        "برنامه زمانی مورد نظر پیدا نشد.",
    },
    { status: 404 }
  );
}

return NextResponse.json(
  {
    error:
      "خطای سرور در حذف برنامه زمانی.",
  },
  { status: 500 }
);


}
}
