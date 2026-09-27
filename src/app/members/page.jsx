
import Link from "next/link";
import {
  Eye,
  ArrowLeft,
  Users,
  UserPlus,
  Search,
} from "lucide-react";

import Pagination from "@/components/ui/Pagination";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import SectionHeader from "@/components/ui/SectionHeader";
import Badge from "@/components/ui/badge";

import prisma from "../../lib/prisma";
import MemberSearchForm from "./search/MemberSearchForm";
import { formatPersianNumber } from "@/lib/formatters";

function getMemberStatus(member) {
  if (!member.enrollments || member.enrollments.length === 0) {
    return false;
  }

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  return member.enrollments.some((enrollment) => {
    const activePeriod = member.tuitionPeriods?.find(
      (period) =>
        period.classId === enrollment.classId &&
        period.isActive
    );

    if (!activePeriod) {
      return false;
    }

    const endDate = new Date(activePeriod.endDate);
    endDate.setHours(0, 0, 0, 0);

    if (endDate < today) {
      return false;
    }

    const totalSessions = activePeriod.totalSessions || 12;
    const usedSessions = activePeriod.usedSessions || 0;

    return usedSessions < totalSessions;
  });
}

function MemberCard({ member }) {
  const isActive = getMemberStatus(member);

  return (
    <Link
      href={`/members/${member.id}`}
      className="
        group relative flex min-h-[215px] flex-col justify-between
        overflow-hidden rounded-[24px]
        border border-border
        bg-white p-5
        transition-all duration-300
        hover:-translate-y-1
        hover:border-primary-200
        hover:shadow-[0_18px_45px_rgba(6,59,46,0.10)]
        focus:outline-none
        focus:ring-4
        focus:ring-primary-100
      "
    >
      <div
        className={`absolute inset-x-0 top-0 h-1 ${
          isActive ? "bg-success-500" : "bg-neutral-200"
        }`}
      />

      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="relative flex h-13 w-13 shrink-0 items-center justify-center rounded-2xl bg-primary-50 text-lg font-black text-primary-800 transition-all duration-300 group-hover:bg-primary-800 group-hover:text-white">
              {member.firstname
                ? member.firstname.charAt(0)
                : "؟"}

              <span
                className={`absolute -bottom-1 -left-1 h-3 w-3 rounded-full border-2 border-white ${
                  isActive
                    ? "bg-success-500"
                    : "bg-neutral-300"
                }`}
              />
            </div>

            <div className="min-w-0">
              <h3 className="truncate text-base font-black text-foreground sm:text-lg">
                {member.firstname} {member.lastname}
              </h3>

              <p className="mt-1 text-xs font-medium text-muted">
                شناسه شاگرد:{" "}
                <span className="font-bold text-secondary">
                  {formatPersianNumber(member.id)}
                </span>
              </p>
            </div>
          </div>

          <Badge variant={isActive ? "success" : "neutral"}>
            {isActive ? "فعال" : "غیرفعال"}
          </Badge>
        </div>

        <div className="mt-6 flex items-center gap-2">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              isActive
                ? "bg-success-500"
                : "bg-neutral-300"
            }`}
          />

          <span className="text-xs font-bold text-secondary">
            پرونده شاگرد
          </span>

          <span className="text-xs text-subtle">•</span>

          <span className="text-xs font-medium text-muted">
            مشاهده اطلاعات
          </span>
        </div>
      </div>

      <div className="mt-5 flex items-center justify-end border-t border-border-soft pt-4">
        <div
          className="
            flex h-10 items-center gap-2 rounded-xl
            bg-surface-muted px-3.5
            text-xs font-bold text-secondary
            transition-all duration-300
            group-hover:bg-primary-800
            group-hover:text-white
          "
        >
          <Eye size={17} strokeWidth={2.2} />

          <span>مشاهده پرونده</span>

          <ArrowLeft
            size={15}
            strokeWidth={2.3}
            className="transition-transform duration-300 group-hover:-translate-x-1"
          />
        </div>
      </div>
    </Link>
  );
}

export default async function MemberPage({ searchParams }) {
  const resolvedSearchParams = await searchParams;

  const rawPage = Number(resolvedSearchParams?.page || 1);
  const page =
    Number.isInteger(rawPage) && rawPage > 0
      ? rawPage
      : 1;

  const pageSize = 12;

  const totalMembers = await prisma.member.count();

  const totalPages = Math.max(
    1,
    Math.ceil(totalMembers / pageSize)
  );

  const safePage = Math.min(page, totalPages);

  const members = await prisma.member.findMany({
    include: {
      enrollments: true,
      tuitionPeriods: true,
    },
    orderBy: {
      id: "desc",
    },
    take: pageSize,
    skip: (safePage - 1) * pageSize,
  });

  return (
    <div
      dir="rtl"
      className="
        min-h-screen
        bg-background
        px-4 py-5
        text-foreground
        sm:px-6
        lg:px-8
      "
    >
      <div className="mx-auto w-full max-w-7xl space-y-6">

        {/* Search */}
        <Card>
          <SectionHeader
            icon={<Search size={17} />}
            eyebrow="جستجو"
            title="جستجوی شاگرد"
            description="نام، کدملی یا شناسه شاگرد را جستجو کنید."
          />

          <MemberSearchForm />
        </Card>

        {/* Add Member */}
        <Card
          className="
            border-primary-100
            bg-gradient-to-l
            from-primary-50
            via-white
            to-white
          "
        >
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <SectionHeader
              icon={<UserPlus size={17} />}
              eyebrow="پرونده جدید"
              title="ثبت شاگرد جدید"
              description="برای ایجاد پرونده شاگرد جدید اقدام کنید."
              className="mb-0"
            />

            <Button
              asChild
              href="/members/new"
              icon={<UserPlus size={17} />}
            >
              افزودن شاگرد
            </Button>
          </div>
        </Card>

        {/* Members */}
        <Card>
          <div className="flex flex-col gap-4 border-b border-border-soft pb-5 sm:flex-row sm:items-center sm:justify-between">
            <SectionHeader
              icon={<Users size={17} />}
              eyebrow="مدیریت پرونده‌ها"
              title="لیست شاگردان"
              description="مشاهده و مدیریت پرونده شاگردان باشگاه"
              className="mb-0"
            />

            <div className="flex items-center gap-2">
              <Badge variant="primary">
                {formatPersianNumber(totalMembers)} شاگرد
              </Badge>

              <Badge
                variant="neutral"
                className="hidden sm:inline-flex"
              >
                صفحه {formatPersianNumber(safePage)} از{" "}
                {formatPersianNumber(totalPages)}
              </Badge>
            </div>
          </div>

          {members.length > 0 && (
            <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {members.map((member) => (
                <MemberCard
                  key={member.id}
                  member={member}
                />
              ))}
            </div>
          )}

          {members.length > 0 && (
            <div className="mt-6 border-t border-border-soft pt-5">
              <Pagination
                page={safePage}
                totalPages={totalPages}
                basePath="/members"
              />

              <p className="mt-3 text-center text-xs font-medium text-muted">
                صفحه {formatPersianNumber(safePage)} از{" "}
                {formatPersianNumber(totalPages)}
              </p>
            </div>
          )}

          {members.length === 0 && (
            <div
              className="
                mt-6 flex flex-col items-center
                rounded-2xl border border-dashed
                border-border-strong
                bg-surface-muted
                px-6 py-14 text-center
              "
            >
              <div
                className="
                  flex h-16 w-16 items-center
                  justify-center rounded-2xl
                  bg-primary-50
                  text-primary-800
                "
              >
                <Users size={28} strokeWidth={1.8} />
              </div>

              <h3 className="mt-5 text-lg font-black text-foreground">
                هنوز شاگرد ثبت نشده است
              </h3>

              <p className="mt-2 text-sm font-medium text-muted">
                برای شروع، اولین شاگرد باشگاه را ثبت کنید.
              </p>

              <Button
                asChild
                href="/members/new"
                icon={<UserPlus size={17} />}
                className="mt-6"
              >
                افزودن اولین شاگرد
              </Button>
            </div>
          )}
        </Card>

        {/* Back */}
        <div className="flex justify-start">
          <Button
            asChild
            href="/"
            variant="ghost"
            icon={<ArrowLeft size={17} />}
          >
            بازگشت به صفحه اصلی
          </Button>
        </div>

      </div>
    </div>
  );
}
