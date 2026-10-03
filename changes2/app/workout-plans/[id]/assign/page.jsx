"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  ArrowRight,
  CheckCircle2,
  Dumbbell,
  UserRound,
} from "lucide-react";

function formatDate(value) {
  if (!value) return "—";

  try {
    return new Intl.DateTimeFormat("fa-IR", {
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(value));
  } catch {
    return "—";
  }
}

export default function AssignWorkoutPlanPage() {
  const params = useParams();
  const router = useRouter();

  const templateId = params?.id;

  const [template, setTemplate] = useState(null);
  const [members, setMembers] = useState([]);
  const [memberId, setMemberId] = useState("");
  const [tuitionPeriodId, setTuitionPeriodId] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  // هشدار نرم: هزینه‌ی برنامه برای این دوره پرداخت نشده؛ کاربر می‌تواند آگاهانه ادامه دهد
  const [unpaidWarning, setUnpaidWarning] = useState(null);
  const [lockedMemberId, setLockedMemberId] = useState(null);

  useEffect(() => {
    let active = true;

    async function load() {
      if (!templateId) return;

      setLoading(true);
      setError("");

      try {
        const response = await fetch(
          `/api/workout-plans/${templateId}/assign`,
          {
            cache: "no-store",
          }
        );

        const data = await response.json();

        if (!response.ok) {
          throw new Error(
            data.error || "خطا در دریافت اطلاعات اختصاص برنامه."
          );
        }

        if (!active) return;

        setTemplate(data.template || null);
        const list = Array.isArray(data.members) ? data.members : [];
        setMembers(list);

        // اگر از صفحه‌ی شاگرد آمده‌ایم، شاگرد از قبل انتخاب و قفل می‌شود
        const pre = Number(new URLSearchParams(window.location.search).get("memberId"));
        const found = list.find((m) => Number(m.id) === pre);
        if (found) {
          setMemberId(String(found.id));
          setLockedMemberId(found.id);
          const periods = found.tuitionPeriods || [];
          if (periods.length === 1) setTuitionPeriodId(String(periods[0].id));
        }
      } catch (err) {
        if (active) {
          setError(err.message || "خطا در دریافت اطلاعات.");
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    load();

    return () => {
      active = false;
    };
  }, [templateId]);

  const selectedMember = useMemo(
    () =>
      members.find(
        (member) => Number(member.id) === Number(memberId)
      ) || null,
    [members, memberId]
  );

  const activePeriods = selectedMember?.tuitionPeriods || [];

  async function submit(event, confirmUnpaid = false) {
    event?.preventDefault?.();

    setError("");
    if (!confirmUnpaid) setUnpaidWarning(null);

    if (!memberId) {
      setError("لطفاً شاگرد را انتخاب کنید.");
      return;
    }

    if (!tuitionPeriodId) {
      setError("لطفاً دوره شهریه را انتخاب کنید.");
      return;
    }

    setSaving(true);

    try {
      const response = await fetch(
        `/api/workout-plans/${templateId}/assign`,
        {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            memberId: Number(memberId),
            tuitionPeriodId: Number(tuitionPeriodId),
            ...(confirmUnpaid ? { confirmUnpaid: true } : {}),
          }),
        }
      );

      const data = await response.json();

      if (response.status === 409 && data.code === "PLAN_NOT_PAID") {
        setUnpaidWarning({ message: data.error, price: data.price });
        setSaving(false);
        return;
      }

      if (!response.ok) {
        throw new Error(
          data.error || "خطا در اختصاص برنامه به شاگرد."
        );
      }

      router.push(
        `/workout-plans/member/${data.memberPlan.id}`
      );
    } catch (err) {
      setError(err.message || "خطا در اختصاص برنامه.");
      setSaving(false);
    }
  }

  if (loading) {
    return (
      <main dir="rtl" className="mx-auto max-w-5xl p-6">
        <div className="rounded-2xl border border-border bg-background p-8 text-center">
          <p className="text-sm font-bold text-text-muted">
            در حال دریافت اطلاعات...
          </p>
        </div>
      </main>
    );
  }

  if (!template) {
    return (
      <main dir="rtl" className="mx-auto max-w-5xl p-6">
        <div className="rounded-2xl border border-danger-200 bg-danger-50 p-6 text-center">
          <p className="font-bold text-danger-700">
            {error || "قالب برنامه پیدا نشد."}
          </p>
        </div>
      </main>
    );
  }

  return (
    <main dir="rtl" className="mx-auto max-w-5xl space-y-6">
      <Link
        href={`/workout-plans/${template.id}`}
        className="inline-flex items-center gap-2 text-sm font-bold text-text-muted transition hover:text-primary-600"
      >
        <ArrowRight size={17} />
        بازگشت به قالب برنامه
      </Link>

      <section className="rounded-2xl border border-border bg-background p-6 shadow-sm">
        <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
          <div>
            <p className="text-[11px] font-extrabold  text-primary-500">
              ASSIGN WORKOUT PLAN
            </p>

            <h1 className="mt-2 text-2xl font-extrabold text-text">
              اختصاص برنامه به شاگرد
            </h1>

            <p className="mt-2 text-sm font-medium text-text-muted">
              قالب «{template.title}» به صورت مستقل برای شاگرد کپی می‌شود.
            </p>
          </div>

          <div className="flex items-center gap-3 rounded-2xl border border-primary-100 bg-primary-50 px-4 py-3">
            <Dumbbell className="h-5 w-5 text-primary-600" />

            <div>
              <p className="text-xs font-extrabold text-primary-800">
                {template.daysPerWeek} روز تمرین
              </p>
              <p className="mt-0.5 text-[11px] font-bold text-primary-600">
                {template.coach
                  ? `${template.coach.firstname} ${template.coach.lastname}`
                  : "مربی مشخص نشده"}
              </p>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-2xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm font-bold text-danger-700">
          {error}
        </div>
      )}

      <form
        onSubmit={submit}
        className="space-y-6 rounded-2xl border border-border bg-background p-6 shadow-sm"
      >
        <div>
          <label className="mb-2 flex items-center gap-2 text-sm font-extrabold text-text">
            <UserRound size={17} />
            شاگرد
          </label>

          {lockedMemberId && selectedMember ? (
            <div className="flex items-center justify-between rounded-xl border border-border bg-muted px-3 py-3 text-sm font-bold">
              <span>
                {selectedMember.firstname} {selectedMember.lastname}
                {selectedMember.nationalCode ? ` — ${selectedMember.nationalCode}` : ""}
              </span>
              <Link
                href={`/workout-plans/${templateId}/assign`}
                className="text-xs font-bold text-primary-600"
              >
                تغییر شاگرد
              </Link>
            </div>
          ) : (
          <select
            value={memberId}
            onChange={(event) => {
              const nextMemberId = event.target.value;
              setMemberId(nextMemberId);

              const nextMember = members.find(
                (member) => Number(member.id) === Number(nextMemberId)
              );
              const nextPeriods = nextMember?.tuitionPeriods || [];

              setTuitionPeriodId(
                nextPeriods.length === 1
                  ? String(nextPeriods[0].id)
                  : ""
              );
            }}
            className="w-full rounded-xl border border-border bg-background px-3 py-3 text-sm font-bold outline-none focus:border-primary-500"
            required
          >
            <option value="">انتخاب شاگرد</option>

            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.firstname} {member.lastname}
                {member.nationalCode
                  ? ` — ${member.nationalCode}`
                  : ""}
              </option>
            ))}
          </select>
          )}

          {selectedMember && activePeriods.length === 0 && (
            <p className="mt-2 text-xs font-bold text-danger-600">
              این شاگرد در حال حاضر دوره شهریه فعال ندارد.
            </p>
          )}
        </div>

        {selectedMember && activePeriods.length > 0 && (
          <div>
            <label className="mb-2 block text-sm font-extrabold text-text">
              دوره شهریه فعال
            </label>

            <select
              value={tuitionPeriodId}
              onChange={(event) =>
                setTuitionPeriodId(event.target.value)
              }
              className="w-full rounded-xl border border-border bg-background px-3 py-3 text-sm font-bold outline-none focus:border-primary-500"
              required
            >
              <option value="">انتخاب دوره</option>

              {activePeriods.map((period) => {
                const remaining =
                  Number(period.totalSessions || 0) -
                  Number(period.usedSessions || 0);

                const isPlanOnly = !period.classId;
                const classTitle =
                  period.class?.title || "خرید مستقل برنامه";

                return (
                  <option key={period.id} value={period.id}>
                    {classTitle} — {formatDate(period.startDate)} تا{" "}
                    {formatDate(period.endDate)}
                    {isPlanOnly ? "" : ` — ${remaining} جلسه باقی‌مانده`}
                  </option>
                );
              })}
            </select>
          </div>
        )}

        {unpaidWarning && (
          <div role="alert" className="rounded-2xl border border-amber-300 bg-amber-50 p-4">
            <p className="text-sm font-extrabold text-amber-900">هزینه‌ی این برنامه پرداخت نشده است</p>
            <p className="mt-1 text-xs font-medium leading-6 text-amber-800">{unpaidWarning.message}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => submit(null, true)}
                className="rounded-xl bg-amber-600 px-4 py-2 text-xs font-extrabold text-white transition hover:bg-amber-700 disabled:opacity-60"
              >
                ادامه بدون دریافت هزینه
              </button>
              <button
                type="button"
                onClick={() => setUnpaidWarning(null)}
                className="rounded-xl border border-amber-300 px-4 py-2 text-xs font-extrabold text-amber-800 transition hover:bg-amber-100"
              >
                انصراف
              </button>
            </div>
          </div>
        )}

        {selectedMember && tuitionPeriodId && (
          <div className="rounded-2xl border border-emerald-100 bg-emerald-50 p-4">
            <div className="flex items-start gap-3">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />

              <div>
                <p className="text-sm font-extrabold text-emerald-800">
                  آماده اختصاص برنامه
                </p>

                <p className="mt-1 text-xs font-medium leading-6 text-emerald-700">
                  یک نسخه مستقل از این قالب برای شاگرد ساخته می‌شود و
                  تغییرات بعدی روی برنامه شاگرد، قالب اصلی را تغییر نمی‌دهد.
                </p>
              </div>
            </div>
          </div>
        )}

        <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 sm:flex-row sm:justify-end">
          <Link
            href={`/workout-plans/${template.id}`}
            className="rounded-xl border border-border px-5 py-3 text-center text-sm font-extrabold text-text-muted transition hover:bg-surface"
          >
            انصراف
          </Link>

          <button
            type="submit"
            disabled={
              saving ||
              !memberId ||
              !tuitionPeriodId ||
              activePeriods.length === 0
            }
            className="rounded-xl bg-primary-600 px-5 py-3 text-sm font-extrabold text-white transition hover:bg-primary-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving
              ? "در حال اختصاص..."
              : "اختصاص برنامه به شاگرد"}
          </button>
        </div>
      </form>
    </main>
  );
}
