"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** Re-renders the order page every few seconds (until `until`, ms, if given), so it moves on once the admin confirms or sends. */
export function PackPoller({ until }: { until?: number }) {
  const router = useRouter();
  useEffect(() => {
    const timer = setInterval(() => router.refresh(), 6000);
    const stop = until ? setTimeout(() => {
      clearInterval(timer);
      router.refresh();
    }, Math.max(0, until - Date.now()) + 500) : undefined;
    return () => {
      clearInterval(timer);
      if (stop) clearTimeout(stop);
    };
  }, [router, until]);
  return null;
}
