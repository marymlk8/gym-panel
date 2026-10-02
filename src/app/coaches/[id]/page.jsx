// src/app/coaches/[id]/page.jsx
"use client";

import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  Edit,
  UserRound,
  Users,
  DollarSign,
  Eye,
  ChevronLeft,
  ChevronRight,
  Dumbbell,
  Utensils,
} from "lucide-react";
import { use, useEffect, useState } from "react";
import {
  formatPersianDate,
  formatPersianNumber,
} from "@/lib/formatters";
import { durationLabel } from "@/lib/nutrition/nutritionPlan";

import {
  Alert,
  Badge,
  Button,
  Card,
  SectionHeader,
  StatCard,
  EmptyState,
} from "@/components/ui";

const formatToman = (value) => {
  if (!value && value !== 0) return "۰ تومان";
  return `${formatPersianNumber(value)} تومان`;
};

function getCoachImageUrl(image) {
  if (!image) return "";

  if (image.startsWith("/api/images/")) {
    return image;
  }

  if (image.startsWith("/")) {
    return image;
  }

  return `/api/images/${image}`;
}

export default function CoachDetailsPage({ params }) {
  const { id } = use(params);

  const [coach, setCoach] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
const [members, setMembers] = useState([]);
const [membersLoading, setMembersLoading] = useState(false);
const [membersPage, setMembersPage] = useState(1);
const [membersPagination, setMembersPagination] = useState({
  page: 1,
  pageSize: 10,
  total: 0,
  totalPages: 0,
  hasNextPage: false,
  hasPreviousPage: false,
});
useEffect(() => {
  if (!id) return;

  let active = true;

  async function loadMembers() {
    try {
      setMembersLoading(true);

      const response = await fetch(
        `/api/coaches/${id}/members?page=${membersPage}&pageSize=10`,
        {
          cache: "no-store",
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data?.error || "خطا در دریافت شاگردان مربی."
        );
      }

      if (!active) return;

      setMembers(data.members || []);
      setMembersPagination(
        data.pagination || {
          page: membersPage,
          pageSize: 10,
          total: 0,
          totalPages: 0,
          hasNextPage: false,
          hasPreviousPage: false,
        }
      );
    } catch (error) {
      if (active) {
        console.error("Load coach members error:", error);
      }
    } finally {
      if (active) {
        setMembersLoading(false);
      }
    }
  }

  loadMembers();

  return () => {
    active = false;
  };
}, [id, membersPage]);
  useEffect(() => {
    let active = true;

    fetch(`/api/coaches/${id}`, {
      cache: "no-store",
    })
      .then(async (response) => {
        const res = await response.json();

        if (!response.ok) {
          throw new Error(
            res.error || "خطا در دریافت اطلاعات مربی."
          );
        }

        if (active) {
          setCoach(res.data || res);
        }
      })
      .catch((err) => {
        if (active) {
          setError(
            err?.message || "خطا در دریافت اطلاعات مربی."
          );
        }
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div
        dir="rtl"
        className="py-20 text-center text-sm font-bold text-text-muted"
      >
        در حال بارگذاری اطلاعات پرونده مربی...
      </div>
    );
  }

  if (error) {
    return (
      <div dir="rtl" className="space-y-4">
        <Button
          href="/coaches"
          variant="ghost"
          icon={<ArrowRight size={17} />}
        >
          بازگشت به لیست مربیان
        </Button>

        <Alert variant="danger">{error}</Alert>
      </div>
    );
  }

  if (!coach) return null;

  const fullName = `${coach.firstname} ${coach.lastname}`;
  const imageUrl = getCoachImageUrl(coach.image);

  return (
    <div dir="rtl" className="space-y-8">
      {/* =========================================================
          هدر صفحه و خلاصه پروفایل
      ========================================================== */}

      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          {imageUrl ? (
            <div className="relative h-16 w-16 overflow-hidden rounded-2xl border border-border shadow-sm">
              <Image
                src={imageUrl}
                alt={fullName}
                fill
                sizes="64px"
                className="object-cover"
              />
            </div>
          ) : (
            <div className="flex h-16 w-16 items-center justify-center rounded-2xl border border-border bg-surface-muted">
              <UserRound className="h-8 w-8 text-text-muted" />
            </div>
          )}

          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-primary">
                پنل مدیریت
              </span>

              <Badge variant="brand">
                {coach.specialization || "مربی باشگاه"}
              </Badge>
            </div>

            <h1 className="mt-1 text-2xl font-black text-text">
              {fullName}
            </h1>

            <p className="text-xs text-text-muted">
              پرونده پرسنلی، شاگردان و سوابق مالی ثبت‌شده
            </p>
          </div>
        </div>

        <div className="flex gap-2">
          <Button
            href="/coaches"
            variant="secondary"
            icon={<ArrowRight size={17} />}
          >
            لیست مربیان
          </Button>

          <Button
            href={`/coaches/${coach.id}/edit`}
            icon={<Edit size={17} />}
          >
            ویرایش مربی
          </Button>
        </div>
      </div>

      {/* =========================================================
          آمارهای بالادستی و مالی مربی
      ========================================================== */}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          title="شاگردان فعال"
          value={
            coach.activeMembers?.length?.toLocaleString("fa-IR") ||
            "۰"
          }
          description="شاگردان حاضر در کلاس‌ها"
        />

        <StatCard
          title="کل شهریه دریافتی"
          value={formatToman(
            coach.financialSummary?.totalCollected || 0
          )}
          description={`سهم مربی: ${formatToman(
            coach.financialSummary?.totalCoachShare || 0
          )}`}
        />

        <StatCard
          title="تعداد تراکنش‌ها"
          value={
            coach.financialSummary?.totalTransactions?.toLocaleString(
              "fa-IR"
            ) || "۰"
          }
          description="بار پرداخت شهریه"
        />

        <StatCard
          title="کلاس‌های دایر"
          value={
            coach._count?.classes?.toLocaleString("fa-IR") ||
            "۰"
          }
          description="کلاس‌های فعال مربی"
        />
      </div>

      {/* =========================================================
          اطلاعات فردی و حرفه‌ای مربی
      ========================================================== */}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <SectionHeader
            eyebrow="IDENTITY"
            title="مشخصات هویتی و تماس"
          />

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Info
              label="نام و نام خانوادگی"
              value={fullName}
            />

            <Info
              label="کد ملی"
              value={coach.nationalCode}
              ltr
            />

            <Info
              label="شماره موبایل"
              value={coach.phone}
              ltr
            />

            <Info
              label="تاریخ تولد"
              value={
                coach.birthDay
                  ? formatPersianDate(coach.birthDay)
                  : "—"
              }
            />

            <div className="sm:col-span-2">
              <Info
                label="آدرس سکونت"
                value={coach.address}
              />
            </div>
          </div>
        </Card>

        <Card>
          <SectionHeader
            eyebrow="PROFESSIONAL"
            title="اطلاعات شغلی و تجربیات"
          />

          <div className="mt-4 grid gap-4 sm:grid-cols-2">
            <Info
              label="تحصیلات"
              value={coach.education}
            />

            <Info
              label="رشته تحصیلی"
              value={coach.fieldOfStudy}
            />

            <Info
              label="حوزه تخصصی"
              value={coach.specialization}
            />

            <Info
              label="سابقه مربیگری"
              value={
                coach.teachingYears == null
                  ? "—"
                  : `${Number(
                      coach.teachingYears
                    ).toLocaleString("fa-IR")} سال`
              }
            />

            <div className="sm:col-span-2">
              <Info
                label="بیوگرافی / یادداشت مربی"
                value={coach.bio}
              />
            </div>
          </div>
        </Card>
      </div>

         {/* =========================================================
          شاگردان فعال این مربی
      ========================================================== */}

      <Card>
        <div className="mb-4">
          <SectionHeader
            eyebrow="ACTIVE MEMBERS"
            title={`شاگردان فعال ${fullName}`}
            description={`فهرست شاگردان فعال در کلاس‌های ${fullName}`}
          />
        </div>

        {membersLoading ? (
          <div className="overflow-hidden rounded-xl border border-border">
            <div className="bg-surface-muted px-4 py-3">
              <div className="h-4 w-32 animate-pulse rounded bg-border" />
            </div>

            <div className="divide-y divide-border">
              {[1, 2, 3].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-4 px-4 py-4"
                >
                  <div className="h-9 w-9 animate-pulse rounded-full bg-surface-muted" />

                  <div className="flex-1 space-y-2">
                    <div className="h-3 w-32 animate-pulse rounded bg-surface-muted" />
                    <div className="h-3 w-20 animate-pulse rounded bg-surface-muted" />
                  </div>

                  <div className="hidden h-6 w-20 animate-pulse rounded-lg bg-surface-muted sm:block" />
                </div>
              ))}
            </div>
          </div>
        ) : members.length === 0 ? (
          <EmptyState
            icon={
              <Users className="h-10 w-10 text-text-muted" />
            }
            title="شاگرد فعالی ثبت نشده است"
            description={`در حال حاضر هیچ شاگرد فعالی در کلاس‌های ${fullName} وجود ندارد.`}
          />
        ) : (
          <>
            <div className="overflow-x-auto rounded-xl border border-border">
              <table className="w-full text-right text-sm">
                <thead className="bg-surface-muted text-xs font-bold text-text-muted">
                  <tr>
                    <th className="p-3">شاگرد</th>
                    <th className="p-3">شماره تماس</th>
                    <th className="p-3">سطح</th>
                    <th className="p-3">کلاس‌ها</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-border">
                  {members.map((member) => (
                    <tr
                      key={member.id}
                      className="transition hover:bg-surface-muted/50"
                    >
                      <td className="p-3">
                        <Link
                          href={`/members/${member.id}`}
                          className="font-extrabold text-text transition hover:text-primary"
                        >
                          {member.firstname} {member.lastname}
                        </Link>
                      </td>

                      <td
                        dir="ltr"
                        className="p-3 text-text-muted"
                      >
                        {member.phone || "—"}
                      </td>

                      <td className="p-3">
                        {member.level ? (
                          <Badge variant="brand">
                            {member.level}
                          </Badge>
                        ) : (
                          <span className="text-text-muted">
                            —
                          </span>
                        )}
                      </td>

                      <td className="p-3">
                        <div className="flex flex-wrap gap-1.5">
                          {member.classes?.length ? (
                            member.classes.map((classItem) => (
                              <Badge
                                key={classItem.id}
                                variant="neutral"
                              >
                                {classItem.title}
                              </Badge>
                            ))
                          ) : (
                            <span className="text-text-muted">
                              —
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {membersPagination.totalPages > 1 && (
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-border pt-4">
                <div className="text-xs text-text-muted">
                  صفحه{" "}
                  <span className="font-bold text-text">
                    {membersPagination.page.toLocaleString("fa-IR")}
                  </span>{" "}
                  از{" "}
                  <span className="font-bold text-text">
                    {membersPagination.totalPages.toLocaleString(
                      "fa-IR"
                    )}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={
                      !membersPagination.hasPreviousPage ||
                      membersLoading
                    }
                    onClick={() =>
                      setMembersPage((page) =>
                        Math.max(1, page - 1)
                      )
                    }
                    icon={<ChevronRight size={15} />}
                  >
                    قبلی
                  </Button>

                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    disabled={
                      !membersPagination.hasNextPage ||
                      membersLoading
                    }
                    onClick={() =>
                      setMembersPage((page) => page + 1)
                    }
                    icon={<ChevronLeft size={15} />}
                  >
                    بعدی
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {/* =========================================================
          آخرین پرداخت‌ها
      ========================================================== */}

      <Card>
        <div className="mb-4 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <SectionHeader
            eyebrow="FINANCIAL TRANSACTIONS"
            title={`آخرین شهریه‌های ثبت‌شده برای ${fullName}`}
            description="گزارش ۱۰ تراکنش مالی آخر جهت بررسی مدیریت"
          />
        </div>

        {!coach.financialSummary?.recentTuitions ||
        coach.financialSummary.recentTuitions.length ===
          0 ? (
          <EmptyState
            icon={
              <DollarSign className="h-10 w-10 text-text-muted" />
            }
            title="تراکنش مالی ثبت نشده است"
            description={`هنوز هیچ پرداختی به نام ${fullName} در سامانه ثبت نشده است.`}
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full text-right text-sm">
              <thead className="bg-surface-muted text-xs font-bold text-text-muted">
                <tr>
                  <th className="p-3">
                    شاگرد پرداخت‌کننده
                  </th>
                  <th className="p-3">کلاس مربوطه</th>
                  <th className="p-3">مبلغ پرداختی</th>
                  <th className="p-3">تاریخ پرداخت</th>
                  <th className="p-3">روش پرداخت</th>
                </tr>
              </thead>

              <tbody className="divide-y divide-border">
                {coach.financialSummary.recentTuitions.map(
                  (tuition) => (
                    <tr
                      key={tuition.id}
                      className="transition hover:bg-surface-muted/50"
                    >
                      <td className="p-3 font-bold text-text">
                        {tuition.member?.id ? (
                          <Link
                            href={`/members/${tuition.member.id}`}
                            className="transition hover:text-primary"
                          >
                            {tuition.member.firstname}{" "}
                            {tuition.member.lastname}
                          </Link>
                        ) : (
                          "شاگرد حذف‌شده"
                        )}
                      </td>

                      <td className="p-3 text-text-muted">
                        {tuition.class?.title ||
                          "آزاد / بدون کلاس"}
                      </td>

                      <td className="p-3 font-extrabold text-emerald-600">
                        {formatToman(tuition.amount)}
                      </td>

                      <td className="p-3 text-xs text-text-muted font-mono">
                        {formatPersianDate(
                          tuition.paidAt
                        )}
                      </td>

                      <td className="p-3">
                        <Badge variant="brand">
                          {tuition.paymentMethod ||
                            "نقدی"}
                        </Badge>
                      </td>
                    </tr>
                  )
                )}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* =========================================================
          برنامه‌های تمرینی نوشته‌شده توسط مربی
      ========================================================== */}

      <Card>
        <div className="mb-4">
          <SectionHeader
            eyebrow="WORKOUT PLANS"
            title={`برنامه‌های تمرینی ${fullName}`}
            description="برای مشاهده جزئیات، روی هر برنامه کلیک کنید"
          />
        </div>

        <PlanList
          items={coach.workoutPlans}
          hrefBase="/workout-plans"
          icon={<Dumbbell className="h-10 w-10 text-text-muted" />}
          emptyTitle="برنامه تمرینی ثبت نشده است"
          emptyDescription={`${fullName} هنوز برنامه تمرینی ننوشته است.`}
          getMeta={(plan) =>
            [
              plan.daysPerWeek
                ? `${Number(plan.daysPerWeek).toLocaleString("fa-IR")} روز در هفته`
                : null,
              plan.goal,
            ]
              .filter(Boolean)
              .join(" • ")
          }
        />
      </Card>

      {/* =========================================================
          برنامه‌های غذایی نوشته‌شده توسط مربی
          (فقط برای نقش‌هایی که به صفحه برنامه غذایی دسترسی دارند)
      ========================================================== */}

      {coach.canViewNutritionPlans && (
        <Card>
          <div className="mb-4">
            <SectionHeader
              eyebrow="NUTRITION PLANS"
              title={`برنامه‌های غذایی ${fullName}`}
              description="برای مشاهده جزئیات، روی هر برنامه کلیک کنید"
            />
          </div>

          <PlanList
            items={coach.nutritionPlans}
            hrefBase="/nutrition-plans"
            icon={<Utensils className="h-10 w-10 text-text-muted" />}
            emptyTitle="برنامه غذایی ثبت نشده است"
            emptyDescription={`${fullName} هنوز برنامه غذایی ننوشته است.`}
            getMeta={(plan) => durationLabel(plan.duration)}
          />
        </Card>
      )}
    </div>
  );
}

function PlanList({
  items,
  hrefBase,
  icon,
  emptyTitle,
  emptyDescription,
  getMeta,
}) {
  if (!items?.length) {
    return (
      <EmptyState
        icon={icon}
        title={emptyTitle}
        description={emptyDescription}
      />
    );
  }

  return (
    <ul className="divide-y divide-border overflow-hidden rounded-xl border border-border">
      {items.map((plan) => (
        <li key={plan.id}>
          <Link
            href={`${hrefBase}/${plan.id}`}
            className="flex items-center justify-between gap-3 px-4 py-3 transition hover:bg-surface-muted/50"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-extrabold text-text">
                {plan.title}
              </div>

              {getMeta(plan) && (
                <div className="mt-0.5 truncate text-xs text-text-muted">
                  {getMeta(plan)}
                </div>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {!plan.isActive && (
                <Badge variant="neutral">غیرفعال</Badge>
              )}
              <ChevronLeft className="h-4 w-4 text-text-muted" />
            </div>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function Info({ label, value, ltr = false }) {
  return (
    <div className="rounded-xl border border-border/50 bg-surface-muted/30 p-3">
      <div className="mb-1 text-xs font-bold text-text-muted">
        {label}
      </div>

      <div
        dir={ltr ? "ltr" : undefined}
        className="text-sm font-extrabold text-text"
      >
        {value || "—"}
      </div>
    </div>
  );
}
