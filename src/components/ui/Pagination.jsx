"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";

export default function Pagination({ page, totalPages, basePath, query = {} }) {
  if (!totalPages || totalPages <= 1) return null;
  const makeHref = (p) => {
    const params = new URLSearchParams();
    Object.entries(query).forEach(([key, value]) => {
      if (value !== undefined && value !== null && String(value) !== "") params.set(key, String(value));
    });
    params.set("page", String(p));
    return `${basePath}?${params.toString()}`;
  };
  const pages = [];
  const start = Math.max(1, page - 2);
  const end = Math.min(totalPages, page + 2);
  for (let p=start; p<=end; p++) pages.push(p);
  return (
    <nav dir="rtl" className="mt-7 flex items-center justify-center gap-2" aria-label="صفحه‌بندی">
      {page > 1 && <Link href={makeHref(page-1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-[var(--surface)] text-neutral-600 shadow-sm hover:bg-neutral-50"><ChevronRight size={17}/></Link>}
      {pages.map(p => <Link key={p} href={makeHref(p)} className={`flex h-10 min-w-10 items-center justify-center rounded-xl px-3 text-sm font-bold ${p===page ? "bg-primary-600 text-white" : "border border-neutral-200 bg-[var(--surface)] text-neutral-600 hover:bg-neutral-50"}`}>{p}</Link>)}
      {page < totalPages && <Link href={makeHref(page+1)} className="flex h-10 w-10 items-center justify-center rounded-xl border border-neutral-200 bg-[var(--surface)] text-neutral-600 shadow-sm hover:bg-neutral-50"><ChevronLeft size={17}/></Link>}
    </nav>
  );
}
