import React from "react";
import { renderIcon } from "./renderIcon";

export default function EmptyState({ icon, title, description, action }) {
  return (
    <div
      style={{
        backgroundColor: "var(--surface)",
        borderColor: "var(--border-soft)",
      }}
      className="flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-12 text-center transition-colors"
    >
      {icon && (
        <div
          style={{
            backgroundColor: "var(--surface-muted)",
            color: "var(--primary-800)",
          }}
          className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl shadow-sm"
        >
          {renderIcon(icon, 22)}
        </div>
      )}

      <h3
        style={{ color: "var(--foreground)" }}
        className="text-sm font-extrabold"
      >
        {title}
      </h3>

      {description && (
        <p
          style={{ color: "var(--text-muted)" }}
          className="mt-2 max-w-md text-xs leading-6"
        >
          {description}
        </p>
      )}

      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
