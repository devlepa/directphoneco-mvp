import Image from "next/image";
import Link from "next/link";
import { Suspense } from "react";
import { GlobalPurchaseCta } from "@/components/purchase/global-purchase-cta";

export function SiteHeader() {
  return (
    <header className="sticky top-0 z-50 border-b border-[color:var(--line)] bg-[color:var(--canvas)]/90 backdrop-blur-xl">
      <div className="mx-auto flex min-h-16 w-full max-w-7xl flex-wrap items-center justify-between gap-x-3 gap-y-1 px-4 py-2 sm:min-h-18 sm:px-8 lg:flex-nowrap">
        <Link
          href="/"
          className="group flex shrink-0 items-center gap-3 rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[color:var(--accent)]"
          aria-label="DirectPhone Co, inicio"
        >
          <span className="relative size-10 overflow-hidden rounded-[13px] bg-black transition-transform group-hover:-rotate-3 sm:size-11 sm:rounded-[14px]">
            <Image
              src="/brand/directphone-co.png"
              alt=""
              width={100}
              height={100}
              loading="eager"
              className="absolute left-1/2 top-[72%] max-w-none -translate-x-1/2 -translate-y-1/2"
            />
          </span>
          <span className="hidden whitespace-nowrap text-sm font-extrabold tracking-[-0.02em] text-[color:var(--ink)] min-[430px]:inline">
            DirectPhone CO
          </span>
        </Link>

        <nav
          className="order-3 flex w-full min-w-0 items-center gap-1 overflow-x-auto pb-1 [scrollbar-width:none] sm:gap-2 lg:order-none lg:w-auto lg:pb-0 [&::-webkit-scrollbar]:hidden"
          aria-label="Navegación principal"
        >
          <Link
            href="/catalogo"
            className="shrink-0 rounded-full px-2.5 py-2 text-xs font-bold text-[color:var(--muted)] transition hover:bg-white hover:text-[color:var(--ink)] sm:px-3 sm:text-sm"
          >
            Catálogo
          </Link>
          <Link
            href="/guia"
            className="shrink-0 rounded-full border border-[color:var(--line-strong)] px-3 py-2.5 text-xs font-bold text-[color:var(--ink)] transition hover:-translate-y-0.5 hover:border-black hover:bg-white sm:px-4 sm:text-sm"
          >
            <span className="lg:hidden">Motor</span>
            <span className="hidden lg:inline">Motor de decisión</span>
          </Link>
          <Link
            href="/piloto"
            className="shrink-0 rounded-full px-2.5 py-2 text-xs font-bold text-[color:var(--muted)] transition hover:bg-white hover:text-[color:var(--ink)] sm:px-3 sm:text-sm"
          >
            <span className="lg:hidden">Piloto</span>
            <span className="hidden lg:inline">Modo piloto</span>
          </Link>
          <Link
            href="/#como-funciona"
            className="hidden shrink-0 rounded-full px-3 py-2 text-sm font-semibold text-[color:var(--muted)] transition hover:bg-white hover:text-[color:var(--ink)] xl:inline-flex"
          >
            Cómo funciona
          </Link>
          <Link
            href="/admin"
            className="shrink-0 rounded-full px-2.5 py-2 text-xs font-bold text-[color:var(--muted)] transition hover:bg-white hover:text-[color:var(--ink)] sm:px-3 sm:text-sm"
          >
            <span className="lg:hidden">Admin</span>
            <span className="hidden lg:inline">Administración</span>
          </Link>
          <Suspense fallback={null}>
            <GlobalPurchaseCta />
          </Suspense>
        </nav>
      </div>
    </header>
  );
}
