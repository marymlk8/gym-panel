
"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Eye,
  Pencil,
  Plus,
  Printer,
  RotateCcw,
  Search,
  Trash2,
  UserCheck,
  UserPlus,
  UtensilsCrossed,
  X,
} from "lucide-react";
import { durationLabel } from "@/lib/nutrition/nutritionPlan";
import { formatPersianNumber } from "@/lib/formatters";
import { VisibilityBadge } from "@/components/plans/PlanVisibility";
import {
  Alert,
  Badge,
  Button,
  Card,
  Input,
} from "@/components/ui";

const STATUS_FILTERS = [
  { value: "true", label: "فعال" },
  { value: "false", label: "غیرفعال" },
  { value: "", label: "همه وضعیت‌ها" },
];

const SCOPE_FILTERS = [
  { value: "", label: "همه برنامه‌ها" },
  { value: "mine", label: "برنامه‌های من" },
  { value: "public", label: "عمومی" },
];

export default function NutritionPlansPage() {
  const [plans, setPlans] = useState([]);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState("true");
  const [scope, setScope] = useState("");
  const [loading, setLoading] = useState(true);
  const [deletingId, setDeletingId] = useState(null);
  const [error, setError] = useState("");

  /*
   * اگر صفحه از پرونده‌ی شاگرد باز شده باشد،
   * memberId را از URL می‌خوانیم و برای لینک اختصاص نگه می‌داریم.
   *
   * این مقدار state نیست؛ بنابراین نیازی به setState داخل effect نداریم.
   */
  const assignQuery = useMemo(() => {
    if (typeof window === "undefined") {
      return "";
    }

    const id = Number(
      new URLSearchParams(window.location.search).get("memberId")
    );

    return Number.isInteger(id) && id > 0
      ? `?memberId=${id}`
      : "";
  }, []);

  /*
   * memberId فعلی را برای درخواست API نیز استخراج می‌کنیم.
   */
  const memberId = useMemo(() => {
    if (typeof window === "undefined") {
      return null;
    }

    const id = Number(
      new URLSearchParams(window.location.search).get("memberId")
    );

    return Number.isInteger(id) && id > 0 ? id : null;
  }, []);

  /*
   * دریافت برنامه‌ها
   *
   * useCallback باعث می‌شود reference تابع بین renderها
   * بی‌دلیل تغییر نکند و بتوانیم آن را به‌درستی در dependency
   * مربوط به useEffect قرار دهیم.
   */
  const loadPlans = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const params = new URLSearchParams();

      if (search.trim()) {
        params.set("search", search.trim());
      }

      if (active) {
        params.set("active", active);
      }

      if (memberId) {
        params.set("forMember", String(memberId));
      }

      const queryString = params.toString();

      const res = await fetch(
        `/api/nutrition-plans${queryString ? `?${queryString}` : ""}`,
        {
          cache: "no-store",
        }
      );

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(
          data?.error || "دریافت برنامه‌ها با خطا مواجه شد."
        );
      }

      setPlans(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(
        err?.message || "خطا در برقراری ارتباط با سرور."
      );
      setPlans([]);
    } finally {
      setLoading(false);
    }
  }, [active, memberId, search]);

  /*
   * بارگذاری با دیبانس هنگام جستجو یا تغییر وضعیت
   */
  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPlans();
    }, 300);

    return () => {
      clearTimeout(timer);
    };
  }, [loadPlans]);

  async function removePlan(id, title) {
    const confirmed = window.confirm(
      `آیا از حذف برنامه غذایی «${title}» مطمئن هستید؟ (برنامه‌ی شاگردانی که قبلاً این قالب را گرفته‌اند تغییری نمی‌کند.)`
    );

    if (!confirmed) {
      return;
    }

    setDeletingId(id);
    setError("");

    try {
      const res = await fetch(`/api/nutrition-plans/${id}`, {
        method: "DELETE",
      });

      const data = await res.json().catch(() => null);

      if (!res.ok) {
        throw new Error(
          data?.error || "حذف برنامه با خطا مواجه شد."
        );
      }

      setPlans((prev) =>
        prev.filter(
          (plan) => Number(plan.id) !== Number(id)
        )
      );
    } catch (err) {
      setError(
        err?.message || "خطا در حذف برنامه غذایی."
      );
    } finally {
      setDeletingId(null);
    }
  }

  const hasFilterActive = Boolean(
    search.trim() ||
      active !== "true" ||
      scope
  );

  function resetFilters() {
    setSearch("");
    setActive("true");
    setScope("");
  }

  /*
   * فیلتر «برنامه‌های من / عمومی» سمت کلاینت؛
   * سرور همه‌ی برنامه‌های قابل‌دیدن را می‌دهد.
   */
  const visiblePlans = useMemo(() => {
    return plans.filter((plan) => {
      if (scope === "mine") {
        return plan.isOwner;
      }

      if (scope === "public") {
        return plan.visibility === "PUBLIC";
      }

      return true;
    });
  }, [plans, scope]);

  return (
    <main
      dir="rtl"
      className="min-h-screen bg-background px-4 py-6 text-foreground sm:px-6 lg:px-8"
    >
      <div className="mx-auto max-w-7xl space-y-6">
        {/* ۱. هدر یکپارچه صفحه */}
        <Card className="p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-primary-100 text-primary-900">
                  <UtensilsCrossed size={16} />
                </span>

                <span className="text-xs font-bold uppercase tracking-wide text-primary-900">
                  مدیریت تغذیه و رژیم
                </span>
              </div>

              <h1 className="text-2xl font-black text-foreground">
                برنامه‌های غذایی
              </h1>

              <p className="mt-1 text-xs text-text-muted">
                قالب‌های جامع رژیم‌های غذایی جهت ارزیابی، چاپ و اختصاص به شاگردان باشگاه.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <Button
                variant="outline"
                href="/nutrition-foods"
                className="text-xs"
              >
                بانک مواد غذایی
              </Button>

              <Button
                variant="primary"
                href="/nutrition-plans/new"
                icon={<Plus size={16} />}
                className="text-xs"
              >
                برنامه غذایی جدید
              </Button>
            </div>
          </div>
        </Card>

        {/* ۲. فیلتر و جستجو */}
        <Card className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            {/* باکس جستجو */}
            <div className="relative flex-1">
              <Search
                size={17}
                className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted"
              />

              <Input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="جستجو بر اساس عنوان رژیم، مربی یا هدف..."
                className="pr-10"
              />

              {search && (
                <button
                  type="button"
                  onClick={() => setSearch("")}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-text-muted transition hover:text-red-500"
                  aria-label="پاک کردن متن جستجو"
                >
                  <X size={15} />
                </button>
              )}
            </div>

            {/* انتخاب وضعیت */}
            <div className="flex flex-wrap items-center gap-1.5">
              {STATUS_FILTERS.map((item) => {
                const isSelected = active === item.value;

                return (
                  <button
                    key={item.value}
                    type="button"
                    onClick={() => setActive(item.value)}
                    className={`h-10 rounded-xl border border-border px-3.5 text-xs font-bold transition ${
                      isSelected
                        ? "bg-primary-900 text-white shadow-xs"
                        : "bg-surface text-text-muted hover:border-border hover:bg-surface-muted"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}

              <span
                className="mx-1 hidden h-6 w-px bg-border sm:inline-block"
                aria-hidden="true"
              />

              {SCOPE_FILTERS.map((item) => {
                const isSelected = scope === item.value;

                return (
                  <button
                    key={`scope-${item.value || "all"}`}
                    type="button"
                    onClick={() => setScope(item.value)}
                    className={`h-10 rounded-xl border border-border px-3.5 text-xs font-bold transition ${
                      isSelected
                        ? "bg-primary-900 text-white shadow-xs"
                        : "bg-surface text-text-muted hover:border-border hover:bg-surface-muted"
                    }`}
                  >
                    {item.label}
                  </button>
                );
              })}

              {hasFilterActive && (
                <button
                  type="button"
                  onClick={resetFilters}
                  title="بازنشانی فیلترها"
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-border bg-surface text-text-muted transition hover:border-red-300 hover:text-red-600"
                >
                  <RotateCcw size={15} />
                </button>
              )}
            </div>
          </div>
        </Card>

        {/* ۳. نمایش خطا */}
        {error && (
          <Alert variant="danger" className="text-xs">
            {error}
          </Alert>
        )}

        {/* ۴. کارت‌های برنامه غذایی */}
        {loading ? (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {Array.from({ length: 4 }).map((_, idx) => (
              <div
                key={idx}
                className="h-56 animate-pulse rounded-2xl border border-border bg-surface-muted/50"
              />
            ))}
          </div>
        ) : visiblePlans.length === 0 ? (
          <Card className="p-12 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-surface-muted text-text-muted">
              <UtensilsCrossed size={22} />
            </div>

            <p className="text-sm font-bold text-foreground">
              هیچ برنامه غذایی با مشخصات جستجوشده یافت نشد.
            </p>

            <p className="mt-1 text-xs text-text-muted">
              می‌توانید فیلتر را تغییر دهید یا یک برنامه غذایی جدید بسازید.
            </p>

            {hasFilterActive && (
              <Button
                variant="outline"
                onClick={resetFilters}
                icon={<RotateCcw size={14} />}
                className="mt-4 text-xs"
              >
                بازنشانی فیلترها
              </Button>
            )}
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {visiblePlans.map((plan) => {
              const days = plan.days?.length || 0;

              const meals =
                plan.days?.reduce(
                  (n, d) => n + (d.meals?.length || 0),
                  0
                ) || 0;

              const items =
                plan.days?.reduce(
                  (n, d) =>
                    n +
                    (d.meals || []).reduce(
                      (m, meal) =>
                        m + (meal.items?.length || 0),
                      0
                    ),
                  0
                ) || 0;

              const assignedCount =
                plan._count?.memberPlans || 0;

              const coachName = plan.coach
                ? `${plan.coach.firstname || ""} ${
                    plan.coach.lastname || ""
                  }`.trim()
                : "مدیر باشگاه";

              return (
                <Card
                  key={plan.id}
                  className="flex flex-col justify-between p-5 transition hover:border-border-hover hover:shadow-sm"
                >
                  <div>
                    {/* ردیف عنوان و بج وضعیت */}
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h2 className="text-base font-black text-foreground">
                          {plan.title}
                        </h2>

                        <p className="mt-1 text-xs text-text-muted">
                          مربی طراح:{" "}
                          <span className="font-semibold text-foreground">
                            {coachName}
                          </span>
                        </p>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
                        <VisibilityBadge
                          visibility={plan.visibility}
                        />

                        <Badge
                          variant={
                            plan.isActive
                              ? "success"
                              : "muted"
                          }
                        >
                          {plan.isActive
                            ? "فعال"
                            : "غیرفعال"}
                        </Badge>
                      </div>
                    </div>

                    {/* مشخصات آماری دوره */}
                    <div className="mt-4 grid grid-cols-3 gap-2">
                      <div className="rounded-xl border border-border/50 bg-surface-muted/30 p-2.5 text-center">
                        <div className="text-xs font-black text-foreground">
                          {durationLabel(plan.duration)}
                        </div>

                        <div className="mt-0.5 text-[10px] text-text-muted">
                          مدت دوره
                        </div>
                      </div>

                      <div className="rounded-xl border border-border/50 bg-surface-muted/30 p-2.5 text-center">
                        <div className="text-xs font-black text-foreground">
                          {formatPersianNumber(days)} روز
                        </div>

                        <div className="mt-0.5 text-[10px] text-text-muted">
                          روزهای تنظیم‌شده
                        </div>
                      </div>

                      <div className="rounded-xl border border-border/50 bg-surface-muted/30 p-2.5 text-center">
                        <div className="text-xs font-black text-foreground">
                          {formatPersianNumber(items)} قلم
                        </div>

                        <div className="mt-0.5 text-[10px] text-text-muted">
                          کل مواد غذایی
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* ردیف پایین: اطلاعات انتساب و اکشن‌های چشم‌نواز */}
                  <div className="mt-5 border-t border-border/50 pt-4">
                    <div className="mb-3.5 flex items-center justify-between text-xs text-text-muted">
                      <span className="flex items-center gap-1.5 font-medium">
                        <UtensilsCrossed
                          size={13}
                          className="text-text-muted"
                        />
                        {formatPersianNumber(meals)} وعده در چرخه
                      </span>

                      <span className="flex items-center gap-1.5 font-semibold text-foreground">
                        <UserCheck
                          size={13}
                          className="text-emerald-600"
                        />
                        {formatPersianNumber(assignedCount)}{" "}
                        شاگرد اختصاص‌داده‌شده
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      {/* اختصاص فقط وقتی فهرست از پرونده‌ی یک شاگرد باز شده باشد */}
                      {assignQuery ? (
                        <Link
                          href={`/nutrition-plans/${plan.id}/assign${assignQuery}`}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-primary-900 px-3 text-xs font-bold text-white shadow-xs transition hover:bg-primary-800"
                        >
                          <UserPlus size={14} />
                          <span>اختصاص به شاگرد</span>
                        </Link>
                      ) : (
                        <span />
                      )}

                      {/* اکشن‌های فرعی */}
                      <div className="flex items-center gap-1">
                        <Link
                          href={`/nutrition-plans/${plan.id}`}
                          className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-text-muted transition hover:border-border-hover hover:bg-surface-muted hover:text-foreground"
                        >
                          <Eye size={13} />
                          <span>مشاهده</span>
                        </Link>

                        {plan.isOwner && (
                          <Link
                            href={`/nutrition-plans/${plan.id}/edit`}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-border bg-surface px-2.5 text-xs font-medium text-text-muted transition hover:border-border-hover hover:bg-surface-muted hover:text-foreground"
                          >
                            <Pencil size={13} />
                            <span>ویرایش</span>
                          </Link>
                        )}

                        <Link
                          href={`/nutrition-plans/${plan.id}/print`}
                          target="_blank"
                          title="نسخه چاپی"
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-text-muted transition hover:border-border-hover hover:bg-surface-muted hover:text-foreground"
                        >
                          <Printer size={13} />
                        </Link>

                        {plan.isOwner && (
                          <button
                            type="button"
                            onClick={() =>
                              removePlan(
                                plan.id,
                                plan.title
                              )
                            }
                            disabled={
                              deletingId === plan.id
                            }
                            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-border bg-surface text-text-muted transition hover:border-red-200 hover:bg-red-50 hover:text-red-600 disabled:opacity-40"
                            title="حذف برنامه"
                          >
                            {deletingId === plan.id ? (
                              <span className="h-3 w-3 animate-spin rounded-full border-2 border-red-500 border-t-transparent" />
                            ) : (
                              <Trash2 size={13} />
                            )}
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </main>
  );
}
