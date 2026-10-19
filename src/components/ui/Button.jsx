"use client";

import Link from "next/link";
import { Loader2 } from "lucide-react";

const variants = {
  primary: "ui-btn-primary",
  secondary: "",
  premium: "ui-btn-premium",
  soft: "ui-btn-soft",
  ghost: "ui-btn-ghost",
  danger: "ui-btn-danger",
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

  const classes = `ui-btn ${
    variant in variants ? variants[variant] : variants.primary
  } ${sizes[size] || sizes.md} ${fullWidth ? "w-full" : ""} ${
    isInactive ? "cursor-not-allowed opacity-50 pointer-events-none" : "cursor-pointer"
  } ${className}`;

  const content = (
    <>
      {loading ? (
        <Loader2 size={16} className="animate-spin shrink-0" aria-hidden="true" />
      ) : icon ? (
        <span className="shrink-0" aria-hidden="true">{icon}</span>
      ) : null}
      <span>{children}</span>
    </>
  );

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

  return (
    <button type={type} disabled={isInactive} aria-busy={loading} className={classes} {...props}>
      {content}
    </button>
  );
}
