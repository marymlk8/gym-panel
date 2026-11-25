"use client";

import React, { useState } from "react";
import { Clock3 } from "lucide-react";
import { toPersianDigits } from "@/lib/formatters";
import { useGraceState } from "./useGraceState";

const PRESET_DAYS = [3, 7, 10, 14];

/**
 * «اعطای مهلت پرداخت» در همان صفحه‌ای که شهریه ثبت می‌شود.
 *
 * مثال: شاگرد تازه ثبت‌نام کرده و می‌گوید «شهریه را هفته‌ی بعد می‌آورم».
 * مدیر چند روز مهلت می‌دهد؛ دوره همین حالا فعال می‌شود و شاگرد می‌تواند در کلاس شرکت کند.
 *
 * فقط وقتی نمایش داده می‌شود که شاگرد در این کلاس نه دوره‌ی پرداخت‌شده‌ی زنده دارد و نه مهلت
 * (وضعیت NONE). اگر مهلت دارد، همان‌جا «تمدید مهلت پرداخت» (GraceExtendControl) نمایش داده می‌شود.
 *
 * فقط ادمین می‌تواند مهلت بدهد؛ برای بقیه فقط یک توضیح نمایش داده می‌شود تا دلیلِ نبودنِ دکمه معلوم باشد.
 *
 * props: memberId, classId, grace (نتیجه‌ی useGraceState از بیرون؛ اختیاری), onDone
 */
export default function GraceGrantControl({ memberId, classId, grace: graceProp, onDone }) {
  const [days, setDays] = useState(7);
  const [custom, setCustom] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const own = useGraceState(memberId, classId, { skip: Boolean(graceProp) });
  const current = (graceProp ?? own).data;

  if (!current || current.state !== "NONE") return null;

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
      if (!res.ok) throw new Error(data.error || "خطا در اعطای مهلت پرداخت.");

      setMessage(data.message || "مهلت پرداخت داده شد.");
      if (onDone) onDone(data);
      else window.location.reload();
    } catch (e) {
      setError(e.message || "خطا در اعطای مهلت پرداخت.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ui-card-muted mt-3 p-4 text-xs" dir="rtl">
      <p className="flex items-center gap-1.5 font-bold text-neutral-800">
        <Clock3 size={14} />
        مهلت پرداخت (شاگرد شهریه را بعداً می‌آورد)
      </p>

      <p className="mt-1 leading-6 text-neutral-600">
        اگر شاگرد می‌گوید شهریه را بعداً (مثلاً هفته‌ی بعد) پرداخت می‌کند، می‌توانید چند روز مهلت بدهید. دوره همین حالا
        فعال می‌شود و شاگرد می‌تواند در کلاس شرکت کند؛ تا پایان مهلت باید شهریه پرداخت شود.
      </p>

      {current.canGrant === false ? (
        <p className="mt-2 font-bold text-neutral-500">اعطای مهلت پرداخت فقط توسط مدیر انجام می‌شود.</p>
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
              // داخل فرم ثبت شهریه است؛ Enter نباید خودِ فرم (ثبت شهریه) را بفرستد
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
              {saving ? "در حال ثبت..." : "اعطای مهلت پرداخت"}
            </button>
          </div>
          {error && <p className="mt-2 text-danger-700">{error}</p>}
          {message && <p className="mt-2 text-success-700">{message}</p>}
        </>
      )}
    </div>
  );
}
