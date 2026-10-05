"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { formatPersianNumber, toEnglishDigits } from "@/lib/formatters";

export default function MemberSearchForm() {
  const router = useRouter();

  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [message, setMessage] = useState("");

  async function handleSearch(e) {
    e.preventDefault();

    setMessage("");
    setResults([]);

    const search = toEnglishDigits(query.trim());

    if (!search) {
      setMessage("لطفاً نام یا شناسه شاگرد را وارد کنید.");
      return;
    }

    try {
      // اگر ورودی فقط عددی و کوتاه بود، مستقیماً به صفحه شاگرد هدایت شود
      if (/^\d+$/.test(search) && search.length < 5) {
        router.push(`/members/${search}`);
        return;
      }

      // جستجو در API
      const res = await fetch(
        `/api/members?search=${encodeURIComponent(search)}&pageSize=8`,
        { cache: "no-store" }
      );

      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        setMessage(data?.error || "خطا در جستجوی شاگرد.");
        return;
      }

      const list = Array.isArray(data?.members) ? data.members : [];

      if (list.length > 0) {
        setResults(list);
      } else {
        setMessage("شاگردی با این مشخصات پیدا نشد.");
      }
    } catch (err) {
      console.error(err);
      setMessage("خطا در ارتباط با سرور.");
    }
  }

  return (
    <div className="w-full">
      <form
        onSubmit={handleSearch}
        className="flex flex-col gap-3 sm:flex-row"
      >
        <div className="relative flex-1">
          <Search
            size={18}
            className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-[var(--text-muted)]"
          />

          <input
            type="text"
            placeholder="نام، کد ملی یا شناسه شاگرد را وارد کنید..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-muted)]/60 py-3.5 pl-4 pr-11 text-sm font-medium text-[var(--foreground)] outline-none transition-all placeholder:text-[var(--text-muted)]/60 focus:border-[var(--primary)] focus:bg-[var(--surface)] focus:ring-2 focus:ring-[var(--primary)]/15"
          />
        </div>

        <button
          type="submit"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-[var(--primary)] px-6 text-sm font-bold text-white shadow-sm transition-all hover:opacity-95 focus:outline-none focus:ring-2 focus:ring-[var(--primary)]/20 active:scale-[0.98]"
        >
          <Search size={17} />
          جستجو
        </button>
      </form>

      {message && (
        <div className="mt-3 rounded-2xl border border-rose-500/20 bg-rose-500/10 px-4 py-3 text-sm font-bold text-rose-500 transition-all">
          {message}
        </div>
      )}

      {results.length > 0 && (
        <ul className="mt-3 overflow-hidden rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] shadow-sm">
          {results.map((member) => (
            <li
              key={member.id}
              onClick={() => router.push(`/members/${member.id}`)}
              className="flex cursor-pointer items-center justify-between border-b border-[var(--border-soft)] px-4 py-3.5 transition-colors last:border-b-0 hover:bg-[var(--surface-muted)]"
            >
              <span className="text-sm font-bold text-[var(--foreground)]">
                {member.firstname} {member.lastname}
              </span>

              <span className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface-muted)] px-2.5 py-1 text-xs font-bold text-[var(--text-muted)]">
                #{formatPersianNumber(member.id)}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
