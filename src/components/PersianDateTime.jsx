"use client";

import { useEffect, useState } from "react";

export default function PersianDateTime() {
  const [mounted, setMounted] = useState(false);
  const [now, setNow] = useState(null);

  useEffect(() => {
    const startTimer = setTimeout(() => {
      setMounted(true);
      setNow(new Date());
    }, 0);

    const timer = setInterval(() => {
      setNow(new Date());
    }, 1000);

    return () => {
      clearTimeout(startTimer);
      clearInterval(timer);
    };
  }, []);

  if (!mounted || !now) {
    return (
      <div
        className="w-full rounded-2xl"
        dir="rtl"
        suppressHydrationWarning
      >
        {/* skeleton / placeholder */}
      </div>
    );
  }

  // اینجا تاریخ و ساعت را از now بساز
}
