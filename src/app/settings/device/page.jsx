"use client";

import { useState } from "react";

export default function DeviceRegistrationPage() {
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function registerDevice() {
    setLoading(true);
    setMessage("");
    setError("");

    try {
      const response = await fetch("/api/auth/register-device", { method: "POST" });
      const data = await response.json();

      if (!response.ok) {
        if (data.error === "UNAUTHORIZED") setError("ابتدا باید وارد حساب مدیر شوید.");
        else if (data.error === "FORBIDDEN") setError("فقط مدیر اجازه ثبت دستگاه را دارد.");
        else if (data.error === "RECEPTION_USER_NOT_FOUND") setError("حساب پذیرش پیدا نشد.");
        else setError("ثبت دستگاه انجام نشد.");
        return;
      }

      setMessage(data.message);
    } catch (err) {
      console.error(err);
      setError("ارتباط با سرور برقرار نشد.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 py-8" dir="rtl">
      <div className="rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-6 shadow-sm">
        <h1 className="text-2xl font-extrabold text-[var(--foreground)]">ثبت دستگاه پذیرش</h1>
        <p className="mt-3 leading-7 text-[var(--text-muted)]">
          با ثبت این دستگاه، حساب پذیرش فقط از همین مرورگر می‌تواند وارد سیستم شود.
        </p>

        <div className="mt-6 rounded-2xl bg-warning-50 p-4 text-sm leading-7 text-warning-800">
          <strong>توجه:</strong> این عملیات را فقط روی دستگاهی انجام دهید که قرار است دستگاه مجاز پذیرش باشد.
        </div>

        <button
          type="button"
          onClick={registerDevice}
          disabled={loading}
          className="mt-6 w-full rounded-2xl bg-[var(--primary)] px-5 py-3 font-bold text-white transition hover:bg-[var(--primary-hover)] disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "در حال ثبت دستگاه..." : "ثبت این دستگاه برای پذیرش"}
        </button>

        {message && (
          <div className="mt-5 rounded-2xl bg-success-50 p-4 text-sm font-bold leading-7 text-success-700">{message}</div>
        )}
        {error && (
          <div className="mt-5 rounded-2xl bg-danger-50 p-4 text-sm font-bold leading-7 text-danger-700">{error}</div>
        )}
      </div>
    </main>
  );
}
