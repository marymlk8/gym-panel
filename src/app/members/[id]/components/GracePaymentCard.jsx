"use client";

import React, { useMemo, useState } from "react";
import { Clock3 } from "lucide-react";
import { toPersianDigits, formatPersianDate } from "@/lib/formatters";
import GraceExtendControl from "./GraceExtendControl";

const PRESET_DAYS = [7, 10, 15];

// وضعیت پرداخت یک کلاس از روی دوره‌های همان کلاس
function getClassState(periods, now) {
  const paidLive = periods.find(
    (p) =>
      p.tuitionId &&
      p.isActive &&
      p.endDate &&
      new Date(p.endDate) > now &&
      Number(p.totalSessions || 0) - Number(p.usedSessions || 0) > 0
  );
  if (paidLive) return { kind: "PAID" };

  const grace = [...periods]
    .filter((p) => !p.tuitionId && p.graceUntil)
    .sort((a, b) => new Date(b.startDate || 0) - new Date(a.startDate || 0))[0];

  if (grace) {
    const expired = new Date(grace.graceUntil) <= now;
    return { kind: expired ? "GRACE_EXPIRED" : "GRACE", grace };
  }
  return { kind: "NONE" };
}

export default function GracePaymentCard({
  memberId,
  classes = [],
  periods = [],
  canGrant = false,
}) {
  const [openClassId, setOpenClassId] = useState(null);
  const [extendClassId, setExtendClassId] = useState(null); // تمدید مهلت پرداخت (مهلت موجود)
  const [days, setDays] = useState(7);
  const [customDays, setCustomDays] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const rows = useMemo(() => {
    const now = new Date();
    return classes
      .map((cls) => {
        const classPeriods = periods.filter((p) => Number(p.classId) === Number(cls.id));
        return { cls, state: getClassState(classPeriods, now) };
      })
      .filter((row) => row.state.kind !== "PAID");
  }, [classes, periods]);

  // اگر همه‌ی کلاس‌ها پرداخت‌شده‌اند چیزی نمایش داده نمی‌شود
  if (rows.length === 0) return null;

  const submit = async (classId) => {
    const finalDays = customDays !== "" ? Number(customDays) : days;

    if (!Number.isInteger(finalDays) || finalDays < 1 || finalDays > 30) {
      setError("تعداد روز باید عدد صحیح بین ۱ تا ۳۰ باشد.");
      return;
    }

    try {
      setSaving(true);
      setError("");

      const res = await fetch("/api/tuition-grace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId, classId, days: finalDays }),
      });
      const data = await res.json();

      if (!res.ok) throw new Error(data.error || "خطا در اعطای مهلت.");

      window.location.reload();
    } catch (e) {
      setError(e.message || "خطا در اعطای مهلت.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="ui-card mt-4 p-5 text-right" dir="rtl">
      <div className="mb-3 flex items-center gap-2">
        <Clock3 size={18} className="text-neutral-500" />
        <h3 className="text-sm font-bold text-neutral-800">مهلت پرداخت شهریه</h3>
      </div>

      <div className="space-y-3">
        {rows.map(({ cls, state }) => {
          const isOpen = openClassId === cls.id;
          const canOffer = canGrant && state.kind !== "GRACE";

          return (
            <div key={cls.id} className="rounded-2xl border border-neutral-200 bg-neutral-50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-bold text-neutral-800">{cls.title}</p>
                  <p className="mt-1 text-xs text-neutral-500">
                    {state.kind === "GRACE" &&
                      `در مهلت پرداخت تا ${formatPersianDate(state.grace.graceUntil)} — ${toPersianDigits(
                        state.grace.usedSessions || 0
                      )} جلسه مصرف شده`}
                    {state.kind === "GRACE_EXPIRED" &&
                      `مهلت پرداخت در ${formatPersianDate(state.grace.graceUntil)} تمام شد و شهریه پرداخت نشده است`}
                    {state.kind === "NONE" && "شهریه‌ی فعالی ثبت نشده است"}
                  </p>
                </div>

                {canGrant && (state.kind === "GRACE" || state.kind === "GRACE_EXPIRED") && (
                  <button
                    type="button"
                    className="ui-btn ui-btn-soft inline-flex h-8 items-center px-3 text-[11px]"
                    onClick={() => setExtendClassId(extendClassId === cls.id ? null : cls.id)}
                  >
                    {extendClassId === cls.id ? "بستن" : "تمدید مهلت پرداخت"}
                  </button>
                )}

                {canOffer && state.kind === "NONE" && !isOpen && (
                  <button
                    type="button"
                    className="ui-btn inline-flex h-8 items-center px-3 text-[11px]"
                    onClick={() => {
                      setOpenClassId(cls.id);
                      setError("");
                    }}
                  >
                    اعطای مهلت پرداخت
                  </button>
                )}
              </div>

              {canGrant && extendClassId === cls.id && (state.kind === "GRACE" || state.kind === "GRACE_EXPIRED") && (
                <GraceExtendControl memberId={memberId} classId={cls.id} embedded />
              )}

              {canOffer && state.kind === "NONE" && isOpen && (
                <div className="mt-3 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    {PRESET_DAYS.map((d) => (
                      <button
                        key={d}
                        type="button"
                        onClick={() => {
                          setDays(d);
                          setCustomDays("");
                        }}
                        className={`ui-btn h-8 px-3 text-[11px] ${
                          customDays === "" && days === d ? "" : "ui-btn-soft"
                        }`}
                      >
                        {toPersianDigits(d)} روز
                      </button>
                    ))}

                    <input
                      type="number"
                      min={1}
                      max={30}
                      value={customDays}
                      onChange={(e) => setCustomDays(e.target.value)}
                      placeholder="روز دلخواه"
                      className="h-8 w-28 rounded-xl border border-neutral-200 bg-white px-2 text-xs"
                    />
                  </div>

                  {error && <p className="text-xs text-danger-700">{error}</p>}

                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => submit(cls.id)}
                      className="ui-btn inline-flex h-8 items-center px-3 text-[11px]"
                    >
                      {saving ? "در حال ثبت..." : "تأیید مهلت"}
                    </button>
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => setOpenClassId(null)}
                      className="ui-btn ui-btn-soft inline-flex h-8 items-center px-3 text-[11px]"
                    >
                      انصراف
                    </button>
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>

      {!canGrant && (
        <p className="mt-3 text-[11px] text-neutral-400">اعطای مهلت فقط توسط مدیر انجام می‌شود.</p>
      )}
    </section>
  );
}
