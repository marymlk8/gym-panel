
"use client";

import Link from "next/link";
import {
  Dumbbell,
  Plus,
  Eye,
  Pencil,
  Trash2,
  Ban,
  UserPlus,
} from "lucide-react";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";

import { VisibilityBadge } from "@/components/plans/PlanVisibility";
import {
  Alert,
  Badge,
  Button,
  Card,
  SectionHeader,
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableRow,
} from "@/components/ui";

function WorkoutPlansContent() {
  const searchParams = useSearchParams();

  // اگر از صفحه‌ی شاگرد آمده باشیم، memberId در لینک اختصاص حفظ می‌شود
  const memberIdParam = searchParams.get("memberId");
  const memberId = Number(memberIdParam);

  const assignQuery =
    Number.isInteger(memberId) && memberId > 0
      ? `?memberId=${memberId}`
      : "";

  const [plans, setPlans] = useState([]);
  const [scope, setScope] = useState(""); // "" | "mine" | "public"
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // دریافت برنامه‌ها
  useEffect(() => {
    let active = true;

    const url =
      Number.isInteger(memberId) && memberId > 0
        ? `/api/workout-plans?forMember=${memberId}`
        : "/api/workout-plans";

    fetch(url, {
      cache: "no-store",
    })
      .then(async (res) => {
        const data = await res.json();

        if (!res.ok) {
          throw new Error(
            data.error || "خطا در دریافت برنامه‌ها."
          );
        }

        if (active) {
          setPlans(Array.isArray(data) ? data : []);
        }
      })
      .catch((err) => {
        if (active) {
          setError(err.message);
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
  }, [memberId]);

  // فعال / غیرفعال کردن برنامه
  async function toggleActive(planId, active) {
    try {
      const res = await fetch(`/api/workout-plans/${planId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          isActive: active,
        }),
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.error || "خطا در تغییر وضعیت برنامه."
        );
      }

      setPlans((current) =>
        current.map((item) =>
          item.id === planId
            ? {
                ...item,
                isActive: data.isActive,
              }
            : item
        )
      );
    } catch (err) {
      alert(err.message);
    }
  }

  // حذف برنامه
  async function deletePlan(planId, assignedCount = 0) {
    const ok = confirm(
      assignedCount > 0
        ? `این قالب به ${assignedCount} شاگرد اختصاص داده شده است. حذف قالب روی برنامه‌ی همان شاگردان اثری ندارد. ادامه می‌دهید؟`
        : "آیا از حذف این برنامه تمرینی مطمئن هستید؟"
    );

    if (!ok) return;

    try {
      const res = await fetch(`/api/workout-plans/${planId}`, {
        method: "DELETE",
      });

      const data = await res.json();

      if (!res.ok) {
        throw new Error(
          data.error || "خطا در حذف برنامه."
        );
      }

      setPlans((current) =>
        current.filter((item) => item.id !== planId)
      );
    } catch (err) {
      alert(err.message);
    }
  }

  // فیلتر «برنامه‌های من / عمومی»
  // سرور همه‌ی برنامه‌های قابل‌دیدن را می‌دهد.
  const visiblePlans = plans.filter((plan) => {
    if (scope === "mine") return plan.isOwner;
    if (scope === "public") return plan.visibility === "PUBLIC";
    return true;
  });

  return (
    <div dir="rtl" className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <SectionHeader
          eyebrow="WORKOUT PLANS"
          title="برنامه‌های تمرینی"
          description="قالب‌های برنامه‌ای که مربی می‌تواند یک‌بار بسازد و بعداً برای شاگردها اختصاص دهد."
        />

        <Button
          href="/workout-plans/new"
          icon={<Plus size={17} />}
        >
          برنامه جدید
        </Button>
      </div>

      {error && <Alert variant="danger">{error}</Alert>}

      <Card>
        <SectionHeader
          eyebrow="TEMPLATES"
          title={`${visiblePlans.length.toLocaleString("fa-IR")} برنامه`}
          description="برنامه‌های خودتان و برنامه‌های عمومی سایر مربی‌ها."
        />

        <div className="mb-4 flex flex-wrap items-center gap-1.5">
          {[
            { value: "", label: "همه برنامه‌ها" },
            { value: "mine", label: "برنامه‌های من" },
            { value: "public", label: "عمومی" },
          ].map((item) => (
            <button
              key={item.value || "all"}
              type="button"
              onClick={() => setScope(item.value)}
              className={`h-9 rounded-xl border border-border px-3.5 text-xs font-bold transition ${
                scope === item.value
                  ? "bg-primary-900 text-white shadow-xs"
                  : "bg-surface text-text-muted hover:bg-surface-muted"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="py-10 text-center text-sm font-bold text-text-muted">
            در حال دریافت برنامه‌ها...
          </div>
        ) : visiblePlans.length ? (
          <Table>
            <TableHead>
              <TableRow>
                <TableCell header>نام برنامه</TableCell>
                <TableCell header>هدف</TableCell>
                <TableCell header>مربی</TableCell>
                <TableCell header>روزهای تمرین</TableCell>
                <TableCell header>تمرین‌ها</TableCell>
                <TableCell header>اختصاص داده‌شده</TableCell>
                <TableCell header>وضعیت</TableCell>
                <TableCell header>عملیات</TableCell>
              </TableRow>
            </TableHead>

            <TableBody>
              {visiblePlans.map((plan) => {
                const exerciseCount = Array.isArray(plan.days)
                  ? plan.days.reduce(
                      (total, day) =>
                        total +
                        (Array.isArray(day.exercises)
                          ? day.exercises.length
                          : 0),
                      0
                    )
                  : null;

                const assignedCount = Number(
                  plan._count?.memberPlans ?? 0
                );

                return (
                  <TableRow key={plan.id}>
                    {/* Name */}
                    <TableCell className="font-extrabold">
                      <Link
                        href={`/workout-plans/${plan.id}`}
                        className="transition hover:text-primary-700"
                      >
                        {plan.title}
                      </Link>

                      <div className="mt-1.5">
                        <VisibilityBadge
                          visibility={plan.visibility}
                        />
                      </div>
                    </TableCell>

                    {/* Goal */}
                    <TableCell>
                      {plan.goal || "—"}
                    </TableCell>

                    {/* Coach */}
                    <TableCell>
                      {plan.coach
                        ? `${plan.coach.firstname} ${plan.coach.lastname}`
                        : "—"}
                    </TableCell>

                    {/* Days */}
                    <TableCell>
                      {Number(plan.daysPerWeek).toLocaleString(
                        "fa-IR"
                      )}{" "}
                      روز
                    </TableCell>

                    {/* Exercises */}
                    <TableCell>
                      {exerciseCount === null
                        ? "—"
                        : `${exerciseCount.toLocaleString(
                            "fa-IR"
                          )} تمرین`}
                    </TableCell>

                    {/* Members */}
                    <TableCell>
                      {assignedCount.toLocaleString("fa-IR")} شاگرد
                    </TableCell>

                    {/* Status */}
                    <TableCell>
                      <Badge
                        variant={
                          plan.isActive ? "success" : "default"
                        }
                      >
                        {plan.isActive ? "فعال" : "غیرفعال"}
                      </Badge>
                    </TableCell>

                    {/* Actions */}
                    <TableCell>
                      {!plan.isOwner ? (
                        <div className="flex items-center gap-2">
                          {/* برنامه‌ی عمومیِ مربی دیگر:
                              فقط مشاهده و اختصاص به شاگردان خودم */}
                          <Link
                            href={`/workout-plans/${plan.id}`}
                            title="مشاهده"
                            className="rounded-lg bg-blue-50 p-2 text-blue-600 transition hover:bg-blue-100"
                          >
                            <Eye size={16} />
                          </Link>

                          {plan.isActive && assignQuery && (
                            <Link
                              href={`/workout-plans/${plan.id}/assign${assignQuery}`}
                              title="اختصاص به شاگرد من"
                              className="rounded-lg bg-emerald-50 p-2 text-emerald-600 transition hover:bg-emerald-100"
                            >
                              <UserPlus size={16} />
                            </Link>
                          )}
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          {/* مشاهده */}
                          <Link
                            href={`/workout-plans/${plan.id}`}
                            title="مشاهده"
                            className="rounded-lg bg-blue-50 p-2 text-blue-600 transition hover:bg-blue-100"
                          >
                            <Eye size={16} />
                          </Link>

                          {/* ویرایش */}
                          <Link
                            href={`/workout-plans/${plan.id}/edit`}
                            title="ویرایش"
                            className="rounded-lg bg-amber-50 p-2 text-amber-600 transition hover:bg-amber-100"
                          >
                            <Pencil size={16} />
                          </Link>

                          {/* فعال / غیرفعال */}
                          <button
                            type="button"
                            title={
                              plan.isActive
                                ? "غیرفعال کردن"
                                : "فعال کردن"
                            }
                            onClick={() =>
                              toggleActive(
                                plan.id,
                                !plan.isActive
                              )
                            }
                            className="rounded-lg bg-neutral-100 p-2 text-neutral-700 transition hover:bg-neutral-200"
                          >
                            <Ban size={16} />
                          </button>

                          {/* حذف */}
                          <button
                            type="button"
                            title="حذف"
                            onClick={() =>
                              deletePlan(
                                plan.id,
                                assignedCount
                              )
                            }
                            className="rounded-lg bg-red-50 p-2 text-red-600 transition hover:bg-red-100"
                          >
                            <Trash2 size={16} />
                          </button>
                        </div>
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        ) : (
          <div className="py-12 text-center">
            <Dumbbell
              className="mx-auto mb-3 text-premium-600"
              size={28}
            />

            <p className="text-sm font-extrabold text-text">
              هنوز برنامه تمرینی‌ای ساخته نشده است.
            </p>

            <p className="mt-2 text-xs text-text-muted">
              اولین قالب برنامه را بسازید تا بعداً بتوانید
              آن را برای شاگردها اختصاص دهید.
            </p>

            <Button
              href="/workout-plans/new"
              icon={<Plus size={16} />}
              className="mt-5"
            >
              ساخت اولین برنامه
            </Button>
          </div>
        )}
      </Card>
    </div>
  );
}

export default function WorkoutPlansPage() {
  return (
    <Suspense fallback={null}>
      <WorkoutPlansContent />
    </Suspense>
  );
}
