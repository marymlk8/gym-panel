import React from "react";
import Card from "./Card";

const accents = {
  brand: "bg-primary-50 text-primary-700",
  accent: "bg-primary-100 text-primary-900",
  premium: "bg-premium-50 text-premium-700",
};

export default function StatCard({ label, value, description, icon, accent = "brand" }) {
  return (
    <Card className="relative overflow-hidden">
      <div className="flex items-start justify-between gap-4">
        <div>
          <div className="text-xs font-bold text-text-muted">{label}</div>
          <div className="mt-2 text-2xl font-black tracking-tight text-text">{value}</div>
          {description && <div className="mt-1 text-xs text-text-muted">{description}</div>}
        </div>
        {icon && (
          <div className={["flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl", accents[accent] || accents.brand].join(" ")}>
            {icon}
          </div>
        )}
      </div>
    </Card>
  );
}
