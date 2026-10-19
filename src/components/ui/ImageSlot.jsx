"use client";

import { useEffect, useRef, useState } from "react";
import { Dumbbell } from "lucide-react";

/**
 * جای عکس — هر جای پنل که عکس می‌خواهی، فقط src بده.
 * اگر src نباشد یا فایل پیدا نشود، یک پس‌زمینه‌ی گرادیانی متحرک نشان می‌دهد
 * (یعنی بدون عکس هم صفحه خالی/خراب دیده نمی‌شود).
 *
 *   <ImageSlot src="/images/hero.webp" alt="سالن" className="h-64" />
 *
 * عکس‌ها را در پوشه‌ی public/images بگذار.
 */
export default function ImageSlot({
  src,
  alt = "",
  className = "",
  rounded = "rounded-3xl",
  fit = "cover",
  zoom = true,
  overlay = false, // گرادیان تیره‌ی پایین عکس برای خوانایی متن روی عکس
  icon: Icon = Dumbbell,
  children,
}) {
  const [failed, setFailed] = useState(!src);
  const ref = useRef(null);

  // اگر عکس قبل از hydrate خطا داده باشد، onError را از دست می‌دهیم؛ اینجا جبران می‌شود
  useEffect(() => {
    const el = ref.current;
    if (el && el.complete && el.naturalWidth === 0) setFailed(true);
  }, [src]);

  return (
    <div className={`relative isolate overflow-hidden ${zoom ? "img-zoom" : ""} ${rounded} ${className}`}>
      {!failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          ref={ref}
          src={src}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className={`absolute inset-0 h-full w-full ${fit === "contain" ? "object-contain" : "object-cover"}`}
        />
      ) : (
        <div
          aria-hidden="true"
          className="absolute inset-0 flex items-center justify-center"
          style={{
            background:
              "linear-gradient(135deg, color-mix(in srgb, var(--primary) 85%, #000) 0%, var(--primary) 45%, var(--premium) 130%)",
            backgroundSize: "200% 200%",
            animation: "gradient-pan 12s ease infinite",
          }}
        >
          <span className="anim-drift absolute -right-10 -top-10 h-44 w-44 rounded-full bg-white/10 blur-2xl" />
          <span className="anim-drift absolute -bottom-12 left-6 h-40 w-40 rounded-full bg-white/10 blur-2xl" style={{ animationDelay: "-6s" }} />
          <span className="anim-spin-slow absolute h-56 w-56 rounded-full border border-dashed border-white/20" />
          <span className="absolute h-36 w-36 rounded-full border border-white/20" />
          <Icon className="anim-float relative text-white/90" size={54} strokeWidth={1.6} />
        </div>
      )}

      {overlay && <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/10 to-transparent" />}
      {children && <div className="relative h-full w-full">{children}</div>}
    </div>
  );
}
