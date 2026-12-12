import type { Metadata } from "next";
import { CatalogBrowser } from "@/components/catalog/catalog-browser";
import {
  definitiveCatalogMetadata,
  definitiveCatalogNotices,
} from "@/data/definitive-catalog";

export const metadata: Metadata = {
  title: "Catálogo completo del MVP",
  description:
    "Doce referencias nuevas y usadas con precios finales trazables e IVA incluido.",
};

export default function CatalogPage() {
  return (
    <main className="flex-1 bg-white">
      <section className="border-b border-white/10 bg-black text-white">
        <div className="mx-auto grid w-full max-w-7xl gap-8 px-5 py-10 sm:px-8 sm:py-14 lg:grid-cols-[1fr_auto] lg:items-end">
          <div>
            <p className="text-xs font-black uppercase tracking-[0.2em] text-white/55">
              DirectPhone Co · precios en COP
            </p>
            <h1 className="mt-3 font-display text-4xl font-semibold tracking-[-0.045em] sm:text-5xl">
              Catálogo
            </h1>
            <p className="mt-4 max-w-2xl text-base leading-7 text-white/65 sm:text-lg">
              Compara referencias nuevas y usadas. Todos los precios mostrados son finales
              e incluyen el IVA declarado en el catálogo.
            </p>
          </div>
          <dl className="grid grid-cols-3 overflow-hidden rounded-2xl border border-white/15 lg:w-[31rem]">
            {[
              [definitiveCatalogMetadata.referenceCount, "referencias"],
              ["4", "rutas de comparación"],
              ["IVA", "incluido en el precio"],
            ].map(([value, label]) => (
              <div key={label} className="border-r border-white/15 p-4 last:border-r-0 sm:p-5">
                <dt className="text-[10px] font-black uppercase leading-4 tracking-[0.1em] text-white/45">
                  {label}
                </dt>
                <dd className="mt-2 text-2xl font-black sm:text-3xl">{value}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="border-b border-[color:var(--line)] bg-[color:var(--surface)]">
        <div className="mx-auto grid w-full max-w-7xl gap-2 px-5 py-4 text-xs leading-5 text-[color:var(--muted)] sm:px-8 md:grid-cols-2 md:gap-8">
          <p><strong className="text-black">Usados con revisión.</strong> {definitiveCatalogNotices.technicalEvidence}</p>
          <p><strong className="text-black">IVA incluido.</strong> No se suma IVA adicional al precio mostrado.</p>
        </div>
      </section>

      <CatalogBrowser />
    </main>
  );
}
