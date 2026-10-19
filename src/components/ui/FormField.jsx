"use client";

import { ChevronDown } from "lucide-react";

export const controlClass =
  "w-full rounded-[var(--radius-control)] border px-4 py-3 text-sm outline-none transition-all duration-200 placeholder:opacity-50 hover:border-[var(--border-strong)] focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--primary)_16%,transparent)] disabled:opacity-50 disabled:cursor-not-allowed";

export function Field({
  label,
  hint,
  error,
  required = false,
  className = "",
  htmlFor,
  children,
}) {
  return (
    <div className={className}>
      {label && (
        <label
          htmlFor={htmlFor}
          style={{ color: "var(--foreground)" }}
          className="mb-2 block text-xs font-bold"
        >
          {label}
          {required && <span className="mr-1 text-red-500">*</span>}
        </label>
      )}
      {children}
      {error ? (
        <p className="mt-1.5 text-xs font-semibold text-red-500">{error}</p>
      ) : hint ? (
        <p
          style={{ color: "var(--text-muted)" }}
          className="mt-1.5 text-[11px] leading-5"
        >
          {hint}
        </p>
      ) : null}
    </div>
  );
}

export function Input({ error = false, className = "", style = {}, ...props }) {
  return (
    <input
      {...props}
      style={{
        backgroundColor: "var(--surface)",
        borderColor: error ? "rgb(239 68 68)" : "var(--border-soft)",
        color: "var(--foreground)",
        ...style,
      }}
      className={`${controlClass} focus:border-[var(--primary)] ${
        error ? "border-red-500 focus:border-red-500" : ""
      } ${className}`}
    />
  );
}

export function Textarea({
  error = false,
  className = "",
  style = {},
  ...props
}) {
  return (
    <textarea
      {...props}
      style={{
        backgroundColor: "var(--surface)",
        borderColor: error ? "rgb(239 68 68)" : "var(--border-soft)",
        color: "var(--foreground)",
        ...style,
      }}
      className={`${controlClass} min-h-24 resize-none leading-7 focus:border-[var(--primary)] ${
        error ? "border-red-500" : ""
      } ${className}`}
    />
  );
}

export function Select({
  options = [],
  empty,
  error = false,
  className = "",
  children,
  style = {},
  ...props
}) {
  return (
    <div className="relative">
      <select
        {...props}
        style={{
          backgroundColor: "var(--surface)",
          borderColor: error ? "rgb(239 68 68)" : "var(--border-soft)",
          color: "var(--foreground)",
          ...style,
        }}
        className={`${controlClass} appearance-none pl-10 focus:border-[var(--primary)] ${
          error ? "border-red-500" : ""
        } ${className}`}
      >
        {empty !== undefined && (
          <option
            value=""
            style={{
              backgroundColor: "var(--surface)",
              color: "var(--foreground)",
            }}
          >
            {empty}
          </option>
        )}
        {children ??
          options.map(([value, label]) => (
            <option
              key={value}
              value={value}
              style={{
                backgroundColor: "var(--surface)",
                color: "var(--foreground)",
              }}
            >
              {label}
            </option>
          ))}
      </select>
      <ChevronDown
        size={16}
        style={{ color: "var(--text-muted)" }}
        className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 opacity-70"
      />
    </div>
  );
}
