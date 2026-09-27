"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";

const variants = {
  primary:
    "bg-primary-800 text-white shadow-sm hover:bg-primary-900 focus-visible:ring-primary-200",
  secondary:
    "border border-border bg-white text-neutral-700 hover:border-primary-200 hover:bg-primary-50",
  premium:
    "bg-premium-600 text-white shadow-sm hover:bg-premium-700 focus-visible:ring-premium-200",
  ghost:
    "text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900",
  danger:
    "border border-danger-200 bg-white text-danger-700 hover:bg-danger-50",
};

const sizes = {
  sm: "min-h-10 px-4 text-xs",
  md: "min-h-11 px-5 text-sm",
  lg: "min-h-12 px-7 text-sm",
};

export default function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  disabled = false,
  fullWidth = false,
  icon = null,
  href,
  asChild,
  className = "",
  ...props
}) {
  const classes = `inline-flex items-center justify-center gap-2 rounded-2xl font-bold transition-all duration-200 focus:outline-none focus-visible:ring-4 disabled:cursor-not-allowed disabled:opacity-50 ${
    variants[variant]
  } ${sizes[size]} ${fullWidth ? "w-full" : ""} ${className}`;

  const content = (
    <>
      {loading ? (
        <Loader2 size={17} className="animate-spin" />
      ) : (
        icon
      )}
      {children}
    </>
  );

  if (href) {
    return (
      <Link href={href} className={classes} {...props}>
        {content}
      </Link>
    );
  }

  return (
    <button
      {...props}
      disabled={disabled || loading}
      className={classes}
    >
      {content}
    </button>
  );
}
