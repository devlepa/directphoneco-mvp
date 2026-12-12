import Link from "next/link";
import { getConfiguredWhatsAppContact } from "@/lib/whatsapp";

export function SiteFooter() {
  const contact = getConfiguredWhatsAppContact();

  return (
    <footer className="border-t border-[color:var(--line)] bg-[color:var(--canvas)]">
      <div className="mx-auto grid w-full max-w-7xl gap-10 px-5 py-12 sm:px-8 md:grid-cols-2 lg:grid-cols-[1.25fr_0.8fr_1fr] lg:py-14">
        <div className="max-w-md">
          <p className="text-lg font-black tracking-[-0.02em] text-[color:var(--ink)]">
            DirectPhone CO
          </p>
          <p className="mt-3 leading-7 text-[color:var(--muted)]">
            Orientación para comparar compra, reparación y retoma de iPhone en Bogotá.
            La decisión final siempre se confirma con una persona.
          </p>
        </div>

        <div>
          <p className="text-xs font-black uppercase tracking-[0.14em] text-[color:var(--muted)]">
            Contacto
          </p>
          {contact ? (
            <a
              href={contact.href}
              target="_blank"
              rel="noreferrer"
              className="mt-4 inline-flex font-extrabold text-[color:var(--ink)] underline decoration-black/25 underline-offset-4 transition hover:decoration-black"
            >
              WhatsApp {contact.displayNumber}
            </a>
          ) : (
            <p className="mt-4 font-bold text-[color:var(--ink)]">
              WhatsApp disponible al finalizar la guía
            </p>
          )}
          <p className="mt-2 text-sm text-[color:var(--muted)]">Bogotá, Colombia</p>
        </div>

        <div>
          <p className="text-xs font-black uppercase tracking-[0.14em] text-[color:var(--muted)]">
            Información útil
          </p>
          <ul className="mt-4 space-y-2 text-sm leading-6 text-[color:var(--muted)]">
            <li>Precios finales con IVA incluido.</li>
            <li>Stock sujeto a confirmación.</li>
            <li>Simulaciones sin pagos reales ni reserva de inventario.</li>
            <li>
              Las métricas usan un identificador aleatorio del navegador, sin nombre ni
              contacto; la base de métricas no guarda tu IP. Borrar los datos del sitio
              reinicia el conteo.
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[color:var(--line)]">
        <div className="mx-auto flex w-full max-w-7xl flex-col gap-4 px-5 py-6 text-sm text-[color:var(--muted)] sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>DirectPhone CO · Orientación local</p>
          <nav className="flex flex-wrap gap-x-5 gap-y-2" aria-label="Enlaces del pie de página">
            <Link href="/catalogo" className="transition hover:text-[color:var(--ink)]">
              Catálogo
            </Link>
            <Link href="/#como-funciona" className="transition hover:text-[color:var(--ink)]">
              Cómo funciona
            </Link>
            <Link href="/#transparencia" className="transition hover:text-[color:var(--ink)]">
              Transparencia
            </Link>
          </nav>
        </div>
      </div>
    </footer>
  );
}
