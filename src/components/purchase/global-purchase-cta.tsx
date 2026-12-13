"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { recordCommerceEvent } from "@/lib/commerce-analytics";

export function GlobalPurchaseCta() {
  const pathname = usePathname();
  if (pathname.startsWith("/admin")) return null;

  return (
    <Link
      href="/catalogo"
      onClick={() =>
        recordCommerceEvent({
          type: "PURCHASE_CTA_OPENED",
          source: "GLOBAL_CTA",
          path: pathname,
        })
      }
      className="shrink-0 rounded-full bg-[color:var(--ink)] px-3 py-2.5 text-xs font-black text-white transition hover:-translate-y-0.5 hover:bg-[color:var(--accent-hover)] sm:px-4 sm:text-sm"
    >
      <span className="sm:hidden">Comprar</span>
      <span className="hidden sm:inline">Simular compra</span>
    </Link>
  );
}
