"use client";

import { useEffect, useState } from "react";

export default function FoodRequestsPage() {
  const [pending, setPending] = useState([]);
  const [loading, setLoading] = useState(true);
  const [actingId, setActingId] = useState(null);
  const [error, setError] = useState("");

  async function loadPending() {
    try {
      setLoading(true);
      setError("");
      const res = await fetch("/api/nutrition-foods?status=pending", {
        cache: "no-store",
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "دریافت لیست انجام نشد.");
      }
      setPending(Array.isArray(data) ? data : []);
    } catch (e) {
      setError(e.message || "خطا در دریافت لیست.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    const timer = setTimeout(() => {
      void loadPending();
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  async function handleAction(id, action) {
    if (
      !confirm(
        action === "APPROVE"
          ? "آیا این ماده غذایی تأیید و وارد بانک سراسری شود؟"
          : "آیا این مورد رد شود؟"
      )
    )
      return;

    try {
      setActingId(id);
      const res = await fetch(`/api/nutrition-foods/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data?.error || "خطا در انجام عملیات");
      setPending((prev) => prev.filter((item) => item.id !== id));
    } catch (err) {
      alert(err.message || "خطای ارتباط با سرور");
    } finally {
      setActingId(null);
    }
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-bold text-slate-800">
            مواد غذایی در انتظار تأیید
          </h1>
          <p className="text-xs text-slate-500 mt-1">
            مربیان می‌توانند حین ساخت برنامه غذایی، ماده جدیدی اضافه کنند که
            بلافاصله در همان برنامه قابل استفاده است؛ اینجا تأیید می‌کنید تا
            در بانک سراسری (لیست همه مربی‌ها) هم قرار بگیرد.
          </p>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        <table className="w-full text-right text-sm">
          <thead className="bg-slate-50 text-slate-600 text-xs font-semibold border-b">
            <tr>
              <th className="p-4">نام</th>
              <th className="p-4">ثبت‌کننده</th>
              <th className="p-4">تاریخ ثبت</th>
              <th className="p-4 text-center">عملیات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading ? (
              <tr>
                <td colSpan="4" className="p-6 text-center text-slate-400">
                  در حال بارگذاری...
                </td>
              </tr>
            ) : error ? (
              <tr>
                <td colSpan="4" className="p-6 text-center text-rose-500">
                  {error}
                </td>
              </tr>
            ) : pending.length === 0 ? (
              <tr>
                <td colSpan="4" className="p-6 text-center text-slate-400">
                  هیچ موردی در انتظار تأیید نیست.
                </td>
              </tr>
            ) : (
              pending.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/50 transition">
                  <td className="p-4 font-bold text-slate-800">
                    {item.name}
                  </td>
                  <td className="p-4 text-slate-600">
                    {item.createdBy?.username || "مربی"}
                  </td>
                  <td className="p-4 text-slate-500 text-xs">
                    {item.createdAt
                      ? new Date(item.createdAt).toLocaleDateString("fa-IR")
                      : "—"}
                  </td>
                  <td className="p-4 text-center">
                    <div className="flex items-center justify-center gap-2">
                      <button
                        disabled={actingId === item.id}
                        onClick={() => handleAction(item.id, "APPROVE")}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs px-3 py-1.5 rounded-lg font-medium transition disabled:opacity-50"
                      >
                        تأیید و افزودن
                      </button>
                      <button
                        disabled={actingId === item.id}
                        onClick={() => handleAction(item.id, "REJECT")}
                        className="bg-rose-50 hover:bg-rose-100 text-rose-600 text-xs px-3 py-1.5 rounded-lg font-medium transition disabled:opacity-50"
                      >
                        رد
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
