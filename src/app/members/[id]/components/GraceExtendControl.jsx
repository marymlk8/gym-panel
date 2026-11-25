"use client";

import React, { useState } from "react";
import { CalendarClock } from "lucide-react";
import { toPersianDigits, formatPersianDate } from "@/lib/formatters";
import { useGraceState } from "./useGraceState";

const PRESET_DAYS = [3, 7, 10, 14];

/**
 * «تمدید مهلت پرداخت» برای شاگردی که شهریه‌ی جدید را هنوز نپرداخته.
 * (غیر از «تمدید مهلت دوره» که برای دوره‌ی پرداخت‌شده است.)
 *
 * وضعیت را از GET /api/tuition-grace می‌خواند و فقط وقتی شاگرد در مهلت (فعال یا تمام‌شده) است نمایش می‌دهد:
 *  - اگر پرداخت‌شده، بدون مهلت، یا کاربر ادمین نیست → هیچ چیز نمایش داده نمی‌شود
 *  - اگر سقف تمدید پر شده باشد → دلیل را می‌نویسد
 *
 * props:
 *  - memberId, classId
 *  - grace: اختیاری؛ نتیجه‌ی useGraceState که از بیرون داده می‌شود (وگرنه خودش می‌خواند)
 *  - onDone: بعد از تمدید موفق؛ پیش‌فرض بارگذاری دوباره‌ی صفحه
 *  - embedded: داخل کارت دیگری است (بدون قاب جدا)
 */
export default function GraceExtendControl({ memberId, classId, grace: graceProp, onDone, embedded = false }) {
  const [days, setDays] = useState(7);
  const [custom, setCustom] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  // وضعیت را از بیرون می‌گیریم (فرم ثبت شهریه یک‌بار می‌خواند و بین چند بخش به اشتراک می‌گذارد)
  // یا خودمان می‌خوانیم (کارت مهلت پرداخت)
  const own = useGraceState(memberId, classId, { skip: Boolean(graceProp) });
  const current = (graceProp ?? own).data;

  if (!current || (current.state !== "GRACE" && current.state !== "GRACE_EXPIRED")) return null;

  const expired = current.state === "GRACE_EXPIRED";
  const minDays = current.minDays ?? 1;
  const maxDays = current.maxDays ?? 30;

  async function submit() {
    const finalDays = custom !== "" ? Number(custom) : days;
    if (!Number.isInteger(finalDays) || finalDays < minDays || finalDays > maxDays) {
      setError(`تعداد روز باید عدد صحیح بین ${toPersianDigits(minDays)} تا ${toPersianDigits(maxDays)} باشد.`);
      return;
    }

    try {
      setSaving(true);
      setError("");
      setMessage("");

      const res = await fetch("/api/tuition-grace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ memberId: Number(memberId), classId: Number(classId), days: finalDays }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "خطا در تمدید مهلت پرداخت.");

      setMessage(data.message || "مهلت پرداخت تمدید شد.");
      if (onDone) onDone(data);
      else window.location.reload();
    } catch (e) {
      setError(e.message || "خطا در تمدید مهلت پرداخت.");
    } finally {
      setSaving(false);
    }
  }

  const left = current.extensionsLeft;

  return (
    <div className={embedded ? "mt-3 text-xs" : "ui-card-muted mt-3 p-4 text-xs"} dir="rtl">
      <p className="flex items-center gap-1.5 font-bold text-neutral-800">
        <CalendarClock size={14} />
        تمدید مهلت پرداخت (شهریه‌ی جدید هنوز پرداخت نشده)
      </p>

      <p className="mt-1 leading-6 text-neutral-600">
        {expired
          ? `مهلت پرداخت در ${formatPersianDate(current.graceUntil)} تمام شد.`
          : `شاگرد در مهلت پرداخت است (تا ${formatPersianDate(current.graceUntil)}).`}{" "}
        {toPersianDigits(current.usedSessions)} از {toPersianDigits(current.totalSessions)} جلسه در مهلت مصرف شده است.{" "}
        {left === null
          ? "تعداد تمدید نامحدود است."
          : `تمدید باقی‌مانده: ${toPersianDigits(left)} (تاکنون ${toPersianDigits(current.extensionsUsed)} بار تمدید شده).`}
      </p>

      {!expired && (
        <p className="mt-1 text-neutral-500">روزهای تمدید به انتهای مهلت فعلی اضافه می‌شود.</p>
      )}
      {expired && (
        <p className="mt-1 text-neutral-500">روزهای تمدید از همین الان حساب می‌شود و حضور دوباره ثبت‌شدنی می‌شود.</p>
      )}

      <p className="mt-1 text-neutral-500">
        تا وقتی مهلت پرداخت ثبت است، «تمدید مهلت دوره»ی شهریه‌ی قبلی غیرفعال است؛ این دو یکی‌اند نه هم‌زمان.
      </p>

      {current.canGrant === false ? (
        <p className="mt-2 font-bold text-neutral-500">تمدید مهلت پرداخت فقط توسط مدیر انجام می‌شود.</p>
      ) : !current.canExtend ? (
        <p className="mt-2 font-bold text-warning-700">{current.reason}</p>
      ) : (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2">
            {PRESET_DAYS.map((d) => (
              <button
                key={d}
                type="button"
                disabled={saving}
                onClick={() => {
                  setDays(d);
                  setCustom("");
                }}
                className={`ui-btn h-8 px-3 text-[11px] ${custom === "" && days === d ? "" : "ui-btn-soft"}`}
              >
                {toPersianDigits(d)} روز
              </button>
            ))}
            <input
              type="number"
              min={minDays}
              max={maxDays}
              value={custom}
              disabled={saving}
              onChange={(e) => setCustom(e.target.value)}
              // این کنترل داخل فرم ثبت شهریه هم می‌نشیند؛ Enter نباید خودِ فرم (ثبت شهریه) را بفرستد
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (!saving) submit();
                }
              }}
              placeholder="روز دلخواه"
              className="h-8 w-28 rounded-xl border border-neutral-200 bg-white px-2 text-xs"
            />
            <button
              type="button"
              disabled={saving}
              onClick={submit}
              className="ui-btn ui-btn-primary inline-flex h-8 items-center px-4 text-[11px]"
            >
              {saving ? "در حال تمدید..." : "تمدید مهلت پرداخت"}
            </button>
          </div>
          {error && <p className="mt-2 text-danger-700">{error}</p>}
          {message && <p className="mt-2 text-success-700">{message}</p>}
        </>
      )}
    </div>
  );
}
