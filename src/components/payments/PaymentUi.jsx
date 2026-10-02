import { Card, Badge } from "@/components/ui";

export function PaymentMethodBadge({ method }) {
  const labels = { CASH: ["نقدی", "success"], ONLINE: ["آنلاین", "brand"], POS: ["کارتخوان", "premium"] };
  const [label, variant] = labels[method] || [method || "نامشخص", "neutral"];
  return <Badge variant={variant}>{label}</Badge>;
}

export function StatCard({ title, value, description, icon: Icon, iconClassName = "bg-primary-50 text-primary-700" }) {
  return <Card padding="p-5"><div className="flex items-start justify-between gap-4"><div><p className="text-xs font-bold text-text-muted">{title}</p><p className="mt-3 text-2xl font-extrabold text-text">{value}</p>{description && <p className="mt-2 text-xs font-medium text-text-muted">{description}</p>}</div>{Icon && <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl ${iconClassName}`}><Icon size={21}/></div>}</div></Card>;
}
