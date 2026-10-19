import React from "react";
import { CheckCircle2, AlertTriangle, AlertCircle, Info } from "lucide-react";

export default function Alert({ children, variant = "info", className = "" }) {
  const styles = {
    info: "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    success:
      "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    warning:
      "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    danger:
      "border-rose-500/25 bg-rose-500/10 text-rose-700 dark:text-rose-300",
  };

  const icons = {
    info: Info,
    success: CheckCircle2,
    warning: AlertTriangle,
    danger: AlertCircle,
  };

  const Icon = icons[variant] || icons.info;

  return (
    <div
      role={variant === "danger" ? "alert" : "status"}
      className={`flex items-start gap-3 anim-in rounded-2xl border px-4 py-3.5 text-xs font-semibold leading-6 backdrop-blur-xs transition-colors ${
        styles[variant] || styles.info
      } ${className}`}
    >
      <Icon size={18} className="mt-0.5 shrink-0 opacity-90" aria-hidden="true" />
      <div className="flex-1">{children}</div>
    </div>
  );
}
