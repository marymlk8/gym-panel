"use client";

import { ChevronDown } from "lucide-react";

const base = "w-full rounded-2xl border border-border bg-white px-4 py-3.5 text-sm text-neutral-800 outline-none transition-all duration-200 placeholder:text-neutral-400 hover:border-border-strong focus:border-primary-600 focus:bg-white focus:ring-4 focus:ring-primary-100";

export function Field({ label, hint, required = false, className = "", children }) {
  return (
    <div className={className}>
      <label className="mb-2.5 block text-xs font-bold text-neutral-700">
        {label}
        {required && <span className="mr-1 text-danger-600">*</span>}
      </label>
      {children}
      {hint && <p className="mt-2 text-[11px] leading-5 text-text-muted">{hint}</p>}
    </div>
  );
}

export function Input({ className = "", ...props }) {
  return <input {...props} className={`${base} ${className}`} />;
}

export function Textarea({ className = "", ...props }) {
  return <textarea {...props} className={`${base} resize-none leading-7 ${className}`} />;
}

export function Select({ options = [], empty, className = "", children, ...props }) {
  return (
    <div className="relative">
      <select {...props} className={`${base} appearance-none pl-11 ${className}`}>
        {empty !== undefined && <option value="">{empty}</option>}
        {children ?? options.map(([value, label]) => (
          <option key={value} value={value}>{label}</option>
        ))}
      </select>
      <ChevronDown size={16} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-neutral-400" />
    </div>
  );
}
