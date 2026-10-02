"use client";

import { useState, useEffect } from "react";
import {
  X,
  Search,
  Dumbbell,
  Utensils,
  Check,
  Loader2,
} from "lucide-react";

// ─── helpers ────────────────────────────────────────────────────────────────

function PlanCard({ plan, selected, onSelect }) {
  const coachName = plan.coach
    ? `${plan.coach.firstname} ${plan.coach.lastname}`
    : "—";

  return (
    <button
      type="button"
      onClick={() => onSelect(plan.id)}
      className={[
        "w-full text-right rounded-xl border px-4 py-3 transition-all duration-150",
        "flex items-start justify-between gap-3 group",
        selected
          ? "border-indigo-500 bg-indigo-50 dark:bg-indigo-950/40 dark:border-indigo-400"
          : "border-[hsl(220,13%,88%)] dark:border-[hsl(220,13%,24%)]",
        "hover:border-indigo-400 hover:bg-indigo-50/60 dark:hover:bg-indigo-950/20",
        "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500",
      ].join(" ")}
    >
      <div className="flex flex-col gap-0.5 min-w-0">
        <span
          className={[
            "font-medium text-sm leading-snug truncate",
            selected
              ? "text-indigo-700 dark:text-indigo-300"
              : "text-[hsl(220,13%,18%)] dark:text-[hsl(220,13%,90%)]",
          ].join(" ")}
        >
          {plan.title}
        </span>

        <span className="text-xs text-[hsl(220,13%,50%)] dark:text-[hsl(220,13%,58%)]">
          {coachName} · {plan._count?.memberPlans ?? 0} شاگرد
        </span>
      </div>

      <span
        className={[
          "mt-0.5 flex-shrink-0 w-5 h-5 rounded-full border-2 flex items-center justify-center transition-colors",
          selected
            ? "border-indigo-500 bg-indigo-500"
            : "border-[hsl(220,13%,78%)] dark:border-[hsl(220,13%,38%)]",
        ].join(" ")}
      >
        {selected && <Check size={11} className="text-white stroke-[3]" />}
      </span>
    </button>
  );
}

// ─── main modal ─────────────────────────────────────────────────────────────

/**
 * Props:
 *   memberId       string   – شناسه شاگرد
 *   type           "workout" | "nutrition"
 *   currentPlanId  string|null  – برنامه فعلی (برای پیش‌انتخاب)
 *   onClose        () => void
 *   onAssigned     () => void   – پس از تخصیص موفق، برای re-fetch صدا زده می‌شود
 */
export default function QuickAssignModal({
  memberId,
  type = "workout",
  currentPlanId = null,
  onClose,
  onAssigned,
}) {
  const isWorkout = type === "workout";

  const [plans, setPlans] = useState([]);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState(currentPlanId);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  // ── fetch plans ───────────────────────────────────────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function loadPlans() {
      if (cancelled) return;

      setLoading(true);
      setError(null);

      try {
        const endpoint = isWorkout
          ? "/api/workout-plans?forAssign=true&active=true"
          : "/api/nutrition-plans?forAssign=true&active=true";

        const res = await fetch(endpoint);

        if (!res.ok) {
          throw new Error("خطا در دریافت برنامه‌ها");
        }

        const data = await res.json();

        if (cancelled) return;

        // هر دو route آرایه را در data.plans یا خود data برمی‌گردانند
        setPlans(Array.isArray(data) ? data : data.plans ?? []);
      } catch (err) {
        if (cancelled) return;
        setError(err instanceof Error ? err.message : "خطا در دریافت برنامه‌ها");
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadPlans();

    return () => {
      cancelled = true;
    };
  }, [isWorkout]);

  // ── filtered list ──────────────────────────────────────────────────────────
  const filtered = plans.filter((p) =>
    p.title?.includes(search) ||
    `${p.coach?.firstname ?? ""} ${p.coach?.lastname ?? ""}`.includes(search)
  );

  // ── retry ──────────────────────────────────────────────────────────────────
  async function fetchPlans() {
    setLoading(true);
    setError(null);

    try {
      const endpoint = isWorkout
        ? "/api/workout-plans?forAssign=true&active=true"
        : "/api/nutrition-plans?forAssign=true&active=true";

      const res = await fetch(endpoint);

      if (!res.ok) {
        throw new Error("خطا در دریافت برنامه‌ها");
      }

      const data = await res.json();

      setPlans(Array.isArray(data) ? data : data.plans ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "خطا در دریافت برنامه‌ها");
    } finally {
      setLoading(false);
    }
  }

  // ── submit ─────────────────────────────────────────────────────────────────
  async function handleAssign() {
    if (!selected) return;

    setSubmitting(true);
    setError(null);

    try {
      const endpoint = isWorkout
        ? `/api/members/${memberId}/workout-plans`
        : `/api/members/${memberId}/nutrition-plans`;

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          planId: selected,
        }),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));

        throw new Error(body.error ?? "تخصیص برنامه ناموفق بود");
      }

      onAssigned?.();
      onClose?.();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "تخصیص برنامه ناموفق بود"
      );
    } finally {
      setSubmitting(false);
    }
  }

  // ── close on backdrop click ────────────────────────────────────────────────
  function handleBackdrop(e) {
    if (e.target === e.currentTarget) {
      onClose?.();
    }
  }

  // ── keyboard escape ────────────────────────────────────────────────────────
  useEffect(() => {
    function onKey(e) {
      if (e.key === "Escape") {
        onClose?.();
      }
    }

    window.addEventListener("keydown", onKey);

    return () => {
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  // ─────────────────────────────────────────────────────────────────────────

  const Icon = isWorkout ? Dumbbell : Utensils;
  const label = isWorkout ? "برنامه تمرینی" : "برنامه غذایی";

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`تخصیص سریع ${label}`}
      onClick={handleBackdrop}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm"
    >
      <div
        className="relative w-full max-w-md rounded-2xl shadow-xl bg-white dark:bg-[hsl(220,13%,12%)] border border-[hsl(220,13%,88%)] dark:border-[hsl(220,13%,22%)] flex flex-col max-h-[90dvh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* header */}
        <div className="flex items-center justify-between px-5 pt-5 pb-4 border-b border-[hsl(220,13%,92%)] dark:border-[hsl(220,13%,20%)]">
          <div className="flex items-center gap-2">
            <span className="flex items-center justify-center w-8 h-8 rounded-lg bg-indigo-100 dark:bg-indigo-950/60 text-indigo-600 dark:text-indigo-400">
              <Icon size={16} />
            </span>

            <h2 className="text-base font-semibold text-[hsl(220,13%,15%)] dark:text-[hsl(220,13%,92%)]">
              تخصیص سریع {label}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="بستن"
            className="rounded-lg p-1.5 text-[hsl(220,13%,55%)] hover:bg-[hsl(220,13%,95%)] dark:hover:bg-[hsl(220,13%,20%)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <X size={18} />
          </button>
        </div>

        {/* search */}
        <div className="px-5 pt-4 pb-2">
          <div className="relative">
            <Search
              size={15}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-[hsl(220,13%,58%)] pointer-events-none"
            />

            <input
              type="text"
              placeholder="جستجو در برنامه‌ها..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full rounded-lg border border-[hsl(220,13%,88%)] dark:border-[hsl(220,13%,25%)] bg-[hsl(220,13%,97%)] dark:bg-[hsl(220,13%,16%)] pr-9 pl-3 py-2 text-sm text-[hsl(220,13%,15%)] dark:text-[hsl(220,13%,90%)] placeholder:text-[hsl(220,13%,65%)] focus:outline-none focus:ring-2 focus:ring-indigo-400 transition-shadow"
              dir="rtl"
            />
          </div>
        </div>

        {/* list */}
        <div className="flex-1 overflow-y-auto px-5 py-2 space-y-2 min-h-0">
          {loading ? (
            <div className="flex items-center justify-center py-10">
              <Loader2 size={22} className="animate-spin text-indigo-500" />
            </div>
          ) : error ? (
            <div className="py-6 text-center">
              <p className="text-sm text-red-500 dark:text-red-400 mb-3">
                {error}
              </p>

              <button
                type="button"
                onClick={fetchPlans}
                className="text-xs text-indigo-600 dark:text-indigo-400 underline underline-offset-2 hover:no-underline"
              >
                تلاش مجدد
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-[hsl(220,13%,58%)]">
              {search
                ? "برنامه‌ای یافت نشد."
                : "برنامه فعالی موجود نیست."}
            </p>
          ) : (
            filtered.map((plan) => (
              <PlanCard
                key={plan.id}
                plan={plan}
                selected={selected === plan.id}
                onSelect={setSelected}
              />
            ))
          )}
        </div>

        {/* footer */}
        <div className="px-5 py-4 border-t border-[hsl(220,13%,92%)] dark:border-[hsl(220,13%,20%)] flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-xl border border-[hsl(220,13%,85%)] dark:border-[hsl(220,13%,28%)] py-2.5 text-sm font-medium text-[hsl(220,13%,40%)] dark:text-[hsl(220,13%,65%)] hover:bg-[hsl(220,13%,96%)] dark:hover:bg-[hsl(220,13%,18%)] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400"
          >
            انصراف
          </button>

          <button
            type="button"
            disabled={!selected || submitting}
            onClick={handleAssign}
            className="flex-1 rounded-xl py-2.5 text-sm font-medium text-white bg-indigo-600 hover:bg-indigo-700 active:bg-indigo-800 disabled:opacity-40 disabled:cursor-not-allowed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2 flex items-center justify-center gap-2"
          >
            {submitting && (
              <Loader2 size={15} className="animate-spin" />
            )}

            {submitting ? "در حال تخصیص..." : "تخصیص برنامه"}
          </button>
        </div>
      </div>
    </div>
  );
}
