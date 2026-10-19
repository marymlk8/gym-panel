"use client";

import { CalendarDays } from "lucide-react";
import { Input } from "@/components/ui";

// ورودی تاریخ شمسی (۱۴۰۵/۰۷/۱۲) با همان الگوی صفحه‌ی گزارش پرداخت‌ها
export default function JalaliDateInput({ value, onChange, ...props }) {
  return (
    <div className="relative">
      <CalendarDays
        size={17}
        style={{ color: "var(--text-muted)" }}
        className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
      />
      <Input
        dir="ltr"
        inputMode="numeric"
        autoComplete="off"
        placeholder="1405/07/12"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="pr-11 text-center"
        {...props}
      />
    </div>
  );
}
