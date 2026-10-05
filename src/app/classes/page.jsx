"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Search,
  X,
  ChevronRight,
  ChevronLeft,
  GraduationCap,
  Plus,
  Users,
  Eye,
  Power,
  Archive,
  CheckCircle2
} from "lucide-react";
import { toPersianDigits } from "@/lib/formatters";
import { CLASS_TYPE_LABELS, getClassCapacityText } from "@/lib/classConstants";
import {
  Card,
  SectionHeader,
  Button,
  Badge,
  Alert,
  EmptyState
} from "@/components/ui";
import ScheduleOverview from "@/components/classes/ScheduleOverview";

const PAGE_SIZE = 20;
const SEARCH_DEBOUNCE_MS = 400;

export default function ClassesPage() {
  const [classes, setClasses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");

  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [showArchived, setShowArchived] = useState(false);

  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  // جستجو سمت سرور با دی‌بانس
  useEffect(() => {
    const timer = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, SEARCH_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [searchInput]);

  async function fetchClasses() {
    const params = new URLSearchParams({
      archived: String(showArchived),
      page: String(page),
      pageSize: String(PAGE_SIZE),
    });

    if (search) {
      params.set("search", search);
    }

    const response = await fetch(`/api/classes?${params.toString()}`, {
      cache: "no-store",
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "خطا در دریافت کلاس‌ها");
    }

    return data;
  }

  useEffect(() => {
    let active = true;

    async function loadClasses() {
      setLoading(true);
      try {
        const data = await fetchClasses();
        if (!active) return;

        setClasses(Array.isArray(data.items) ? data.items : []);
        setTotal(data.total || 0);
        setTotalPages(data.totalPages || 1);
        setMessage("");
      } catch (error) {
        if (!active) return;
        setClasses([]);
        setTotal(0);
        setTotalPages(1);
        setMessage(error?.message || "خطا در دریافت کلاس‌ها");
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    loadClasses();

    return () => {
      active = false;
    };
  }, [showArchived, search, page]);

  async function handleToggleClass(classId, currentlyActive) {
    const action = currentlyActive ? "غیرفعال کردن" : "فعال کردن";
    const targetClass = classes.find((item) => item.id === classId);

    if (currentlyActive && targetClass && targetClass.hasActiveTuition) {
      setMessage(
        "امکان غیرفعال کردن این کلاس وجود ندارد؛ حداقل یک شاگرد دوره فعال دارد."
      );
      return;
    }

    const confirmed = window.confirm(
      currentlyActive
        ? "این کلاس غیرفعال می‌شود و دیگر در کلاس‌های فعال نمایش داده نمی‌شود. ادامه می‌دهید؟"
        : "این کلاس دوباره فعال می‌شود. ادامه می‌دهید؟"
    );

    if (!confirmed) return;

    try {
      const response = await fetch(`/api/classes/${classId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          isActive: !currentlyActive,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || `خطا در ${action} کلاس`);
      }

      setMessage(
        currentlyActive
          ? "کلاس با موفقیت غیرفعال شد."
          : "کلاس با موفقیت فعال شد."
      );

      const refreshedData = await fetchClasses();
      setClasses(Array.isArray(refreshedData.items) ? refreshedData.items : []);
      setTotal(refreshedData.total || 0);
      setTotalPages(refreshedData.totalPages || 1);
    } catch (error) {
      setMessage(error?.message || "خطا در تغییر وضعیت کلاس");
    }
  }

  return (
    <div
      dir="rtl"
      className="min-h-screen bg-background px-4 py-5 text-foreground sm:px-6 lg:px-8"
    >
      <div className="mx-auto w-full max-w-7xl space-y-6">
        {/* ۱. سربرگ اصلی صفحه */}
        <SectionHeader
          eyebrow="CLASSES"
          title="مدیریت کلاس‌ها"
          description="برنامه‌ریزی و مدیریت دوره‌های خصوصی، نیمه‌خصوصی و گروهی باشگاه."
        />

        {/* ۲. کارت ثبت کلاس جدید با دیزاین گرادیانی */}
        <Card className="border-primary-100 bg-gradient-to-l from-primary-50 via-white to-white p-4 sm:p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <SectionHeader
              icon={<GraduationCap size={18} />}
              eyebrow="دوره جدید"
              title="تعریف کلاس جدید"
              description="برای تعریف کلاس ورزشی جدید و اختصاص مربی اقدام نمایید."
              className="mb-0"
            />

            <Button href="/classes/new" icon={<Plus size={18} />}>
              افزودن کلاس جدید
            </Button>
          </div>
        </Card>

        {/* وضعیت برنامه باشگاه: ظرفیت و شلوغی هفته، قبل از ساخت کلاس یا برنامه‌ی جدید */}
        <ScheduleOverview refreshToken={classes} />

        {/* ۳. نوار جستجو و تاگل کلاس‌های فعال/سابق */}
        <Card className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* باکس ورودی جستجو */}
            <div className="relative flex-1">
              <Search
                size={18}
                className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-text-muted"
              />
              <input
                type="text"
                value={searchInput}
                onChange={(event) => setSearchInput(event.target.value)}
                placeholder="جست‌وجوی کلاس یا نام مربی..."
                className="h-11 w-full rounded-xl border border-border bg-surface px-10 text-sm outline-none transition focus:border-primary-500"
              />
              {searchInput && (
                <button
                  type="button"
                  onClick={() => setSearchInput("")}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-foreground"
                >
                  <X size={16} />
                </button>
              )}
            </div>

            {/* سوییچ فیلتر فعال / آرشیو */}
            <div className="flex items-center gap-1 rounded-xl bg-surface-muted/60 p-1 border border-border/60">
              <button
                type="button"
                onClick={() => {
                  if (showArchived) {
                    setShowArchived(false);
                    setPage(1);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                  !showArchived
                    ? "bg-white text-primary-900 shadow-xs border border-border/40"
                    : "text-text-muted hover:text-foreground"
                }`}
              >
                <CheckCircle2 size={14} />
                <span>کلاس‌های فعال</span>
              </button>

              <button
                type="button"
                onClick={() => {
                  if (!showArchived) {
                    setShowArchived(true);
                    setPage(1);
                  }
                }}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-bold transition-all ${
                  showArchived
                    ? "bg-white text-primary-900 shadow-xs border border-border/40"
                    : "text-text-muted hover:text-foreground"
                }`}
              >
                <Archive size={14} />
                <span>کلاس‌های سابق (آرشیو)</span>
              </button>
            </div>
          </div>

          <div className="mt-3 flex items-center justify-between text-xs text-text-muted">
            <span>
              {search
                ? `${toPersianDigits(total)} نتیجه برای «${search}»`
                : `مجموع: ${toPersianDigits(total)} ${
                    showArchived ? "کلاس آرشیوشده" : "کلاس فعال"
                  }`}
            </span>
          </div>
        </Card>

        {/* ۴. نمایش پیام‌ها یا خطاها */}
        {message && (
          <Alert variant="info" className="text-xs">
            {message}
          </Alert>
        )}

        {/* ۵. جدول کلاس‌ها / لودینگ / دیتای خالی */}
        {loading ? (
          <Card className="p-8 text-center text-sm font-medium text-text-muted animate-pulse">
            در حال دریافت اطلاعات کلاس‌ها...
          </Card>
        ) : classes.length === 0 ? (
          <EmptyState
            icon={<GraduationCap size={32} className="text-premium" />}
            title={
              search
                ? "نتیجه‌ای یافت نشد"
                : showArchived
                ? "هیچ کلاسی در آرشیو ثبت نشده است"
                : "هنوز کلاسی ثبت نشده است"
            }
            description={
              search
                ? "کلاس یا مربی دیگری را جستجو کنید."
                : "با ثبت اولین کلاس ورزشی، می‌توانید شاگردان را ثبت‌نام کنید."
            }
            action={
              !showArchived && !search ? (
                <Button href="/classes/new" icon={<Plus size={16} />}>
                  تعریف اولین کلاس
                </Button>
              ) : null
            }
          />
        ) : (
          <Card className="overflow-hidden p-0 border border-border">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-right text-sm">
                <thead>
                  <tr className="border-b border-border bg-surface-muted/40 text-xs font-bold text-text-muted">
                    <th className="py-3.5 pr-4 pl-2">ردیف</th>
                    <th className="px-4 py-3.5">عنوان کلاس</th>
                    <th className="px-4 py-3.5">مربی</th>
                    <th className="px-4 py-3.5">نوع کلاس</th>
                    <th className="px-4 py-3.5 text-center">شاگردان</th>
                    <th className="px-4 py-3.5 text-center">ظرفیت</th>
                    <th className="py-3.5 pl-4 pr-2 text-center">عملیات</th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-border/60 text-foreground">
                  {classes.map((item, index) => {
                    const coachName = item.coach
                      ? `${item.coach.firstname || ""} ${
                          item.coach.lastname || ""
                        }`.trim() || "بدون مربی"
                      : "بدون مربی";

                    const memberCount = item._count?.enrollments || 0;

                    return (
                      <tr
                        key={item.id}
                        className="transition-colors hover:bg-surface-muted/30"
                      >
                        <td className="py-3.5 pr-4 pl-2 text-xs font-medium text-text-muted">
                          {toPersianDigits((page - 1) * PAGE_SIZE + index + 1)}
                        </td>

                        <td className="px-4 py-3.5 font-bold text-foreground">
                          <Link
                            href={`/classes/${item.id}`}
                            className="transition hover:text-primary-800"
                          >
                            {item.title}
                          </Link>
                        </td>

                        <td className="px-4 py-3.5 text-sm text-text-muted">
                          {coachName}
                        </td>

                        <td className="px-4 py-3.5">
                          <Badge variant="neutral">
                            {CLASS_TYPE_LABELS[item.type] || item.type || "-"}
                          </Badge>
                        </td>

                        <td className="px-4 py-3.5 text-center">
                          <span className="inline-flex min-w-[28px] items-center justify-center rounded-lg bg-surface-muted px-2 py-0.5 text-xs font-bold text-foreground">
                            {toPersianDigits(memberCount)}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-center text-xs text-text-muted">
                          {getClassCapacityText(item.type)}
                        </td>

                        <td className="py-3.5 pl-4 pr-2 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <Link
                              href={`/classes/${item.id}`}
                              className="inline-flex items-center gap-1 rounded-lg border border-border bg-white px-2.5 py-1.5 text-xs font-semibold text-foreground transition hover:border-primary-300 hover:text-primary-900"
                            >
                              <Eye size={13} />
                              <span>مشاهده</span>
                            </Link>

                            <button
                              type="button"
                              onClick={() =>
                                handleToggleClass(item.id, item.isActive)
                              }
                              disabled={item.isActive && item.hasActiveTuition}
                              title={
                                item.isActive && item.hasActiveTuition
                                  ? "به علت داشتن دوره فعال امکان غیرفعال‌سازی نیست"
                                  : ""
                              }
                              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                                item.isActive
                                  ? item.hasActiveTuition
                                    ? "cursor-not-allowed opacity-40 text-text-muted bg-surface-muted"
                                    : "border border-red-200 bg-red-50/60 text-red-700 hover:bg-red-100"
                                  : "border border-emerald-200 bg-emerald-50/60 text-emerald-700 hover:bg-emerald-100"
                              }`}
                            >
                              <Power size={13} />
                              <span>
                                {item.isActive ? "غیرفعال" : "فعال‌سازی"}
                              </span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* صفحه‌بندی (Pagination) */}
            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-border px-4 py-3 bg-surface">
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={page <= 1}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-bold text-foreground transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight size={14} />
                  <span>قبلی</span>
                </button>

                <span className="text-xs text-text-muted">
                  صفحه{" "}
                  <strong className="text-foreground">
                    {toPersianDigits(page)}
                  </strong>{" "}
                  از{" "}
                  <strong className="text-foreground">
                    {toPersianDigits(totalPages)}
                  </strong>
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setPage((value) => Math.min(totalPages, value + 1))
                  }
                  disabled={page >= totalPages}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-3 py-1.5 text-xs font-bold text-foreground transition hover:bg-surface-muted disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span>بعدی</span>
                  <ChevronLeft size={14} />
                </button>
              </div>
            )}
          </Card>
        )}
      </div>
    </div>
  );
}
