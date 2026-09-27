"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Search, X, ChevronRight, ChevronLeft } from "lucide-react";
import { toPersianDigits } from "@/lib/formatters";
import { CLASS_TYPE_LABELS, getClassCapacityText } from "@/lib/classConstants";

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

  // جستجو سمت سرور انجام می‌شود؛ برای اینکه با هر حرف تایپ‌شده
  // درخواست جدید نره سرور، یک debounce ساده اعمال شده.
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

setClasses(
  Array.isArray(refreshedData.items) ? refreshedData.items : []
);
setTotal(refreshedData.total || 0);
setTotalPages(refreshedData.totalPages || 1);
    } catch (error) {
      setMessage(error?.message || "خطا در تغییر وضعیت کلاس");
    }
  }

  return (
    <main dir="rtl" className="container mx-auto max-w-6xl p-6">
      <div className="rounded-xl border border-neutral-100 bg-white p-6 shadow-sm">
        {/* Header */}
        <div className="mb-6 flex flex-col gap-4 border-b border-neutral-100 pb-6 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-neutral-800">
              مدیریت کلاس‌ها
            </h1>

            <p className="mt-1 text-sm text-neutral-500">
              مدیریت کلاس‌های خصوصی، نیمه‌خصوصی و گروهی
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => {
  setShowArchived((value) => !value);
  setPage(1);
}}
              className="rounded-lg border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50"
            >
              {showArchived ? "کلاس‌های فعال" : "کلاس‌های سابق"}
            </button>

            <Link
              href="/classes/new"
              className="rounded-lg bg-info-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-info-700"
            >
              افزودن کلاس جدید +
            </Link>

            <Link
              href="/"
              className="rounded-lg bg-neutral-100 px-4 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-200"
            >
              صفحه اصلی
            </Link>
          </div>
        </div>

        {message && (
          <div className="mb-6 rounded-lg bg-info-50 p-4 text-sm text-info-700">
            {message}
          </div>
        )}

        {/* Search */}
        <div className="mb-6">
          <div className="relative">
            <Search
              size={20}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-neutral-400"
            />

            <input
              type="text"
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="جستجوی کلاس یا نام مربی..."
              className="w-full rounded-lg border border-neutral-200 py-3 pl-11 pr-11 text-sm outline-none transition focus:border-info-500 focus:ring-2 focus:ring-info-100"
            />

            {searchInput && (
              <button
                type="button"
                onClick={() => setSearchInput("")}
                className="absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600"
                aria-label="پاک کردن جستجو"
              >
                <X size={18} />
              </button>
            )}
          </div>

          <div className="mt-2 text-xs text-neutral-500">
            {search
              ? `${toPersianDigits(total)} نتیجه برای «${search}»`
              : `${toPersianDigits(total)} ${
                  showArchived ? "کلاس آرشیوشده" : "کلاس فعال"
                }`}
          </div>
        </div>

        {/* Loading */}
        {loading && (
          <div className="py-12 text-center font-medium text-neutral-500">
            در حال دریافت اطلاعات...
          </div>
        )}

        {/* Empty */}
        {!loading && classes.length === 0 && (
          <div className="py-12 text-center text-neutral-500">
            {search
              ? "نتیجه‌ای پیدا نشد."
              : showArchived
              ? "کلاس آرشیوشده‌ای وجود ندارد."
              : "هنوز کلاسی ثبت نشده است."}
          </div>
        )}

        {/* Table */}
        {!loading && classes.length > 0 && (
          <>
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-right">
                <thead>
                  <tr className="border-b border-neutral-100 bg-neutral-50 text-sm text-neutral-600">
                    <th className="px-4 py-3 font-semibold">ردیف</th>
                    <th className="px-4 py-3 font-semibold">عنوان کلاس</th>
                    <th className="px-4 py-3 font-semibold">مربی</th>
                    <th className="px-4 py-3 font-semibold">نوع</th>
                    <th className="px-4 py-3 text-center font-semibold">
                      شاگرد
                    </th>
                    <th className="px-4 py-3 text-center font-semibold">
                      ظرفیت
                    </th>
                    <th className="px-4 py-3 text-center font-semibold">
                      عملیات
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-neutral-100 text-sm text-neutral-700">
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
                        className="transition hover:bg-neutral-50/50"
                      >
                        <td className="px-4 py-3.5">
                          {toPersianDigits((page - 1) * PAGE_SIZE + index + 1)}
                        </td>

                        <td className="px-4 py-3.5 font-medium text-neutral-900">
                          {item.title}
                        </td>

                        <td className="px-4 py-3.5">{coachName}</td>

                        <td className="px-4 py-3.5">
                          <span className="rounded-full bg-neutral-100 px-3 py-1 text-xs font-medium">
                            {CLASS_TYPE_LABELS[item.type] || item.type || "-"}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-center">
                          <span className="inline-flex min-w-8 items-center justify-center rounded-full bg-neutral-100 px-2.5 py-0.5 text-xs font-medium text-neutral-800">
                            {toPersianDigits(memberCount)}
                          </span>
                        </td>

                        <td className="px-4 py-3.5 text-center text-xs text-neutral-500">
                          {getClassCapacityText(item.type)}
                        </td>

                        <td className="px-4 py-3.5 text-center">
                          <div className="flex items-center justify-center gap-3">
                            <Link
                              href={`/classes/${item.id}`}
                              className="text-xs font-medium text-info-600 transition hover:text-info-700"
                            >
                              مشاهده
                            </Link>

                            <button
                              type="button"
                              onClick={() =>
                                handleToggleClass(item.id, item.isActive)
                              }
                              disabled={item.isActive && item.hasActiveTuition}
                              className={
                                "text-xs font-medium transition " +
                                (item.isActive
                                  ? item.hasActiveTuition
                                    ? "cursor-not-allowed text-neutral-400"
                                    : "text-danger-800 hover:text-danger-600"
                                  : "text-danger-700 hover:text-danger-500")
                              }
                            >
                              {item.isActive ? "غیرفعال کردن" : "فعال کردن"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div className="mt-6 flex items-center justify-between border-t border-neutral-100 pt-4">
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={page <= 1}
                  className="flex items-center gap-1 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronRight size={16} />
                  قبلی
                </button>

                <span className="text-sm text-neutral-500">
                  صفحه {toPersianDigits(page)} از {toPersianDigits(totalPages)}
                </span>

                <button
                  type="button"
                  onClick={() =>
                    setPage((value) => Math.min(totalPages, value + 1))
                  }
                  disabled={page >= totalPages}
                  className="flex items-center gap-1 rounded-lg border border-neutral-200 px-3 py-2 text-sm font-medium text-neutral-700 transition hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  بعدی
                  <ChevronLeft size={16} />
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </main>
  );
}
