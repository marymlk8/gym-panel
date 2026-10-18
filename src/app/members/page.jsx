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
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--border-soft)",
      }}
      className="
        group relative flex min-h-[215px] flex-col justify-between
        overflow-hidden rounded-2xl
        border
        p-5
        transition-all duration-300
        hover:-translate-y-1
        hover:border-primary-400
        hover:shadow-lg
        focus:outline-none
        focus:ring-2
        focus:ring-primary-400
      "
    >
      <div
        className={`absolute inset-x-0 top-0 h-1 ${
          isActive ? "bg-emerald-500" : "bg-neutral-400/40"
        }`}
      />

      <div>
        <div className="flex items-start justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div
              style={{
                backgroundColor: "var(--surface-muted)",
                color: "var(--primary-800)",
              }}
              className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl text-lg font-extrabold transition-all duration-300 group-hover:scale-105"
            >
              {member.firstname ? member.firstname.charAt(0) : "؟"}

              <span
                className={`absolute -bottom-1 -left-1 h-3.5 w-3.5 rounded-full border-2 border-surface ${
                  isActive ? "bg-emerald-500" : "bg-neutral-400"
                }`}
              />
            </div>

            <div className="min-w-0">
              <h3
                style={{ color: "var(--foreground)" }}
                className="truncate text-base font-extrabold sm:text-lg"
              >
                {member.firstname} {member.lastname}
              </h3>

              <p
                style={{ color: "var(--text-muted)" }}
                className="mt-1 text-xs font-medium"
              >
                شناسه شاگرد:{" "}
                <span
                  style={{ color: "var(--text-secondary)" }}
                  className="font-bold"
                >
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
              isActive ? "bg-emerald-500" : "bg-neutral-400"
            }`}
          />

          <span
            style={{ color: "var(--text-secondary)" }}
            className="text-xs font-bold"
          >
            پرونده شاگرد
          </span>

          <span style={{ color: "var(--text-muted)" }} className="text-xs">
            •
          </span>

          <span
            style={{ color: "var(--text-muted)" }}
            className="text-xs font-medium"
          >
            مشاهده اطلاعات
          </span>
        </div>
      </div>

      <div
        style={{ borderColor: "var(--border-soft)" }}
        className="mt-5 flex items-center justify-end border-t pt-4"
      >
        <div
          style={{
            backgroundColor: "var(--surface-muted)",
            color: "var(--foreground)",
          }}
          className="
            flex h-10 items-center gap-2 rounded-xl
            px-3.5
            text-xs font-bold
            transition-all duration-300
            group-hover:opacity-85
          "
        >
          <Eye size={16} strokeWidth={2.2} />

          <span>مشاهده پرونده</span>

          <ArrowLeft
            size={14}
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
      style={{
        backgroundColor: "var(--background)",
        color: "var(--foreground)",
      }}
      className="min-h-screen px-4 py-5 sm:px-6 lg:px-8"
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
        <Card>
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
          <div
            style={{ borderColor: "var(--border-soft)" }}
            className="flex flex-col gap-4 border-b pb-5 sm:flex-row sm:items-center sm:justify-between"
          >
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
            <div
              style={{ borderColor: "var(--border-soft)" }}
              className="mt-6 border-t pt-5"
            >
              <Pagination
                page={safePage}
                totalPages={totalPages}
                basePath="/members"
              />

              <p
                style={{ color: "var(--text-muted)" }}
                className="mt-3 text-center text-xs font-medium"
              >
                صفحه {formatPersianNumber(safePage)} از{" "}
                {formatPersianNumber(totalPages)}
              </p>
            </div>
          )}

          {members.length === 0 && (
            <div
              style={{
                backgroundColor: "var(--surface-muted)",
                borderColor: "var(--border-soft)",
              }}
              className="
                mt-6 flex flex-col items-center
                rounded-2xl border border-dashed
                px-6 py-14 text-center
              "
            >
              <div
                style={{
                  backgroundColor: "var(--surface)",
                  color: "var(--primary-800)",
                }}
                className="
                  flex h-16 w-16 items-center
                  justify-center rounded-2xl
                "
              >
                <Users size={28} strokeWidth={1.8} />
              </div>

              <h3
                style={{ color: "var(--foreground)" }}
                className="mt-5 text-lg font-extrabold"
              >
                هنوز شاگرد ثبت نشده است
              </h3>

              <p
                style={{ color: "var(--text-muted)" }}
                className="mt-2 text-sm font-medium"
              >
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
