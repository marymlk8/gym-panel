import Image from "next/image";
import React from "react";

export default function Avatar({ src, name = "", size = "md" }) {
  const sizes = {
    sm: "h-8 w-8 text-xs",
    md: "h-10 w-10 text-sm",
    lg: "h-14 w-14 text-base",
    xl: "h-20 w-20 text-xl",
  };

  const initials = name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((x) => x[0])
    .join("");

  return src ? (
    <Image
      src={src}
      alt={name}
      width={80}
      height={80}
      unoptimized
      className={[sizes[size], "rounded-full object-cover ring-2 ring-[var(--surface)] shadow-sm"].join(" ")}
    />
  ) : (
    <div
      className={[
        sizes[size],
        "flex items-center justify-center rounded-full bg-[image:var(--grad-brand)] font-extrabold text-white ring-2 ring-[var(--surface)] shadow-sm",
      ].join(" ")}
    >
      {initials || "?"}
    </div>
  );
}
