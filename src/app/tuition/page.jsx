"use client";
import { useState } from "react";

export default function TuitionForm({ memberId, coachId }) {
  const [amount, setAmount] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("CASH");
  const [note, setNote] = useState("");
  const [message, setMessage] = useState("");

  async function handleSubmit(e) {
    e.preventDefault();
    setMessage("");

    try {
      const res = await fetch("/api/tuitions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memberId: Number(memberId),
          coachId: Number(coachId),
          amount: Number(amount),
          paymentMethod,
          note,
        }),
      });

      const data = await res.json();
      if (res.ok) {
        setMessage("✅ شهریه با موفقیت ثبت شد");
        setAmount("");
        setNote("");
      } else {
        setMessage(`❌ ${data.error || "خطا در ثبت شهریه"}`);
      }
    } catch (err) {
      console.error("TuitionForm error:", err);
      setMessage("❌ خطا در اتصال به سرور");
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-3 bg-neutral-100 p-4 rounded">
      <h2 className="text-lg font-bold">ثبت شهریه جدید</h2>

      <label className="block">
        مبلغ:
        <input
          type="number"
          value={amount}
          onChange={(e) => setAmount(e.target.value)}
          className="border rounded px-2 py-1 ml-2"
          required
        />
      </label>

      <label className="block">
        روش پرداخت:
        <select
          value={paymentMethod}
          onChange={(e) => setPaymentMethod(e.target.value)}
          className="border rounded px-2 py-1 ml-2"
        >
          <option value="CASH">نقدی</option>
          <option value="ONLINE">آنلاین</option>
          <option value="POS">کارتخوان</option>
        </select>
      </label>

      <label className="block">
        توضیح (اختیاری):
        <input
          type="text"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="border rounded px-2 py-1 ml-2"
        />
      </label>

      <button
        type="submit"
        className="bg-info-500 text-white px-3 py-1 rounded hover:bg-info-600"
      >
        ثبت شهریه
      </button>

      {message && <p className="mt-2 text-sm">{message}</p>}
    </form>
  );
}

