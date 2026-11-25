"use client";

import { useEffect, useState } from "react";

/**
 * وضعیت «مهلت پرداخت» یک شاگرد در یک کلاس از GET /api/tuition-grace.
 * یک‌بار می‌خوانیم و بین چند بخش از UI (کنترل تمدید مهلت پرداخت، بلوک تمدید مهلت دوره) به اشتراک می‌گذاریم
 * تا همه یک وضعیت را ببینند.
 *
 * data.state: "NONE" | "PAID" | "GRACE" | "GRACE_EXPIRED"
 * اگر دسترسی نباشد یا خطا شود، data = null (UI چیزی نشان نمی‌دهد).
 * skip=true یعنی نخوان (وقتی وضعیت را از بیرون گرفته‌ایم).
 */
export function useGraceState(memberId, classId, { skip = false } = {}) {
  const key = `${memberId}:${classId}`;
  const [loaded, setLoaded] = useState(null); // { key, data }

  useEffect(() => {
    if (skip || !memberId || !classId) return;
    let cancelled = false;

    (async () => {
      try {
        const res = await fetch(`/api/tuition-grace?memberId=${memberId}&classId=${classId}`, { cache: "no-store" });
        const data = res.ok ? await res.json() : null;
        if (!cancelled) setLoaded({ key, data });
      } catch {
        if (!cancelled) setLoaded({ key, data: null });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [memberId, classId, key, skip]);

  const ready = Boolean(loaded && loaded.key === key);
  return { loading: !skip && Boolean(memberId && classId) && !ready, data: ready ? loaded.data : null };
}

/** آیا شاگرد در این کلاس مهلت پرداخت دارد (فعال یا تمام‌شده‌ی پرداخت‌نشده)؟ */
export function hasGraceState(graceState) {
  const s = graceState?.data?.state;
  return s === "GRACE" || s === "GRACE_EXPIRED";
}
