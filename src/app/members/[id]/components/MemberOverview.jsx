import Link from "next/link";
import {
  Phone,
  CalendarDays,
  Dumbbell,
  Wallet,
  CheckCircle2,
  XCircle,
  MinusCircle,
  Clock,
  Activity,
  Utensils,
  Plus,
  ChevronLeft,
  User,
  Hash,
  Target,
  Gauge,
  AlertTriangle,
  ShieldAlert,
} from "lucide-react";

import ClassProgress from "./ClassProgress";
import NotesHighlights from "./NotesHighlights";
import { bmiCategory } from "@/lib/nutrition/bodyCalculator";
import { getLevelLabel, getFitnessGoalText } from "@/lib/memberLabels";

import {
  toPersianDigits,
  formatPersianNumber,
  formatPersianDate,
} from "@/lib/formatters";

/* ============================================================
   برچسب‌ها
============================================================ */

const PAYMENT_METHOD_LABELS = {
  CASH: "نقدی",
  POS: "کارتخوان",
  ONLINE: "آنلاین / کارت به کارت",
};

const ATTENDANCE_STATUS = {
  PRESENT: { label: "حاضر", tone: "text-success-600", Icon: CheckCircle2 },
  ABSENT: { label: "غایب", tone: "text-danger-600", Icon: XCircle },
  EXCUSED: { label: "موجه", tone: "text-warning-600", Icon: MinusCircle },
};

/* ============================================================
   کارت پایه
============================================================ */

function Card({ className = "", children }) {
  return <section className={`ui-card p-5 ${className}`}>{children}</section>;
}

function CardTitle({ icon: Icon, children, action }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-3">
      <h2 className="flex items-center gap-2.5 t-section-title">
        {Icon && (
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-50 text-primary-700">
            <Icon size={18} />
          </span>
        )}
        {children}
      </h2>
      {action}
    </div>
  );
}

function SoftLink({ href, children }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1 rounded-xl bg-primary-50 px-3 py-2 text-xs font-bold text-primary-800 transition-colors hover:bg-primary-100"
    >
      {children}
    </Link>
  );
}

/* ============================================================
   هدر: هویت + وضعیت + هشدارها + اعداد کلیدی بدن
   (همه‌چیزی که مربی در هر تب لازم دارد، بدون رفتن به تب دیگر)
============================================================ */

function insuranceAlert(date) {
  if (!date) return null;
  const days = Math.ceil((new Date(date).getTime() - Date.now()) / 86400000);
  if (days < 0) return { label: "بیمه منقضی شده", tone: "bg-danger-100 text-danger-800" };
  if (days <= 30) return { label: `بیمه ${formatPersianNumber(days)} روز دیگر منقضی می‌شود`, tone: "bg-warning-100 text-warning-800" };
  return null;
}

function KeyStat({ label, value, unit, extra, href }) {
  const has = value != null && value !== "";
  const body = (
    <>
      <div className="text-[11px] font-semibold text-text-muted">{label}</div>
      <div className="mt-1 flex flex-wrap items-baseline gap-x-1 gap-y-0.5">
        <span className="t-num text-base font-extrabold text-foreground">{has ? value : "—"}</span>
        {has && unit && <span className="text-[10px] font-bold text-text-muted">{unit}</span>}
        {has && extra}
      </div>
    </>
  );
  const cls = "bg-surface-muted/60 px-4 py-3";
  return href ? (
    <Link href={href} className={`${cls} block transition-colors hover:bg-surface-muted`}>{body}</Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

export function MemberHeader({ member, photo, isActive, actions, metrics = null }) {
  const fullName = `${member.firstname || ""} ${member.lastname || ""}`.trim();
  const levelLabel = getLevelLabel(member.level);
  const goalText = getFitnessGoalText(member);
  const insurance = insuranceAlert(member.insuranceExpiryDate);
  const hasMedical = Boolean(member.medicalConditions?.trim() || member.medications?.trim());
  const base = `/members/${member.id}`;
  const n = formatPersianNumber;

  const category = metrics ? bmiCategory(metrics.bmi) : null;
  const hasMetrics = metrics && (metrics.weight != null || metrics.height != null || metrics.bmi != null || metrics.bodyFat != null || metrics.targetCalories != null);

  return (
    <section className="ui-card overflow-hidden">
      <div className="p-5 sm:p-6">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-center gap-4">
            <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary-50 sm:h-20 sm:w-20">
              {photo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photo} alt={fullName} className="h-full w-full object-cover object-center" />
              ) : (
                <span className="text-2xl font-extrabold text-primary-700">{member.firstname?.charAt(0) || "ش"}</span>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="t-page-title truncate">{fullName}</h1>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-bold ${isActive ? "bg-success-50 text-success-800" : "bg-neutral-100 text-neutral-600"}`}>
                  <span className={`h-1.5 w-1.5 rounded-full ${isActive ? "bg-success-600" : "bg-neutral-400"}`} />
                  {isActive ? "فعال" : "غیرفعال"}
                </span>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-2">
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${levelLabel ? "bg-primary-50 text-primary-800" : "bg-neutral-100 text-neutral-500"}`}>
                  <Gauge size={13} />
                  {levelLabel ? `سطح: ${levelLabel}` : "سطح ثبت نشده"}
                </span>
                <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-extrabold ${goalText ? "bg-primary-50 text-primary-800" : "bg-neutral-100 text-neutral-500"}`}>
                  <Target size={13} />
                  {goalText ? `هدف: ${goalText}` : "هدف ثبت نشده"}
                </span>
              </div>

              <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs font-medium text-text-muted">
                {member.phone && member.phone !== "-" && (
                  <span className="inline-flex items-center gap-1.5"><Phone size={13} /><span dir="ltr" className="t-num">{member.phone}</span></span>
                )}
                <span className="inline-flex items-center gap-1.5"><Hash size={13} /><span className="t-num">{toPersianDigits(member.id)}</span></span>
              </div>

              {(hasMedical || insurance) && (
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {hasMedical && (
                    <Link href={`${base}/information`} className="inline-flex items-center gap-1.5 rounded-full bg-danger-100 px-2.5 py-1 text-[11px] font-bold text-danger-800 hover:bg-danger-100/70">
                      <ShieldAlert size={13} />
                      بیماری یا داروی ثبت‌شده
                    </Link>
                  )}
                  {insurance && (
                    <Link href={`${base}/information`} className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-bold ${insurance.tone}`}>
                      <AlertTriangle size={13} />
                      {insurance.label}
                    </Link>
                  )}
                </div>
              )}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">{actions}</div>
        </div>

        {metrics && (
          hasMetrics ? (
            <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border-soft bg-border-soft sm:grid-cols-3 lg:grid-cols-5">
              <KeyStat
                label={metrics.weightIsInitial ? "وزن (اولیه)" : "وزن فعلی"}
                value={metrics.weight != null ? n(metrics.weight) : null}
                unit="kg"
                href={`${base}?tab=body`}
              />
              <KeyStat label="قد" value={metrics.height != null ? n(metrics.height) : null} unit="cm" href={`${base}?tab=body`} />
              <KeyStat
                label="BMI"
                value={metrics.bmi != null ? n(metrics.bmi, { maximumFractionDigits: 1 }) : null}
                extra={category && <span className={`rounded-full px-2 py-0.5 text-[10px] font-extrabold ${category.tone}`}>{category.label}</span>}
                href={`${base}?tab=body`}
              />
              <KeyStat label="درصد چربی" value={metrics.bodyFat != null ? n(metrics.bodyFat, { maximumFractionDigits: 1 }) : null} unit="٪" href={`${base}?tab=body`} />
              <KeyStat label="کالری هدف" value={metrics.targetCalories != null ? n(Math.round(metrics.targetCalories)) : null} unit="kcal" href={`${base}?tab=body`} />
            </dl>
          ) : (
            <Link
              href={`/body-measurements/new?memberId=${member.id}`}
              className="mt-5 flex items-center justify-between gap-3 rounded-xl border border-dashed border-border-strong px-4 py-3 text-xs font-bold text-text-muted transition-colors hover:bg-surface-muted"
            >
              هنوز وزن و قدی ثبت نشده است
              <span className="inline-flex items-center gap-1 text-primary-800"><Plus size={14} />ثبت اندازه‌گیری</span>
            </Link>
          )
        )}
      </div>
    </section>
  );
}

/* ============================================================
   نوار تب‌ها
   گروه اول: کار روزمره‌ی مربی — گروه دوم: سوابق و مدارک
============================================================ */

export function MemberTabs({ memberId, activeTab, workoutPlanId = null, nutritionPlanId = null }) {
  const base = `/members/${memberId}`;

  const primary = [
    { key: "overview", label: "خلاصه", href: base },
    { key: "classes", label: "پرداخت و حضور", href: `${base}?tab=classes` },
    { key: "body", label: "بدن و تغذیه", href: `${base}?tab=body` },
    // صفحه‌ی /workout-plans/member/[id] شناسه‌ی «برنامه‌ی اختصاص‌یافته» می‌خواهد، نه شناسه‌ی شاگرد
    { key: "workout", label: "برنامه تمرینی", href: workoutPlanId ? `/workout-plans/member/${workoutPlanId}` : `/workout-plans?memberId=${memberId}` },
    { key: "nutrition", label: "برنامه غذایی", href: nutritionPlanId ? `${base}/nutrition?plan=${nutritionPlanId}` : `${base}/nutrition` },
  ];

  const records = [
    { key: "finance", label: "شهریه‌ها", href: `${base}/tuition` },
    { key: "attendance", label: "تاریخچه حضور", href: `${base}/attendances` },
    { key: "evaluations", label: "ارزیابی‌ها", href: `${base}/evaluations` },
    { key: "history", label: "سوابق", href: `${base}/history` },
    { key: "info", label: "مشخصات", href: `${base}/information` },
  ];

  const renderTab = (tab) => {
    const active = tab.key === activeTab;
    return (
      <li key={tab.key}>
        <Link
          href={tab.href}
          aria-current={active ? "page" : undefined}
          className={`relative block px-4 py-3 text-[13px] font-bold transition-colors ${active ? "text-primary-900" : "text-text-muted hover:text-foreground"}`}
        >
          {tab.label}
          {active && <span className="absolute inset-x-3 bottom-0 h-0.5 rounded-full bg-primary-800" />}
        </Link>
      </li>
    );
  };

  return (
    <nav aria-label="بخش‌های پرونده" className="no-scrollbar sticky top-[68px] z-20 overflow-x-auto border-b border-border bg-background/95 backdrop-blur">
      <ul className="flex min-w-max items-center gap-1">
        {primary.map(renderTab)}
        <li aria-hidden="true" className="mx-2 h-5 w-px bg-border" />
        {records.map(renderTab)}
      </ul>
    </nav>
  );
}

/* ============================================================
   تب «اطلاعات کلی»
============================================================ */

function EmptyLine({ children }) {
  return (
    <p className="rounded-2xl bg-neutral-50 px-4 py-5 text-center text-xs font-medium text-neutral-400">
      {children}
    </p>
  );
}

function PlanTile({ icon: Icon, kind, plan, note, href, emptyText }) {
  return (
    <Link
      href={href}
      className="group flex flex-col gap-1.5 rounded-2xl border border-neutral-100 bg-neutral-50/70 px-4 py-3.5 transition-colors hover:bg-neutral-100/70"
    >
      <span className="flex items-center justify-between gap-2 text-[11px] font-bold text-neutral-400">
        <span className="inline-flex items-center gap-1.5"><Icon size={13} />برنامه {kind}</span>
        <ChevronLeft size={14} className="transition-transform group-hover:-translate-x-0.5" />
      </span>

      {plan ? (
        <>
          <span className="text-sm font-extrabold text-neutral-800">{plan.title}</span>
          {note && <span className="line-clamp-2 text-xs font-medium leading-6 text-neutral-500">{note}</span>}
        </>
      ) : (
        <span className="text-xs font-medium leading-6 text-neutral-400">{emptyText}</span>
      )}
    </Link>
  );
}

export default function MemberOverview({
  memberId,
  profile = null,
  classes = [],
  finance,
  recentAttendances,
  workoutPlan,
  nutritionPlan,
}) {
  const base = `/members/${memberId}`;

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)]">
      {/* ستون اصلی (سمت راست در RTL) */}
      <div className="space-y-6">
        {/* همه‌ی کلاس‌های شاگرد */}
        <Card>
          <CardTitle
            icon={Dumbbell}
            action={
              classes.length > 0 && (
                <SoftLink href={`${base}?tab=classes`}>
                  ثبت حضور و پرداخت
                  <ChevronLeft size={14} />
                </SoftLink>
              )
            }
          >
            {classes.length > 1 ? `کلاس‌ها (${formatPersianNumber(classes.length)})` : "کلاس"}
          </CardTitle>

          {classes.length === 0 ? (
            <EmptyLine>این شاگرد هنوز در هیچ کلاسی ثبت‌نام نشده است.</EmptyLine>
          ) : (
            <div className="space-y-3">
              {classes.map((c) => (
                <div key={c.classId} className="rounded-2xl border border-neutral-100 p-4">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-extrabold text-neutral-900">{c.title}</h3>
                      <p className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-medium text-neutral-500">
                        {c.coachName && (
                          <span className="inline-flex items-center gap-1"><User size={12} />{c.coachName}</span>
                        )}
                        <span className="inline-flex items-center gap-1">
                          <CalendarDays size={12} />
                          {c.scheduleSummary || "برنامه‌ای ثبت نشده"}
                        </span>
                      </p>
                    </div>
                    <span className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${c.active ? "bg-success-50 text-success-800" : "bg-warning-50 text-warning-800"}`}>
                      {c.active ? "دوره فعال" : "نیازمند پرداخت"}
                    </span>
                  </div>
                  <div className="mt-4">
                    <ClassProgress used={c.usedSessions} total={c.totalSessions} evaluated={c.evaluated} evaluable={c.evaluable} sessions={c.sessions} />
                  </div>
                  <Link href={`${base}?tab=classes&classId=${c.classId}`} className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-primary-800 hover:underline">
                    مدیریت این کلاس <ChevronLeft size={14} />
                  </Link>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* برنامه‌های فعال: تمرینی + غذایی در یک کارت */}
        <Card>
          <CardTitle icon={Activity}>برنامه‌های فعال</CardTitle>

          <div className="grid gap-3 sm:grid-cols-2">
            <PlanTile
              icon={Dumbbell}
              kind="تمرینی"
              plan={workoutPlan}
              note={workoutPlan?.goal || workoutPlan?.description}
              href={workoutPlan?.id ? `/workout-plans/member/${workoutPlan.id}` : `/workout-plans?memberId=${memberId}`}
              emptyText="برنامه تمرینی تعیین نشده است."
            />
            <PlanTile
              icon={Utensils}
              kind="غذایی"
              plan={nutritionPlan}
              note={
                nutritionPlan?.targetCalories != null
                  ? `هدف: ${formatPersianNumber(nutritionPlan.targetCalories)} کیلوکالری در روز`
                  : nutritionPlan?.description
              }
              href={nutritionPlan?.id ? `${base}/nutrition?plan=${nutritionPlan.id}` : `${base}/nutrition`}
              emptyText="برنامه غذایی تعیین نشده است."
            />
          </div>
        </Card>

        {/* نکات مهم استخراج‌شده از متن‌های پرونده */}
        <NotesHighlights memberId={memberId} profile={profile} />
      </div>

      {/* ستون کناری (سمت چپ در RTL) */}
      <div className="space-y-6">
        {/* وضعیت مالی */}
        <Card>
          <CardTitle icon={Wallet}>وضعیت مالی و شهریه</CardTitle>

          {finance.last ? (
            <div className="rounded-2xl border border-neutral-100 bg-neutral-50/60 p-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-[11px] font-medium text-neutral-400">
                    آخرین پرداخت
                  </div>
                  <div className="mt-1 text-xl font-extrabold text-neutral-900">
                    {formatPersianNumber(finance.last.amount)}{" "}
                    <span className="text-xs font-bold text-neutral-500">
                      تومان
                    </span>
                  </div>
                </div>

                <span
                  className={`rounded-full px-3 py-1 text-[11px] font-bold ${
                    finance.settled
                      ? "bg-success-50 text-success-700"
                      : "bg-warning-50 text-warning-700"
                  }`}
                >
                  {finance.settled ? "تسویه شده" : "نیازمند پرداخت"}
                </span>
              </div>

              {finance.last.className && (
                <div className="mt-2 text-[11px] font-bold text-neutral-600">کلاس: {finance.last.className}</div>
              )}
              <div className="mt-3 text-[11px] font-medium text-neutral-500">
                {PAYMENT_METHOD_LABELS[finance.last.paymentMethod] ||
                  finance.last.paymentMethod}
                {"  |  "}
                تاریخ: {formatPersianDate(finance.last.paidAt)}
              </div>

              {finance.last.discountAmount > 0 && (
                <div className="mt-2 text-[11px] font-bold text-success-700">
                  تخفیف اعمال‌شده: {formatPersianNumber(finance.last.discountAmount)} تومان
                </div>
              )}
            </div>
          ) : (
            <EmptyLine>هنوز پرداختی برای این شاگرد ثبت نشده است.</EmptyLine>
          )}

          <Link
            href={`${base}?tab=classes`}
            className="mt-4 inline-flex h-11 w-full items-center justify-center gap-2 rounded-2xl bg-primary-600 text-xs font-bold text-white shadow-sm transition hover:bg-primary-700"
          >
            <Plus size={16} />
            ثبت پرداخت جدید
          </Link>
        </Card>

        {/* آخرین حضور و غیاب */}
        <Card>
          <CardTitle icon={Clock}>آخرین وضعیت حضور و غیاب</CardTitle>

          {recentAttendances.length === 0 ? (
            <EmptyLine>هنوز حضور و غیابی ثبت نشده است.</EmptyLine>
          ) : (
            <ul className="divide-y divide-neutral-100">
              {recentAttendances.map((item) => {
                const meta =
                  ATTENDANCE_STATUS[item.status] || ATTENDANCE_STATUS.EXCUSED;
                const Icon = meta.Icon;

                return (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div className="flex items-center gap-2.5">
                      <Icon size={20} className={meta.tone} />
                      <span className="text-xs font-bold text-neutral-700">
                        {item.className}
                      </span>
                    </div>
                    <div className="text-left">
                      <div className="text-[11px] font-medium text-neutral-500">
                        {formatPersianDate(item.date)}
                      </div>
                      <div className={`text-[11px] font-bold ${meta.tone}`}>
                        {meta.label}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}

          <Link
            href={`${base}/attendances`}
            className="mt-4 inline-flex h-10 w-full items-center justify-center rounded-2xl border border-neutral-200 bg-white text-xs font-bold text-neutral-700 transition hover:bg-neutral-50"
          >
            مشاهده همه
          </Link>
        </Card>
      </div>
    </div>
  );
}
