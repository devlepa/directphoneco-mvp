import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  catalogOffers,
  getCatalogOfferById,
} from "@/data/catalog";
import { formatCop } from "@/lib/currency";
import { SimulatedPurchaseButton } from "@/components/purchase/simulated-purchase-button";

export function generateStaticParams() {
  return catalogOffers.map((entry) => ({ sku: entry.id }));
}

type DeviceDetailPageProps = { params: Promise<{ sku: string }> };

export async function generateMetadata(
  props: DeviceDetailPageProps,
): Promise<Metadata> {
  const { sku } = await props.params;
  const entry = getCatalogOfferById(sku);
  if (!entry) return { title: "Referencia no encontrada" };
  return {
    title: `${entry.model} ${entry.storageGb} GB`,
    description: `Ficha de ${entry.model}: condición, precio final, evidencia pendiente y compra simulada.`,
  };
}

export default async function DeviceDetailPage(props: DeviceDetailPageProps) {
  const { sku } = await props.params;
  const entry = getCatalogOfferById(sku);
  if (!entry) notFound();

  const isUsed = entry.condition === "USED";
  const commercialCriterion = entry.comparisonCriterion
    .toLocaleLowerCase("es-CO")
    .startsWith("reacondicionado certificado")
    ? "Reacondicionado certificado"
    : isUsed
      ? "Reacondicionado"
      : "Nuevo";
  const evidence = isUsed
    ? [
        ["Batería", "Pendiente de medición por unidad"],
        ["IMEI y propiedad", "Pendiente de verificación presencial"],
        ["Componentes", "Pendiente de inspección técnica"],
      ]
    : [
        ["Condición", "Nuevo según el criterio comercial"],
        ["Entrega", "Pendiente de confirmación comercial"],
        ["Garantía", "Pendiente de confirmación con el vendedor"],
      ];

  return (
    <main className="flex-1 bg-white">
      <section className="border-b border-[color:var(--line)] bg-[color:var(--surface)]">
        <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 py-12 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:items-center lg:py-20">
          <div className="relative grid aspect-square place-items-center overflow-hidden rounded-[2rem] border border-[color:var(--line)] bg-white">
            {entry.image ? (
              <Image
                src={entry.image.src}
                alt={entry.image.alt}
                fill
                preload
                sizes="(max-width: 1024px) 100vw, 46vw"
                className="object-contain p-8"
              />
            ) : (
              <span className="px-8 text-center font-display text-6xl font-semibold tracking-[-0.06em] text-black/15">
                {entry.model}
              </span>
            )}
            <span className="absolute bottom-5 left-5 rounded-full border border-black/10 bg-white/90 px-4 py-2 text-xs font-black backdrop-blur">
              Referencia del modelo · no evidencia de una unidad
            </span>
          </div>

          <div>
            <Link href="/catalogo" className="text-sm font-bold text-[color:var(--muted)] underline underline-offset-4">
              ← Volver al catálogo
            </Link>
            <p className="mt-7 font-mono text-xs font-bold text-[color:var(--muted)]">{entry.sku}</p>
            <h1 className="mt-3 font-display text-5xl font-semibold leading-[0.93] tracking-[-0.055em] sm:text-7xl">
              {entry.model}
            </h1>
            <p className="mt-5 text-lg leading-8 text-[color:var(--muted)]">
              {entry.storageGb} GB · {isUsed ? "usado" : "nuevo"} · {entry.category} · gama {entry.range.toLocaleLowerCase("es-CO")}
            </p>
            <div className="mt-8 border-y border-[color:var(--line-strong)] py-6">
              <p className="text-xs font-black uppercase tracking-[0.14em] text-[color:var(--muted)]">Precio final con IVA incluido</p>
              <p className="mt-2 text-4xl font-black tracking-[-0.045em]">{formatCop(entry.priceCop)}</p>
              <p className="mt-2 text-sm leading-6 text-[color:var(--muted)]">
                Precio de referencia comercial con el IVA ya incluido.
              </p>
            </div>
            <div className="mt-6 grid gap-3 sm:grid-cols-2">
              <SimulatedPurchaseButton
                product={{
                  id: entry.id,
                  model: entry.model,
                  storageGb: entry.storageGb,
                  condition: entry.condition,
                  priceCop: entry.priceCop,
                }}
                source="PRODUCT_DETAIL"
                label="Simular esta compra"
                className="inline-flex min-h-13 items-center justify-center rounded-full bg-black px-7 font-black text-white hover:bg-neutral-800"
              />
              <Link href={`/guia?product=${encodeURIComponent(entry.id)}`} className="inline-flex min-h-13 items-center justify-center rounded-full border border-black px-7 font-black hover:bg-neutral-100">
                Comparar en el motor
              </Link>
              <Link href="/piloto" className="inline-flex min-h-12 items-center justify-center text-sm font-bold text-[color:var(--muted)] underline underline-offset-4 sm:col-span-2">
                Entrar al piloto
              </Link>
            </div>
            <p className="mt-4 text-xs leading-5 text-[color:var(--muted)]">
              La simulación registra una intención de compra. No cobra dinero, no reserva
              inventario y no confirma la entrega.
            </p>
          </div>
        </div>
      </section>

      <div className="mx-auto w-full max-w-7xl px-5 py-14 sm:px-8 lg:py-20">
        <section>
          <p className="eyebrow">Estado de verificación</p>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {evidence.map(([label, value]) => (
              <article key={label} className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-amber-950">
                <h2 className="text-sm font-black uppercase tracking-[0.11em] opacity-60">{label}</h2>
                <p className="mt-3 text-lg font-extrabold">{value}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mt-16 max-w-3xl">
          <p className="eyebrow">Trazabilidad comercial</p>
          <dl className="mt-5 overflow-hidden rounded-3xl border border-[color:var(--line)]">
            <div className="p-5 sm:grid sm:grid-cols-[12rem_1fr] sm:gap-4">
              <dt className="text-xs font-black uppercase tracking-[0.11em] text-[color:var(--muted)]">
                Criterio
              </dt>
              <dd className="mt-2 break-words font-bold sm:mt-0">
                {commercialCriterion}
              </dd>
            </div>
          </dl>
        </section>
      </div>
    </main>
  );
}
