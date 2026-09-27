import prisma from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";

import MemberActionsWrapper from "../MemberActionsWrapper";
import {
  formatPersianDate,
  formatPersianNumber,
  toPersianDigits,
} from "@/lib/formatters";

const LEVEL_LABELS = {
  BEGINNER: "مبتدی",
  ELEMENTARY: "مقدماتی",
  INTERMEDIATE: "متوسط",
  UPPER_INTERMEDIATE: "فوق متوسط",
  ADVANCED: "پیشرفته",
  PROFESSIONAL: "حرفه‌ای",
};

const EDUCATION_LABELS = {
  STUDENT: "شاگرد",
  CURRENTLY_STUDYING: "در حال تحصیل",
  DIPLOMA: "دیپلم",
  ASSOCIATE: "کاردانی",
  BACHELOR: "کارشناسی",
  MASTER: "کارشناسی ارشد",
  PHD: "دکترا",
};

const FITNESS_GOAL_LABELS = {
  WEIGHT_LOSS: "کاهش وزن",
  MUSCLE_GAIN: "افزایش حجم عضلانی",
  FAT_LOSS: "کاهش چربی",
  FITNESS: "تناسب اندام",
  STRENGTH: "افزایش قدرت",
  ENDURANCE: "افزایش استقامت",
  FLEXIBILITY: "افزایش انعطاف‌پذیری",
  REHABILITATION: "توان‌بخشی",
  HEALTH: "سلامتی",
  OTHER: "سایر",
};

function valueOrDash(value) {
  if (value === null || value === undefined || value === "") {
    return "—";
  }

  return value;
}

function formatDate(value) {
  return value ? formatPersianDate(value) : "—";
}

function InfoRow({ label, value, multiline = false }) {
  return (
    <div
      className={`flex gap-5 border-b border-neutral-100 py-3.5 last:border-0 ${
        multiline ? "items-start" : "items-center"
      }`}
    >
      <span className="w-32 shrink-0 text-xs font-medium text-neutral-400">
        {label}
      </span>

      <span
        className={`min-w-0 flex-1 text-xs font-bold leading-6 text-neutral-800 ${
          multiline ? "whitespace-pre-wrap" : ""
        }`}
      >
        {valueOrDash(value)}
      </span>
    </div>
  );
}

function Section({ title, icon, children }) {
  return (
    <section className="rounded-3xl border border-neutral-100 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex items-center gap-3 border-b border-neutral-100 pb-4">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-neutral-50 text-lg">
          {icon}
        </span>

        <h2 className="text-sm font-black text-neutral-900">{title}</h2>
      </div>

      {children}
    </section>
  );
}

function Metric({ label, value, suffix }) {
  return (
    <div className="rounded-2xl border border-neutral-100 bg-neutral-50 p-4">
      <div className="text-[10px] font-bold text-neutral-400">{label}</div>
      <div className="mt-1 text-base font-black text-neutral-800">
        {valueOrDash(value)}
        {suffix && (
          <span className="mr-1 text-[10px] font-bold text-neutral-400">
            {suffix}
          </span>
        )}
      </div>
    </div>
  );
}

export default async function MemberInformationPage({ params }) {
  const { id } = await params;
  const memberId = Number(id);

  if (!Number.isInteger(memberId) || memberId <= 0) {
    notFound();
  }

  const member = await prisma.member.findUnique({
    where: { id: memberId },
  });

  if (!member) {
    notFound();
  }

  const fullName = `${member.firstname || ""} ${
    member.lastname || ""
  }`.trim();

  const level =
    LEVEL_LABELS[member.level] || member.level || "—";

  const educationLevel =
    EDUCATION_LABELS[member.educationLevel] ||
    member.educationLevel ||
    "—";

  const fitnessGoal =
    FITNESS_GOAL_LABELS[member.fitnessGoal] ||
    member.fitnessGoal ||
    "—";

  const goalText =
    member.fitnessGoal === "OTHER" && member.fitnessGoalOther
      ? member.fitnessGoalOther
      : fitnessGoal;

  const traits =
    Array.isArray(member.traits)
      ? member.traits.join("، ")
      : member.traits || "—";

  const photo =
    member.profileImage &&
    typeof member.profileImage === "string"
      ? member.profileImage.startsWith("/") ||
        member.profileImage.startsWith("http")
        ? member.profileImage
        : `/${member.profileImage}`
      : null;

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-background p-4 text-right font-sans antialiased md:p-8"
    >
      <div className="mx-auto max-w-6xl space-y-5">
        {/* Header */}
        <section className="rounded-[28px] border border-neutral-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-primary-100 bg-primary-50">
                {photo ? (
                  <img
                    src={photo}
                    alt={fullName}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <span className="text-2xl font-black text-primary-600">
                    {member.firstname?.charAt(0) || "ش"}
                  </span>
                )}
              </div>

              <div>
                <h1 className="text-xl font-black text-neutral-950 sm:text-2xl">
                  اطلاعات کلی شاگرد
                </h1>

                <p className="mt-1 text-xs font-bold text-neutral-500">
                  {fullName || "بدون نام"} · کد شاگرد:{" "}
                  {toPersianDigits(member.id)}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap gap-2">
              <Link
                href={`/members/${member.id}`}
                className="inline-flex h-10 items-center justify-center rounded-xl border border-neutral-200 bg-white px-4 text-xs font-bold text-neutral-700 transition hover:bg-neutral-50"
              >
                بازگشت به جزئیات شاگرد
              </Link>

              <MemberActionsWrapper member={member} />
            </div>
          </div>
        </section>

        {/* Identity */}
        <Section title="اطلاعات هویتی" icon="👤">
          <div className="grid gap-x-8 md:grid-cols-2">
            <InfoRow label="نام" value={member.firstname} />
            <InfoRow label="نام خانوادگی" value={member.lastname} />
            <InfoRow label="نام پدر" value={member.fathername} />
            <InfoRow label="کد ملی" value={member.nationalCode} />
            <InfoRow
              label="تاریخ تولد"
              value={formatDate(member.birthDay)}
            />
            <InfoRow label="سطح" value={level} />
            <InfoRow
              label="تاریخ ثبت اطلاعات"
              value={formatDate(member.createdAt)}
            />
          </div>
        </Section>

        {/* Contact */}
        <Section title="اطلاعات تماس و آدرس" icon="📍">
          <div className="grid gap-x-8 md:grid-cols-2">
            <InfoRow label="تلفن همراه" value={member.phone} />
            <InfoRow
              label="شماره اضطراری"
              value={member.emergencyPhone}
            />
            <div className="md:col-span-2">
              <InfoRow
                label="آدرس"
                value={member.address}
                multiline
              />
            </div>
          </div>
        </Section>

        {/* Education */}
        <Section title="تحصیلات" icon="🎓">
          <div className="grid gap-x-8 md:grid-cols-2">
            <InfoRow label="مقطع تحصیلی" value={educationLevel} />
            <InfoRow
              label="رشته تحصیلی"
              value={member.educationField}
            />
          </div>
        </Section>

        {/* Registration / notes */}
        <Section title="ویژگی‌ها و ملاحظات" icon="⭐">
          <div className="space-y-0">
            <InfoRow label="ویژگی‌ها" value={traits} multiline />
            <InfoRow
              label="یادداشت‌ها"
              value={member.notes}
              multiline
            />
            <InfoRow
              label="نظر مربی"
              value={member.coachOpinion}
              multiline
            />
          </div>
        </Section>

        {/* Fitness goal */}
        <Section title="هدف و اطلاعات بدنی اولیه" icon="🎯">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Metric label="هدف اصلی" value={goalText} />
            <Metric
              label="وزن اولیه"
              value={
                member.initialWeight != null
                  ? formatPersianNumber(member.initialWeight)
                  : null
              }
              suffix="کیلو"
            />
            <Metric
              label="قد"
              value={
                member.height != null
                  ? formatPersianNumber(member.height)
                  : null
              }
              suffix="سانتی‌متر"
            />
            <Metric
              label="درصد چربی اولیه"
              value={
                member.bodyFat != null
                  ? formatPersianNumber(member.bodyFat)
                  : null
              }
              suffix="%"
            />
            <Metric
              label="BMI اولیه"
              value={
                member.bmi != null
                  ? formatPersianNumber(member.bmi)
                  : null
              }
            />
          </div>
        </Section>

        {/* Medical */}
        <Section title="اطلاعات پزشکی و محدودیت‌های ورزشی" icon="🩺">
          <div className="space-y-0">
            <InfoRow
              label="بیماری‌ها و شرایط پزشکی"
              value={member.medicalConditions}
              multiline
            />
            <InfoRow
              label="داروها"
              value={member.medications}
              multiline
            />
            <InfoRow
              label="محدودیت‌های جسمی"
              value={member.physicalLimitations}
              multiline
            />
            <InfoRow
              label="یادداشت تمرین اصلاحی"
              value={member.correctiveExerciseNotes}
              multiline
            />
          </div>
        </Section>

        {/* Insurance */}
        <Section title="اطلاعات بیمه" icon="🛡️">
          <div className="grid gap-x-8 md:grid-cols-2">
            <InfoRow
              label="کد بیمه"
              value={member.insuranceCode}
            />
            <InfoRow
              label="تاریخ اعتبار بیمه"
              value={formatDate(member.insuranceExpiryDate)}
            />
          </div>
        </Section>

        <div className="pb-4 text-center text-[11px] font-medium text-neutral-400">
          این صفحه فقط اطلاعات پایه و ثبت‌نامی شاگرد را نمایش می‌دهد.
          اطلاعات دوره فعال و سوابق در صفحات مربوط به خودشان مدیریت می‌شوند.
        </div>
      </div>
    </main>
  );
}
