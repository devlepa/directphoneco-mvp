import Image from "next/image";
import Link from "next/link";
import {
  definitiveCatalog,
  definitiveCatalogMetadata,
  getDefinitiveCatalogVisual,
} from "@/data/definitive-catalog";
import { formatCop } from "@/lib/currency";

const journey = [
  {
    step: "01",
    title: "Entendemos tu contexto",
    text: "Necesidad, presupuesto, uso, prioridad, urgencia y estado declarado de tu iPhone.",
  },
  {
    step: "02",
    title: "Evaluamos cuatro caminos",
    text: "Nuevo, usado, reparación y retoma aparecen incluso cuando faltan datos para decidir.",
  },
  {
    step: "03",
    title: "Explicamos la recomendación",
    text: "Verás precio o cotización pendiente, restricciones, riesgos y el siguiente paso humano.",
  },
];

const routes = [
  {
    index: "A",
    title: "Comprar nuevo",
    text: "Dos referencias nuevas de generación 18 se comparan con precio final trazable y disponibilidad por confirmar.",
    status: "2 referencias · IVA incluido",
  },
  {
    index: "B",
    title: "Comprar usado",
    text: "Diez referencias usadas con precio aprobado; batería, IMEI, componentes y disponibilidad requieren revisión.",
    status: "10 referencias · revisión pendiente",
  },
  {
    index: "C",
    title: "Reparar",
    text: "La falla declarada se compara con una referencia académica de costo, siempre condicionada a diagnóstico.",
    status: "Estimación académica",
  },
  {
    index: "D",
    title: "Entregar en retoma",
    text: "Compara una retoma académica y la diferencia para un reemplazo superior; exige inspección y valoración real.",
    status: "Estimación académica",
  },
];

const featured = definitiveCatalog.find((entry) => entry.sku === "DP-15-PRO-MAX-256") ?? definitiveCatalog.at(-1)!;
const featuredVisual = getDefinitiveCatalogVisual(featured.model)!;
const previewCatalog = definitiveCatalog.slice(0, 4);

export default function Home() {
  return (
    <main className="overflow-hidden">
      <section className="hero-grid border-b border-[color:var(--line)]">
        <div className="mx-auto grid min-h-[calc(100svh-4.5rem)] w-full max-w-7xl items-center gap-12 px-5 py-14 sm:px-8 lg:grid-cols-[1.06fr_0.94fr] lg:py-20">
          <div className="max-w-3xl">
            <p className="mb-7 inline-flex items-center gap-2 rounded-full border border-[color:var(--line-strong)] bg-white px-3 py-2 text-xs font-black uppercase tracking-[0.16em]">
              <span className="size-2 rounded-full bg-black" />
              Orientación local para estudiantes en Bogotá
            </p>
            <h1 className="max-w-5xl text-balance font-display text-[clamp(3.35rem,7.5vw,7.25rem)] font-semibold leading-[0.86] tracking-[-0.067em]">
              Más que un iPhone, una decisión inteligente.
            </h1>
            <p className="mt-8 max-w-2xl text-lg leading-8 text-[color:var(--muted)] sm:text-xl">
              Cuéntanos qué necesitas y compararemos comprar nuevo, elegir un usado,
              reparar o entregar tu equipo como parte de pago. La respuesta muestra lo que
              sabemos, lo que falta y por qué una ruta puede convenirte más.
            </p>
            <div className="mt-9 flex flex-col gap-3 sm:flex-row">
              <Link href="/guia" className="group inline-flex min-h-14 items-center justify-center gap-3 rounded-full bg-black px-7 font-extrabold text-white transition hover:-translate-y-0.5 hover:bg-neutral-800">
                Encuentra tu mejor opción
                <span aria-hidden="true" className="transition-transform group-hover:translate-x-1">→</span>
              </Link>
              <Link href="/catalogo" className="inline-flex min-h-14 items-center justify-center rounded-full border border-black bg-white px-6 font-bold transition hover:bg-neutral-100">
                Ver catálogo completo
              </Link>
            </div>
            <dl className="mt-10 grid grid-cols-3 border-y border-[color:var(--line-strong)] py-5">
              {[
                ["4", "rutas comparadas"],
                [String(definitiveCatalogMetadata.referenceCount), "referencias disponibles"],
                ["0", "datos de contacto pedidos"],
              ].map(([value, label]) => (
                <div key={label} className="border-r border-[color:var(--line)] px-3 first:pl-0 last:border-0">
                  <dd className="text-2xl font-black sm:text-3xl">{value}</dd>
                  <dt className="mt-1 text-[10px] font-bold uppercase leading-4 tracking-[0.08em] text-[color:var(--muted)] sm:text-xs">{label}</dt>
                </div>
              ))}
            </dl>
          </div>

          <div className="relative mx-auto w-full max-w-xl">
            <div className="decision-panel relative min-h-[35rem] overflow-hidden rounded-[1.75rem] bg-black shadow-[0_28px_75px_rgba(0,0,0,0.2)] sm:min-h-[42rem]">
              <div className="absolute inset-x-5 top-5 z-10 flex items-center justify-between gap-4 sm:inset-x-7 sm:top-7">
                <span className="rounded-full border border-white/20 bg-black/60 px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.15em] text-white backdrop-blur">Referencia de comparación</span>
                <span className="rounded-full bg-white px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.12em] text-black">Inspección pendiente</span>
              </div>
              <Image src={featuredVisual.src} alt={featuredVisual.alt} fill preload sizes="(max-width: 1024px) 100vw, 48vw" className="object-contain px-6 pb-32 pt-16 sm:px-10 sm:pb-36" />
              <div className="absolute inset-x-4 bottom-4 rounded-[1.25rem] border border-white/15 bg-black/75 p-5 text-white backdrop-blur-xl sm:inset-x-6 sm:bottom-6 sm:p-6">
                <p className="text-xs font-black uppercase tracking-[0.14em] text-white/45">Ejemplo del catálogo</p>
                <div className="mt-3 flex items-end justify-between gap-5">
                  <div><h2 className="text-2xl font-black tracking-[-0.035em]">{featured.model}</h2><p className="mt-2 text-sm text-white/55">{featured.storageGb} GB · usado · gama {featured.range.toLocaleLowerCase("es-CO")}</p></div>
                  <div className="shrink-0 text-right"><p className="text-[10px] font-bold uppercase tracking-[0.12em] text-white/45">Precio final con IVA</p><p className="mt-1 text-lg font-black">{formatCop(featured.price.finalCop)}</p></div>
                </div>
              </div>
            </div>
            <p className="mt-3 text-center text-xs leading-5 text-[color:var(--muted)]">Imagen del modelo. No representa una unidad inspeccionada ni disponible para entrega.</p>
          </div>
        </div>
      </section>

      <section id="como-funciona" className="scroll-mt-24 bg-white">
        <div className="mx-auto w-full max-w-7xl px-5 py-24 sm:px-8 lg:py-32">
          <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
            <div><p className="eyebrow">Un recorrido breve y auditable</p><h2 className="mt-5 max-w-xl font-display text-5xl font-semibold leading-[0.98] tracking-[-0.05em] sm:text-6xl">Primero entendemos. Después comparamos.</h2><p className="mt-6 max-w-lg text-lg leading-8 text-[color:var(--muted)]">Tu intención orienta al motor, pero no obliga el resultado. Si reparar tiene más sentido que comprar, la comparación debe poder decirlo.</p></div>
            <ol className="border-t border-[color:var(--line-strong)]">
              {journey.map((item) => <li key={item.step} className="grid gap-3 border-b border-[color:var(--line-strong)] py-8 sm:grid-cols-[4rem_0.8fr_1.2fr]"><span className="font-mono text-sm font-bold">{item.step}</span><h3 className="text-xl font-extrabold tracking-[-0.02em]">{item.title}</h3><p className="leading-7 text-[color:var(--muted)]">{item.text}</p></li>)}
            </ol>
          </div>
        </div>
      </section>

      <section className="border-y border-[color:var(--line)] bg-[color:var(--canvas)]">
        <div className="mx-auto w-full max-w-7xl px-5 py-24 sm:px-8 lg:py-28">
          <p className="eyebrow">La comparación completa</p>
          <h2 className="mt-5 max-w-4xl font-display text-5xl font-semibold leading-[0.96] tracking-[-0.055em] sm:text-6xl">Cuatro caminos, incluso cuando uno no se puede evaluar.</h2>
          <div className="mt-12 grid gap-px overflow-hidden rounded-3xl border border-[color:var(--line)] bg-[color:var(--line)] md:grid-cols-2">
            {routes.map((route) => <article key={route.index} className="bg-white p-7 sm:p-9"><div className="flex items-center justify-between"><span className="grid size-10 place-items-center rounded-full bg-black text-sm font-black text-white">{route.index}</span><span className="rounded-full bg-[color:var(--surface)] px-3 py-1.5 text-[10px] font-black uppercase tracking-[0.1em]">{route.status}</span></div><h3 className="mt-7 text-3xl font-extrabold tracking-[-0.04em]">{route.title}</h3><p className="mt-4 max-w-xl leading-7 text-[color:var(--muted)]">{route.text}</p></article>)}
          </div>
        </div>
      </section>

      <section className="bg-white">
        <div className="mx-auto w-full max-w-7xl px-5 py-24 sm:px-8 lg:py-28">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between"><div><p className="eyebrow">Fuente comercial completa</p><h2 className="mt-5 max-w-3xl font-display text-5xl font-semibold leading-[0.96] tracking-[-0.055em] sm:text-6xl">Precios trazables, evidencia pendiente visible.</h2></div><Link href="/catalogo" className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-full border border-black px-6 font-black">Explorar las doce referencias →</Link></div>
          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {previewCatalog.map((entry) => { const visual = getDefinitiveCatalogVisual(entry.model); return <Link key={entry.sku} href={`/equipo/${entry.sku}`} className="group overflow-hidden rounded-3xl border border-[color:var(--line)] transition hover:-translate-y-1 hover:border-black"><div className="relative aspect-[4/3] bg-white">{visual && <Image src={visual.src} alt={visual.alt} fill sizes="(max-width: 640px) 100vw, 25vw" className="object-contain p-5 transition group-hover:scale-[1.03]" />}</div><div className="p-5"><p className="text-xl font-black">{entry.model}</p><p className="mt-2 text-sm text-[color:var(--muted)]">{entry.storageGb} GB · {entry.range.toLocaleLowerCase("es-CO")}</p><p className="mt-4 text-xl font-black">{formatCop(entry.price.finalCop)}</p><p className="mt-2 text-xs text-[color:var(--muted)]">IVA incluido · inspección pendiente</p></div></Link>; })}
          </div>
        </div>
      </section>

      <section id="transparencia" className="scroll-mt-24 bg-black text-white">
        <div className="mx-auto grid w-full max-w-7xl gap-12 px-5 py-24 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:py-32">
          <div><p className="text-xs font-black uppercase tracking-[0.18em] text-white/55">Transparencia desde el principio</p><h2 className="mt-5 max-w-xl font-display text-5xl font-semibold leading-[0.98] tracking-[-0.05em] sm:text-6xl">Orientación, no promesas automáticas.</h2></div>
          <div className="grid gap-px overflow-hidden rounded-3xl border border-white/10 bg-white/10 sm:grid-cols-2">
            {[["Datos mínimos","No pedimos nombre, correo, teléfono, documento, fotos ni IMEI completo."],["Precios trazables","El motor usa el precio final del Excel o muestra que la cotización está pendiente."],["Reglas explícitas","Las cuatro rutas conservan razones, restricciones, riesgos y versiones de reglas."],["Confirmación humana","Usados, reparación y retoma dependen de inspección o valoración."]].map(([title,text]) => <div key={title} className="bg-black p-7 sm:p-8"><h3 className="text-lg font-extrabold">{title}</h3><p className="mt-3 leading-7 text-white/58">{text}</p></div>)}
          </div>
        </div>
      </section>

    </main>
  );
}
