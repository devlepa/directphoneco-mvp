"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { recordCommerceEvent } from "@/lib/commerce-analytics";

export function PageViewTracker() {
  const pathname = usePathname();
  const lastTrackedPath = useRef<string | null>(null);

  useEffect(() => {
    if (lastTrackedPath.current === pathname) return;
    lastTrackedPath.current = pathname;
    recordCommerceEvent({ type: "PAGE_VIEW", path: pathname });
  }, [pathname]);

  return null;
}
