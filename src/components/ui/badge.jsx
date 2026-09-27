import React from "react";

const variants = {
  brand: "bg-primary-50 text-primary-800",
  accent: "bg-primary-100 text-primary-900",
  premium: "bg-premium-50 text-premium-800",
  success: "bg-success-50 text-success-800",
  warning: "bg-warning-50 text-warning-800",
  danger: "bg-danger-50 text-danger-800",
  info: "bg-primary-50 text-primary-800",
  neutral: "bg-neutral-100 text-neutral-700",
};

export default function Badge({ variant = "neutral", children, className = "" }) {
  return <span className={["inline-flex items-center gap-1 rounded-full border border-transparent px-2.5 py-1 text-xs font-bold", variants[variant] || variants.neutral, className].join(" ")}>{children}</span>;
}
