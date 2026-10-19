"use client";

import { useEffect, useRef, useState } from "react";

/* شمارش تدریجی عدد (با اعداد فارسی) */
export default function AnimatedNumber({ value = 0, duration = 1100, className = "" }) {
  const target = Number(value) || 0;
  const [shown, setShown] = useState(0);
  const from = useRef(0);

  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (reduce) {
      const t = setTimeout(() => setShown(target), 0);
      return () => clearTimeout(t);
    }
    const start = performance.now();
    const begin = from.current;
    let raf;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 4);
      setShown(Math.round(begin + (target - begin) * eased));
      if (p < 1) raf = requestAnimationFrame(tick);
      else from.current = target;
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [target, duration]);

  return <span className={`t-num ${className}`}>{shown.toLocaleString("fa-IR")}</span>;
}
