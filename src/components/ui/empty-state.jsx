import React from "react";
import { renderIcon } from "./renderIcon";
import ImageSlot from "./ImageSlot";

/* image: اگر بدهی (مثلاً "/images/empty.webp") به‌جای آیکون، عکس نشان داده می‌شود */
export default function EmptyState({ icon, title, description, action, image }) {
  return (
    <div className="anim-in flex flex-col items-center justify-center rounded-3xl border border-dashed border-[var(--border)] bg-[var(--surface)] px-6 py-12 text-center transition-colors">
      {image ? (
        <ImageSlot src={image} alt="" className="mb-5 h-36 w-52" rounded="rounded-2xl" />
      ) : (
        icon && (
          <div className="anim-float mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[var(--primary-soft)] text-[var(--primary)]">
            {renderIcon(icon, 24)}
          </div>
        )
      )}
      <h3 className="text-sm font-extrabold text-[var(--foreground)]">{title}</h3>
      {description && <p className="mt-2 max-w-md text-xs leading-6 text-[var(--text-muted)]">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}
