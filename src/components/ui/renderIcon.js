import React from "react";

/* هم المنت (<X />) و هم کامپوننت (X، از جمله ForwardRef آیکون‌های lucide) را می‌پذیرد */
export function renderIcon(icon, size = 19) {
  if (!icon) return null;
  if (React.isValidElement(icon)) return icon;
  return React.createElement(icon, { size });
}
