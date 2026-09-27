import { CheckCircle2, CircleAlert } from "lucide-react";

export default function Alert({ children, variant = "info", className = "" }) {
  const styles = {
    info: "border-primary-200 bg-primary-50 text-primary-800",
    success: "border-success-200 bg-success-50 text-success-800",
    danger: "border-danger-200 bg-danger-50 text-danger-800",
    warning: "border-warning-200 bg-warning-50 text-warning-800",
  };
  const Icon = variant === "success" ? CheckCircle2 : CircleAlert;
  return (
    <div className={`flex items-start gap-3 rounded-2xl border px-4 py-3.5 text-xs leading-6 font-semibold ${styles[variant]} ${className}`}>
      <Icon size={18} className="mt-0.5 shrink-0" />
      <div>{children}</div>
    </div>
  );
}
