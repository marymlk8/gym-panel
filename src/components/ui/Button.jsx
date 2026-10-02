"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";

const variants = {
  primary:
    "bg-[var(--primary-800)] text-white shadow-sm hover:brightness-110 active:brightness-95",
  secondary:
    "border border-[var(--border-soft)] bg-[var(--surface)] text-[var(--foreground)] hover:bg-[var(--surface-muted)] hover:border-[var(--primary-800)]",
  premium:
    "bg-gradient-to-r from-amber-500 to-amber-600 text-white shadow-sm hover:brightness-110 active:brightness-95",
  soft:
    "bg-[var(--surface-muted)] text-[var(--primary-800)] hover:brightness-95 dark:hover:brightness-125",
  ghost:
    "text-[var(--text-muted)] hover:bg-[var(--surface-muted)] hover:text-[var(--foreground)]",
  danger:
    "border border-red-500/20 bg-red-500/10 text-red-500 hover:bg-red-500/20 active:bg-red-500/30",
};

const sizes = {
  sm: "min-h-9 px-3.5 text-xs",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-12 px-6 text-sm",
};

export default function Button({
  children,
  variant = "primary",
  size = "md",
  type = "button",
  loading = false,
  disabled = false,
  fullWidth = false,
  icon = null,
  href,
  className = "",
  asChild, // جذب پراپ جهت جلوگیری از خطای DOM
  ...props
}) {
  const isInactive = disabled || loading;

  const classes = `inline-flex items-center justify-center gap-2 rounded-xl font-bold transition-all duration-150 select-none ${
    variants[variant] || variants.primary
  } ${sizes[size] || sizes.md} ${fullWidth ? "w-full" : ""} ${
    isInactive
      ? "cursor-not-allowed opacity-50 pointer-events-none"
      : "cursor-pointer"
  } ${className}`;

  const content = (
    <>
      {loading ? (
        <Loader2
          size={16}
          className="animate-spin shrink-0"
          aria-hidden="true"
        />
      ) : icon ? (
        <span className="shrink-0" aria-hidden="true">
          {icon}
        </span>
      ) : null}
      <span>{children}</span>
    </>
  );

  // رندر به عنوان لینک با رعایت امنیت و دسترسی‌پذیری
  if (href) {
    return (
      <Link
        href={isInactive ? "#" : href}
        className={classes}
        aria-disabled={isInactive}
        tabIndex={isInactive ? -1 : undefined}
        onClick={(e) => {
          if (isInactive) {
            e.preventDefault();
            return;
          }
          props.onClick?.(e);
        }}
        {...props}
      >
        {content}
      </Link>
    );
  }

  // رندر به عنوان دکمه فرم/اکشن
  return (
    <button
      type={type}
      disabled={isInactive}
      aria-busy={loading}
      className={classes}
      {...props}
    >
      {content}
    </button>
  );
}
