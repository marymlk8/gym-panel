import prisma from "@/lib/prisma";
import Link from "next/link";
import { notFound } from "next/navigation";

import MemberActionsWrapper from "../MemberActionsWrapper";
import {
  formatPersianDate,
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
  STUDENT: "دانش‌آموز / دانشجو",
  CURRENTLY_STUDYING: "در حال تحصیل",
  DIPLOMA: "دیپلم",
  ASSOCIATE: "فوق دیپلم / کاردانی",
  BACHELOR: "کارشناسی",
  MASTER: "کارشناسی ارشد",
  PHD: "دکترا",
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

// کامپوننت اختصاصی ردیف مشخصات سمانتیک (Key-Value Item)
function InfoItem({ label, value, multiline = false, highlight = false }) {
  return (
    <div
      className="group flex flex-col gap-1 rounded-xl p-3 transition-colors hover:bg-[var(--surface-muted)]/50 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
    >
      <dt className="text-[12px] font-medium text-[var(--text-muted)] select-none">
        {label}
      </dt>
      <dd
        className={`text-xs font-semibold leading-relaxed text-[var(--foreground)] ${
          multiline ? "whitespace-pre-wrap text-right sm:max-w-[70%]" : "text-left"
        } ${highlight ? "font-bold text-[var(--primary)]" : ""}`}
      >
        {valueOrDash(value)}
      </dd>
    </div>
  );
}

// بخش‌بندی مینیمال و شیک
function InfoCard({ title, icon, badge, children, className = "" }) {
  return (
    <section
      className={`relative overflow-hidden rounded-3xl border border-[var(--border-soft)] bg-[var(--surface)] p-6 shadow-sm backdrop-blur-sm transition-all duration-300 hover:shadow-md ${className}`}
    >
      <header className="mb-5 flex items-center justify-between border-b border-[var(--border-soft)] pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-base text-[var(--primary)] ring-1 ring-[var(--primary)]/20">
            {icon}
          </div>
          <h2 className="text-sm font-extrabold text-[var(--foreground)] tracking-tight">
            {title}
          </h2>
        </div>
        {badge && (
          <span className="rounded-full bg-[var(--surface-muted)] px-3 py-1 text-[11px] font-bold text-[var(--text-muted)]">
            {badge}
          </span>
        )}
      </header>
      {children}
    </section>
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

  const fullName = `${member.firstname || ""} ${member.lastname || ""}`.trim();
  const level = LEVEL_LABELS[member.level] || member.level || "—";
  const educationLevel = EDUCATION_LABELS[member.educationLevel] || member.educationLevel || "—";

  // مدیریت نمایش ویژگی‌ها به صورت برچسب‌های مجزا
  const rawTraits = Array.isArray(member.traits)
    ? member.traits
    : typeof member.traits === "string"
    ? member.traits.split(/[،,]/).map((t) => t.trim()).filter(Boolean)
    : [];

  const photo =
    member.profileImage && typeof member.profileImage === "string"
      ? member.profileImage.startsWith("/") || member.profileImage.startsWith("http")
        ? member.profileImage
        : `/${member.profileImage}`
      : null;

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-[var(--background)] px-4 py-8 antialiased md:px-8 lg:px-12"
    >
      <div className="mx-auto max-w-6xl space-y-6">

        {/* Navigation Breadcrumb & Back action */}
        <nav className="flex items-center justify-between text-xs font-semibold text-[var(--text-muted)]">
          <div className="flex items-center gap-2">
            <Link
              href="/members"
              className="transition hover:text-[var(--primary)]"
            >
              شاگردان
            </Link>
            <span className="text-[var(--border-soft)]">/</span>
            <Link
              href={`/members/${member.id}`}
              className="transition hover:text-[var(--primary)]"
            >
              پروفایل {member.firstname || "شاگرد"}
            </Link>
            <span className="text-[var(--border-soft)]">/</span>
            <span className="text-[var(--foreground)] font-bold">شناسنامه کامل</span>
          </div>

          <Link
            href={`/members/${member.id}`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-3.5 py-1.5 text-xs font-bold text-[var(--foreground)] shadow-sm backdrop-blur-sm transition hover:bg-[var(--surface-muted)]"
          >
            <span>بازگشت به داشبورد شاگرد</span>
            <span aria-hidden="true" className="text-xs">←</span>
          </Link>
        </nav>

        {/* Hero Profile Card */}
        <section className="relative overflow-hidden rounded-3xl border border-[var(--border-soft)] bg-[var(--surface)] p-6 shadow-sm sm:p-8">
          <div className="absolute top-0 right-0 h-32 w-32 -translate-y-12 translate-x-12 rounded-full bg-[var(--primary)]/10 blur-2xl pointer-events-none" />

          <div className="relative flex flex-col gap-6 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-5">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl border-2 border-[var(--surface)] shadow-md ring-2 ring-[var(--primary)]/20">
                {photo ? (
                  <img
                    src={photo}
                    alt={fullName || "تصویر شاگرد"}
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <div className="flex h-full w-full items-center justify-center bg-[var(--primary)] text-2xl font-black text-white">
                    {member.firstname?.charAt(0) || "ش"}
                  </div>
                )}
              </div>

              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="text-2xl font-black tracking-tight text-[var(--foreground)]">
                    {fullName || "شاگرد بدون نام"}
                  </h1>
                  <span className="rounded-full bg-[var(--primary-soft)] px-3 py-0.5 text-[11px] font-extrabold text-[var(--primary)] ring-1 ring-[var(--primary)]/20">
                    سطح: {level}
                  </span>
                </div>

                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[var(--text-muted)] font-medium">
                  <span className="t-num font-semibold text-[var(--foreground)]">
                    کد پرونده: #{toPersianDigits(member.id)}
                  </span>
                  <span>•</span>
                  <span>ثبت‌نام: {formatDate(member.createdAt)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-3">
              <MemberActionsWrapper member={member} />
            </div>
          </div>
        </section>

        {/* Bento Grid: 2 Columns */}
        <div className="grid gap-6 md:grid-cols-2">

          {/* Identity & Legal Info */}
          <InfoCard title="اطلاعات هویتی و ثبت احوال" icon="🪪">
            <dl className="divide-y divide-[var(--border-soft)]">
              <InfoItem label="نام" value={member.firstname} />
              <InfoItem label="نام خانوادگی" value={member.lastname} />
              <InfoItem label="نام پدر" value={member.fathername} />
              <InfoItem label="کد ملی" value={member.nationalCode} />
              <InfoItem label="تاریخ تولد" value={formatDate(member.birthDay)} />
              <InfoItem label="مقطع تحصیلی" value={educationLevel} />
              <InfoItem label="رشته تحصیلی" value={member.educationField} />
            </dl>
          </InfoCard>

          {/* Contact & Insurance */}
          <div className="space-y-6">
            <InfoCard title="اطلاعات ارتباطی و بیمه" icon="📞">
              <dl className="divide-y divide-[var(--border-soft)]">
                <InfoItem label="تلفن همراه" value={member.phone} highlight />
                <InfoItem label="شماره اضطراری" value={member.emergencyPhone} />
                <InfoItem label="کد بیمه ورزشی" value={member.insuranceCode} />
                <InfoItem label="انقضای بیمه" value={formatDate(member.insuranceExpiryDate)} />
                <InfoItem label="نشانی محل سکونت" value={member.address} multiline />
              </dl>
            </InfoCard>

            {/* Traits Pills Section */}
            <InfoCard title="ویژگی‌ها و برچسب‌های فردی" icon="✨">
              {rawTraits.length > 0 ? (
                <div className="flex flex-wrap gap-2 pt-1">
                  {rawTraits.map((trait, index) => (
                    <span
                      key={index}
                      className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/70 px-3 py-1.5 text-xs font-bold text-[var(--foreground)] transition hover:border-[var(--primary)]/30"
                    >
                      {trait}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[var(--text-muted)]">ویژگی خاصی ثبت نشده است.</p>
              )}
            </InfoCard>
          </div>

          {/* Medical & Health (Full-width on Mobile, spans as needed) */}
          <InfoCard
            title="پرونده پزشکی و ملاحظات تمرینی"
            icon="🩺"
            badge="نیازمند توجه مربی"
            className="md:col-span-2"
          >
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 p-4">
                <span className="text-[11px] font-bold text-[var(--text-muted)]">بیماری‌ها و سوابق خاص</span>
                <p className="mt-2 text-xs font-semibold leading-relaxed text-[var(--foreground)]">
                  {valueOrDash(member.medicalConditions)}
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 p-4">
                <span className="text-[11px] font-bold text-[var(--text-muted)]">داروهای مصرفی</span>
                <p className="mt-2 text-xs font-semibold leading-relaxed text-[var(--foreground)]">
                  {valueOrDash(member.medications)}
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 p-4">
                <span className="text-[11px] font-bold text-[var(--text-muted)]">محدودیت‌های حرکتی و جسمانی</span>
                <p className="mt-2 text-xs font-semibold leading-relaxed text-[var(--foreground)]">
                  {valueOrDash(member.physicalLimitations)}
                </p>
              </div>

              <div className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/50 p-4">
                <span className="text-[11px] font-bold text-[var(--text-muted)]">یادداشت حرکات اصلاحی</span>
                <p className="mt-2 text-xs font-semibold leading-relaxed text-[var(--foreground)]">
                  {valueOrDash(member.correctiveExerciseNotes)}
                </p>
              </div>
            </div>
          </InfoCard>

          {/* Coach Notes */}
          <InfoCard title="یادداشت‌ها و ارزیابی مربی" icon="📝" className="md:col-span-2">
            <div className="grid gap-6 sm:grid-cols-2">
              <div className="border-r-2 border-[var(--primary)] pr-3.5">
                <h3 className="text-xs font-bold text-[var(--text-muted)]">یادداشت‌های عمومی پرونده</h3>
                <p className="mt-2 text-xs font-medium leading-relaxed text-[var(--foreground)] whitespace-pre-wrap">
                  {valueOrDash(member.notes)}
                </p>
              </div>

              <div className="border-r-2 border-[var(--primary)]/60 pr-3.5">
                <h3 className="text-xs font-bold text-[var(--text-muted)]">نظر و دستور مربی مسئول</h3>
                <p className="mt-2 text-xs font-medium leading-relaxed text-[var(--foreground)] whitespace-pre-wrap">
                  {valueOrDash(member.coachOpinion)}
                </p>
              </div>
            </div>
          </InfoCard>

        </div>

        {/* Footer info note */}
        <footer className="pt-4 text-center">
          <p className="text-[11px] font-medium text-[var(--text-muted)]">
            این سند حاوی اطلاعات محرمانه ثبتی شاگرد بوده و تغییرات فقط توسط مربی مجاز اعمال می‌شود.
          </p>
        </footer>

      </div>
    </main>
  );
}
