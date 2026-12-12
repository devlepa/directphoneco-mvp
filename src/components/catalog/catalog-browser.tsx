"use client";

import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { SimulatedPurchaseButton } from "@/components/purchase/simulated-purchase-button";
import { catalogOffers, type CatalogCondition } from "@/data/catalog";
import { formatCop } from "@/lib/currency";

type SortMode = "price-asc" | "price-desc" | "generation-desc";

const selectClassName =
  "min-h-11 rounded-xl border border-[color:var(--line-strong)] bg-white px-3 text-sm font-bold outline-none transition focus:border-black focus:ring-4 focus:ring-black/10";

const conditionLabel: Record<CatalogCondition, string> = {
  NEW: "Nuevo",
  USED: "Usado",
};

export function CatalogBrowser() {
  const [query, setQuery] = useState("");
  const [generation, setGeneration] = useState("ALL");
  const [storage, setStorage] = useState("ALL");
  const [condition, setCondition] = useState("ALL");
  const [range, setRange] = useState("ALL");
  const [sort, setSort] = useState<SortMode>("generation-desc");

  const generations = [...new Set(catalogOffers.map((entry) => entry.generation))].sort(
    (first, second) => first - second,
  );
  const storages = [...new Set(catalogOffers.map((entry) => entry.storageGb))].sort(
    (first, second) => first - second,
  );
  const normalizedQuery = query.trim().toLocaleLowerCase("es-CO");
  const filtered = [...catalogOffers]
    .filter(
      (entry) =>
        (!normalizedQuery ||
          `${entry.model} ${entry.sku}`
            .toLocaleLowerCase("es-CO")
            .includes(normalizedQuery)) &&
        (generation === "ALL" || entry.generation === Number(generation)) &&
        (storage === "ALL" || entry.storageGb === Number(storage)) &&
        (condition === "ALL" || entry.condition === condition) &&
        (range === "ALL" || entry.range === range),
    )
    .sort((first, second) => {
      if (sort === "price-desc") return second.priceCop - first.priceCop;
      if (sort === "price-asc") return first.priceCop - second.priceCop;
      return (
        second.generation - first.generation ||
        first.priceCop - second.priceCop ||
        first.id.localeCompare(second.id)
      );
    });

  function clearFilters() {
    setQuery("");
    setGeneration("ALL");
    setStorage("ALL");
    setCondition("ALL");
    setRange("ALL");
    setSort("generation-desc");
  }

  return (
    <div className="mx-auto w-full max-w-7xl px-5 py-10 sm:px-8 lg:py-14">
      <section
        aria-labelledby="catalog-filters"
        className="rounded-3xl border border-[color:var(--line)] bg-[color:var(--surface)] p-4 sm:p-6"
      >
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="eyebrow">Busca y compara</p>
            <h2 id="catalog-filters" className="mt-2 text-2xl font-extrabold tracking-[-0.03em]">
              Doce referencias: usadas y nuevas
            </h2>
          </div>
          <p className="max-w-xl text-sm text-[color:var(--muted)]">
            El motor usa estos mismos precios y solo propone una mejora frente al iPhone
            actual declarado.
          </p>
        </div>
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-[1.4fr_repeat(5,minmax(0,1fr))_auto]">
          <label>
            <span className="sr-only">Buscar por modelo o SKU</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar modelo o SKU"
              className={`${selectClassName} w-full`}
            />
          </label>
          <label>
            <span className="sr-only">Generación</span>
            <select value={generation} onChange={(event) => setGeneration(event.target.value)} className={`${selectClassName} w-full`}>
              <option value="ALL">Toda generación</option>
              {generations.map((value) => <option key={value} value={value}>Generación {value}</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Capacidad</span>
            <select value={storage} onChange={(event) => setStorage(event.target.value)} className={`${selectClassName} w-full`}>
              <option value="ALL">Toda capacidad</option>
              {storages.map((value) => <option key={value} value={value}>{value} GB</option>)}
            </select>
          </label>
          <label>
            <span className="sr-only">Condición</span>
            <select value={condition} onChange={(event) => setCondition(event.target.value)} className={`${selectClassName} w-full`}>
              <option value="ALL">Nuevo y usado</option>
              <option value="NEW">Nuevo</option>
              <option value="USED">Usado</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Gama</span>
            <select value={range} onChange={(event) => setRange(event.target.value)} className={`${selectClassName} w-full`}>
              <option value="ALL">Toda gama</option>
              <option value="BAJA">Baja</option>
              <option value="MEDIA">Media</option>
              <option value="ALTA">Alta</option>
            </select>
          </label>
          <label>
            <span className="sr-only">Orden</span>
            <select value={sort} onChange={(event) => setSort(event.target.value as SortMode)} className={`${selectClassName} w-full`}>
              <option value="generation-desc">Generación reciente</option>
              <option value="price-asc">Menor precio</option>
              <option value="price-desc">Mayor precio</option>
            </select>
          </label>
          <button type="button" onClick={clearFilters} className="min-h-11 rounded-full border border-[color:var(--line-strong)] bg-white px-4 text-sm font-black hover:border-black">
            Limpiar
          </button>
        </div>
      </section>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <p aria-live="polite" className="text-sm font-bold">
          {filtered.length} {filtered.length === 1 ? "referencia" : "referencias"}
        </p>
        <p className="text-xs font-bold text-[color:var(--muted)]">Precios finales con IVA incluido · COP</p>
      </div>

      {filtered.length === 0 ? (
        <section className="mt-6 rounded-3xl border border-[color:var(--line)] bg-[color:var(--surface)] p-10 text-center">
          <h2 className="text-2xl font-extrabold">No hay coincidencias</h2>
          <button type="button" onClick={clearFilters} className="mt-5 rounded-full bg-black px-6 py-3 font-black text-white">
            Ver las doce referencias
          </button>
        </section>
      ) : (
        <section className="mt-6 grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="Referencias del catálogo completo">
          {filtered.map((entry) => (
            <article key={entry.id} className="group flex min-w-0 flex-col overflow-hidden rounded-[1.5rem] border border-[color:var(--line)] bg-white transition duration-300 hover:-translate-y-1 hover:border-black hover:shadow-[0_18px_45px_rgba(0,0,0,0.08)]">
              <div className="relative grid aspect-[5/4] place-items-center overflow-hidden border-b border-[color:var(--line)] bg-white sm:aspect-[4/3]">
                {entry.image ? (
                  <Image src={entry.image.src} alt={entry.image.alt} fill sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, (max-width: 1280px) 33vw, 25vw" className="object-contain p-6 transition duration-500 group-hover:scale-[1.035] sm:p-7" />
                ) : (
                  <span className="px-8 text-center font-display text-4xl font-semibold tracking-[-0.05em] text-black/20">{entry.model}</span>
                )}
                <span className="absolute left-4 top-4 rounded-full bg-black px-3 py-1 text-[10px] font-black uppercase tracking-[0.12em] text-white">
                  {conditionLabel[entry.condition]}
                </span>
              </div>
              <div className="flex flex-1 flex-col p-5 sm:p-6">
                <p className="font-mono text-[10px] font-bold text-[color:var(--muted)]">{entry.sku}</p>
                <h3 className="mt-2 text-2xl font-black leading-tight tracking-[-0.04em]">{entry.model}</h3>
                <p className="mt-2 text-sm text-[color:var(--muted)]">{entry.storageGb} GB · {entry.category} · gama {entry.range.toLocaleLowerCase("es-CO")}</p>
                <p className="mt-5 text-[10px] font-black uppercase tracking-[0.12em] text-[color:var(--muted)]">Precio final con IVA incluido</p>
                <p className="mt-1 text-2xl font-black tracking-[-0.025em]">{formatCop(entry.priceCop)}</p>
                <div className="mt-5 flex items-center justify-between gap-3 rounded-xl bg-[color:var(--surface)] px-4 py-3 text-sm">
                  <p className="font-extrabold">Stock: {entry.comparisonUnits}</p>
                  <p className="text-right text-[10px] font-bold uppercase tracking-[0.08em] text-[color:var(--muted)]">Por confirmar</p>
                </div>
                <p className="mt-3 text-xs leading-5 text-[color:var(--muted)]">Origen: Costos e IVA · fila {entry.sourceRow}</p>
                <div className="mt-auto grid gap-2 pt-5">
                  <SimulatedPurchaseButton
                    product={{
                      id: entry.id,
                      model: entry.model,
                      storageGb: entry.storageGb,
                      condition: entry.condition,
                      priceCop: entry.priceCop,
                    }}
                    source="PRODUCT_DETAIL"
                    label="Simular compra"
                    className="inline-flex min-h-11 items-center justify-center rounded-full bg-black px-5 text-sm font-black text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60"
                  />
                  <Link href={`/equipo/${encodeURIComponent(entry.id)}`} className="inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--line-strong)] px-5 text-sm font-black hover:border-black">Ver ficha transparente</Link>
                  <Link href={`/guia?product=${encodeURIComponent(entry.id)}`} className="inline-flex min-h-11 items-center justify-center rounded-full border border-[color:var(--line-strong)] px-5 text-sm font-bold hover:border-black">Comparar en la guía</Link>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
