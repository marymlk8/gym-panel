"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const CLASS_TYPES = [
{
value: "PRIVATE",
title: "کلاس خصوصی",
description: "هر نوبت فقط برای یک شاگرد",
},
{
value: "SEMI_PRIVATE",
title: "کلاس نیمه‌خصوصی",
description: "هر نوبت تا سقف ۵ شاگرد",
},
{
value: "GROUP",
title: "کلاس گروهی",
description: "چند شاگرد در برنامه مشترک کلاس",
},
];

export default function NewClassPage() {
const router = useRouter();

const [title, setTitle] = useState("");
const [coachId, setCoachId] = useState("");
const [type, setType] = useState("PRIVATE");
const [tuitionAmount, setTuitionAmount] = useState("");
const [totalSessions, setTotalSessions] = useState("4");

const [coaches, setCoaches] = useState([]);
const [loadingCoaches, setLoadingCoaches] = useState(true);
const [loading, setLoading] = useState(false);
const [message, setMessage] = useState("");

useEffect(() => {
let active = true;


async function fetchCoaches() {
  try {
    const res = await fetch("/api/coaches", {
      cache: "no-store",
    });

    const data = await res.json();

    if (!res.ok) {
      throw new Error(
        data.error || "خطا در دریافت لیست مربیان"
      );
    }

    const list = Array.isArray(data)
      ? data
      : Array.isArray(data.coaches)
      ? data.coaches
      : [];

    if (active) {
      setCoaches(list);
    }
  } catch (err) {
    if (active) {
      setMessage(
        err.message || "امکان دریافت لیست مربیان وجود ندارد"
      );
    }
  } finally {
    if (active) {
      setLoadingCoaches(false);
    }
  }
}

fetchCoaches();

return () => {
  active = false;
};


}, []);

async function handleSubmit(event) {
event.preventDefault();
setMessage("");


const cleanTitle = title.trim();
const parsedCoachId = Number(coachId);
const parsedTuitionAmount = Number(tuitionAmount);
const parsedTotalSessions = Number(totalSessions);

if (!cleanTitle) {
  setMessage("عنوان کلاس را وارد کنید.");
  return;
}

if (!Number.isInteger(parsedCoachId) || parsedCoachId <= 0) {
  setMessage("لطفاً مربی کلاس را انتخاب کنید.");
  return;
}

if (!["PRIVATE", "SEMI_PRIVATE", "GROUP"].includes(type)) {
  setMessage("نوع کلاس معتبر نیست.");
  return;
}

if (
  !Number.isFinite(parsedTuitionAmount) ||
  parsedTuitionAmount <= 0
) {
  setMessage("لطفاً مبلغ شهریه کلاس را وارد کنید.");
  return;
}

if (
  !Number.isInteger(parsedTotalSessions) ||
  parsedTotalSessions <= 0
) {
  setMessage("تعداد جلسات کلاس معتبر نیست.");
  return;
}

try {
  setLoading(true);

  const res = await fetch("/api/classes", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      title: cleanTitle,
      coachId: parsedCoachId,
      type,
      tuitionAmount: parsedTuitionAmount,
      totalSessions: parsedTotalSessions,
    }),
  });

  const data = await res.json();

  if (!res.ok) {
    throw new Error(data.error || "خطا در ثبت کلاس");
  }

  setMessage("کلاس با موفقیت ایجاد شد.");

  setTimeout(() => {
    router.push(`/classes/${data.id}`);
  }, 500);
} catch (err) {
  setMessage(err.message || "خطا در ثبت کلاس");
} finally {
  setLoading(false);
}


}

return ( <main
   dir="rtl"
   className="min-h-screen bg-background px-4 py-8 text-neutral-900 sm:px-6 lg:px-8"
 > <div className="mx-auto w-full max-w-5xl">


    <header className="mb-8">
      <div className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="mb-2 text-[10px] font-black uppercase tracking-[0.22em] text-accent-500">
            CLASSES / CREATE
          </div>

          <h1 className="text-2xl font-black tracking-tight text-neutral-900 sm:text-3xl">
            افزودن کلاس جدید
          </h1>

          <p className="mt-2 max-w-2xl text-sm leading-7 text-neutral-500">
            اطلاعات اصلی کلاس را وارد کنید. برنامه زمانی و نوبت شاگردان
            بعداً از داخل صفحه جزئیات کلاس تنظیم می‌شود.
          </p>
        </div>

        <Link
          href="/classes"
          className="inline-flex w-fit items-center justify-center gap-2 rounded-2xl border border-neutral-200 bg-white px-4 py-3 text-xs font-bold text-neutral-600 shadow-sm transition hover:border-neutral-300 hover:bg-neutral-50"
        >
          <span>→</span>
          بازگشت به کلاس‌ها
        </Link>
      </div>
    </header>

    <form onSubmit={handleSubmit} className="space-y-5">

      <section className="rounded-[28px] border border-neutral-200/80 bg-white p-5 shadow-[0_12px_45px_rgba(15,23,42,0.045)] sm:p-7">
        <div className="mb-6 flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-50 text-sm font-black text-accent-600">
            01
          </div>

          <div>
            <div className="mb-1 text-[10px] font-black uppercase tracking-[0.18em] text-accent-500">
              BASIC INFO
            </div>

            <h2 className="text-base font-black text-neutral-800 sm:text-lg">
              اطلاعات اصلی کلاس
            </h2>

            <p className="mt-1 text-xs leading-6 text-neutral-400">
              عنوان، مربی، شهریه و تعداد جلسات
            </p>
          </div>
        </div>

        <div className="grid gap-5 md:grid-cols-2">

          <div className="md:col-span-2">
            <label
              htmlFor="title"
              className="mb-2.5 block text-xs font-bold text-neutral-600"
            >
              عنوان کلاس *
            </label>

            <input
              id="title"
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="مثلاً بدنسازی بانوان"
              disabled={loading}
              required
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/60 px-4 py-3.5 text-sm text-neutral-800 outline-none transition-all placeholder:text-neutral-400 hover:border-neutral-300 focus:border-accent-400 focus:bg-white focus:ring-4 focus:ring-accent-50"
            />
          </div>

          <div>
            <label
              htmlFor="coach"
              className="mb-2.5 block text-xs font-bold text-neutral-600"
            >
              مربی کلاس *
            </label>

            {loadingCoaches ? (
              <div className="rounded-2xl border border-neutral-200 bg-neutral-50/60 px-4 py-3.5 text-sm text-neutral-500">
                در حال دریافت فهرست مربیان...
              </div>
            ) : coaches.length === 0 ? (
              <div className="rounded-2xl border border-warning-100 bg-warning-50 px-4 py-3.5 text-xs font-bold leading-6 text-warning-700">
                هیچ مربی‌ای یافت نشد. ابتدا یک مربی ثبت کنید.
              </div>
            ) : (
              <select
                id="coach"
                value={coachId}
                onChange={(e) => setCoachId(e.target.value)}
                disabled={loading}
                required
                className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/60 px-4 py-3.5 text-sm text-neutral-800 outline-none transition-all hover:border-neutral-300 focus:border-accent-400 focus:bg-white focus:ring-4 focus:ring-accent-50"
              >
                <option value="">انتخاب مربی</option>

                {coaches.map((coach) => (
                  <option key={coach.id} value={coach.id}>
                    {coach.firstname} {coach.lastname}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div>
            <label
              htmlFor="tuitionAmount"
              className="mb-2.5 block text-xs font-bold text-neutral-600"
            >
              مبلغ شهریه کلاس (تومان) *
            </label>

            <input
              id="tuitionAmount"
              type="number"
              min="1"
              step="1"
              value={tuitionAmount}
              onChange={(e) => setTuitionAmount(e.target.value)}
              placeholder="مثلاً 2000000"
              disabled={loading}
              required
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/60 px-4 py-3.5 text-sm text-neutral-800 outline-none transition-all placeholder:text-neutral-400 hover:border-neutral-300 focus:border-accent-400 focus:bg-white focus:ring-4 focus:ring-accent-50"
            />
          </div>

          <div className="md:col-span-2">
            <label
              htmlFor="totalSessions"
              className="mb-2.5 block text-xs font-bold text-neutral-600"
            >
              تعداد جلسات *
            </label>

            <select
              id="totalSessions"
              value={totalSessions}
              onChange={(e) => setTotalSessions(e.target.value)}
              disabled={loading}
              required
              className="w-full rounded-2xl border border-neutral-200 bg-neutral-50/60 px-4 py-3.5 text-sm text-neutral-800 outline-none transition-all hover:border-neutral-300 focus:border-accent-400 focus:bg-white focus:ring-4 focus:ring-accent-50"
            >
              <option value="4">۴ جلسه</option>
              <option value="8">۸ جلسه</option>
              <option value="12">۱۲ جلسه</option>
              <option value="16">۱۶ جلسه</option>
            </select>
          </div>
        </div>
      </section>

      <section className="rounded-[28px] border border-neutral-200/80 bg-white p-5 shadow-[0_12px_45px_rgba(15,23,42,0.045)] sm:p-7">

        <div className="mb-6 flex items-start gap-4">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-accent-50 text-sm font-black text-accent-600">
            02
          </div>

          <div>
            <div className="mb-1 text-[10px] font-black uppercase tracking-[0.18em] text-accent-500">
              CLASS TYPE
            </div>

            <h2 className="text-base font-black text-neutral-800 sm:text-lg">
              نوع کلاس
            </h2>

            <p className="mt-1 text-xs leading-6 text-neutral-400">
              نوع ساختار برگزاری کلاس را مشخص کنید.
            </p>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          {CLASS_TYPES.map((item) => {
            const selected = type === item.value;

            return (
              <label
                key={item.value}
                className={`cursor-pointer rounded-2xl border p-5 transition ${
                  selected
                    ? "border-accent-400 bg-accent-50/70 ring-4 ring-accent-50"
                    : "border-neutral-200 bg-white hover:border-neutral-300 hover:bg-neutral-50"
                }`}
              >
                <input
                  type="radio"
                  name="classType"
                  value={item.value}
                  checked={selected}
                  onChange={(e) => setType(e.target.value)}
                  className="sr-only"
                />

                <div className="flex items-start gap-3">
                  <div
                    className={`mt-1 h-4 w-4 shrink-0 rounded-full border-2 ${
                      selected
                        ? "border-accent-600 bg-accent-600"
                        : "border-neutral-400"
                    }`}
                  />

                  <div>
                    <div className="font-black text-neutral-800">
                      {item.title}
                    </div>

                    <p className="mt-1 text-xs leading-6 text-neutral-500">
                      {item.description}
                    </p>
                  </div>
                </div>
              </label>
            );
          })}
        </div>
      </section>

      {message && (
        <div
          className={`rounded-2xl border px-4 py-4 text-sm font-bold ${
            message.includes("موفق")
              ? "border-success-100 bg-success-50 text-success-700"
              : "border-danger-100 bg-danger-50 text-danger-700"
          }`}
        >
          {message}
        </div>
      )}

      <section className="rounded-[28px] border border-neutral-200/80 bg-white p-5 shadow-[0_12px_45px_rgba(15,23,42,0.045)] sm:p-7">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">

          <div>
            <div className="text-xs font-black text-neutral-800">
              آماده ثبت کلاس هستید؟
            </div>

            <p className="mt-1 text-xs leading-6 text-neutral-400">
              برنامه زمانی کلاس بعد از ایجاد، از صفحه جزئیات تنظیم می‌شود.
            </p>
          </div>

          <div className="flex flex-col-reverse gap-3 sm:flex-row">

            <Link
              href="/classes"
              className="rounded-2xl border border-neutral-200 bg-white px-6 py-3.5 text-center text-xs font-bold text-neutral-600 transition hover:bg-neutral-50"
            >
              انصراف
            </Link>

            <button
              type="submit"
              disabled={
                loading ||
                loadingCoaches ||
                coaches.length === 0
              }
              className="rounded-2xl bg-accent-600 px-7 py-3.5 text-xs font-black text-white shadow-[0_10px_25px_rgba(124,58,237,0.18)] transition hover:bg-accent-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "در حال ثبت..." : "ثبت کلاس"}
            </button>

          </div>
        </div>
      </section>
    </form>
  </div>
</main>


);
}
