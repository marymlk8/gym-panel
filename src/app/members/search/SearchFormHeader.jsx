"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { toEnglishDigits } from "@/lib/formatters";

export default function SearchFormHeader() {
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
      if (/^\d+$/.test(search) && search.length < 5) {
        router.push(`/members/${search}`);
        return;
      }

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
    <div className="relative w-full max-w-[320px]" dir="rtl">
      <form onSubmit={handleSearch}>
        <div
          className="
            flex min-h-11 items-center rounded-2xl
            border border-[var(--border-soft)]
            bg-[var(--surface-muted)] px-3.5
            transition-all duration-200
            focus-within:border-[var(--primary)]
            focus-within:bg-[var(--surface)]
            focus-within:ring-4 focus-within:ring-[var(--primary)]/15
          "
        >
          <Search size={18} className="shrink-0 text-[var(--text-muted)]" />

          <input
            type="text"
            placeholder="جستجوی شاگرد"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setMessage("");
              setResults([]);
            }}
            className="
              mr-2 w-full bg-transparent
              text-xs font-medium text-[var(--foreground)]
              outline-none
              placeholder:text-[var(--text-muted)]/70
            "
          />
        </div>
      </form>

      {message && (
        <div
          className="
            absolute right-0 top-13 z-50 w-full
            rounded-2xl border border-rose-500/20
            bg-[var(--surface)] p-3.5
            text-xs font-medium text-rose-500
            shadow-lg
          "
        >
          {message}
        </div>
      )}

      {results.length > 0 && (
        <div
          className="
            absolute right-0 top-13 z-50 w-full overflow-hidden
            rounded-2xl border border-[var(--border-soft)]
            bg-[var(--surface)] shadow-xl
          "
        >
          <ul className="max-h-64 divide-y divide-[var(--border-soft)] overflow-y-auto">
            {results.map((member) => (
              <li key={member.id}>
                <button
                  type="button"
                  onClick={() => router.push(`/members/${member.id}`)}
                  className="
                    flex w-full items-center justify-between
                    px-4 py-3.5 text-right
                    transition-colors
                    hover:bg-[var(--surface-muted)]
                  "
                >
                  <span className="text-xs font-bold text-[var(--foreground)]">
                    {member.firstname} {member.lastname}
                  </span>

                  <span
                    className="
                      rounded-lg border border-[var(--border-soft)]
                      bg-[var(--surface-muted)]
                      px-2 py-1 text-[11px]
                      font-medium text-[var(--text-muted)]
                    "
                  >
                    #{member.id}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
