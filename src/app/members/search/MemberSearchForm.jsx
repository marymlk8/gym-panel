
"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { toEnglishDigits } from "@/lib/formatters";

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
      // اگر ورودی فقط عددی و کوتاه بود، به صفحه شاگرد برو
      if (/^\d+$/.test(search) && search.length < 5) {
        router.push(`/members/${search}`);
        return;
      }

      // جستجو در API
      const res = await fetch(
        `/api/members/search?q=${encodeURIComponent(search)}`
      );

      const data = await res.json();

      if (res.ok && data.length > 0) {
        setResults(data);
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
            className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground"
          />

          <input
            type="text"
            placeholder="نام، کد ملی یا شناسه شاگرد را وارد کنید..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full rounded-2xl border border-border bg-surface-muted py-3.5 pl-4 pr-11 text-sm text-foreground outline-none transition-all duration-200 placeholder:text-muted-foreground hover:border-primary-200 focus:border-primary-600 focus:bg-white focus:ring-4 focus:ring-primary-100"
          />
        </div>

        <button
          type="submit"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-2xl bg-primary-800 px-6 text-sm font-bold text-white shadow-sm transition-all duration-200 hover:bg-primary-900 hover:shadow-md focus:outline-none focus:ring-4 focus:ring-primary-100"
        >
          <Search size={17} />
          جستجو
        </button>
      </form>

      {message && (
        <p className="mt-3 rounded-2xl border border-danger-200 bg-danger-50 px-4 py-3 text-sm font-medium text-danger-700">
          {message}
        </p>
      )}

      {results.length > 0 && (
        <ul className="mt-3 overflow-hidden rounded-2xl border border-border bg-surface">
          {results.map((member) => (
            <li
              key={member.id}
              onClick={() => router.push(`/members/${member.id}`)}
              className="flex cursor-pointer items-center justify-between border-b border-border px-4 py-3.5 transition-colors last:border-b-0 hover:bg-primary-50/60"
            >
              <span className="text-sm font-semibold text-foreground">
                {member.firstname} {member.lastname}
              </span>

              <span className="rounded-xl border border-border bg-surface-muted px-2.5 py-1 text-xs font-medium text-muted-foreground">
                #{member.id}
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
