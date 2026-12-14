"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  getCommerceAnalyticsContext,
  recordCommerceEvent,
} from "@/lib/commerce-analytics";
import { formatCop } from "@/lib/currency";
import { additionalBudgetCop } from "@/lib/purchase-simulation";

export type SimulatedPurchaseSource =
  | "PRODUCT_DETAIL"
  | "RECOMMENDATION_PRIMARY"
  | "RECOMMENDATION_ALTERNATIVE";

type SimulatedProduct = {
  id: string;
  model: string;
  storageGb: number;
  condition: "NEW" | "USED";
  priceCop: number;
};

type SimulatedPurchase = {
  id: string;
  sessionId: string | null;
  productId: string;
  productName: string;
  storageGb: number;
  condition: "NEW" | "USED";
  priceCop: number;
  source: SimulatedPurchaseSource;
  status: "confirmed";
  createdAt: string;
};

type SimulatedPurchaseButtonProps = {
  product: SimulatedProduct;
  source: SimulatedPurchaseSource;
  sessionId?: string;
  budgetCop?: number;
  label?: string;
  className?: string;
};

type PurchaseResponse =
  | { data: { purchase: SimulatedPurchase; created: boolean } }
  | { error?: { message?: string } };

function apiError(payload: unknown, fallback: string) {
  if (
    payload &&
    typeof payload === "object" &&
    "error" in payload &&
    payload.error &&
    typeof payload.error === "object" &&
    "message" in payload.error &&
    typeof payload.error.message === "string"
  ) {
    return payload.error.message;
  }
  return fallback;
}

export function SimulatedPurchaseButton({
  product,
  source,
  sessionId,
  budgetCop,
  label = "Simular compra",
  className = "inline-flex min-h-12 items-center justify-center rounded-full bg-black px-7 font-black text-white transition hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60",
}: SimulatedPurchaseButtonProps) {
  const titleId = useId();
  const descriptionId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLElement>(null);
  const idempotencyKey = useRef<string | null>(null);
  const [open, setOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [budgetConfirmed, setBudgetConfirmed] = useState(false);
  const [purchase, setPurchase] = useState<SimulatedPurchase | null>(null);

  useEffect(() => {
    if (!open) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeRef.current?.focus();

    function onKeyDown(event: KeyboardEvent) {
      if (event.key !== "Escape" || submitting) return;
      setOpen(false);
      window.setTimeout(() => triggerRef.current?.focus(), 0);
    }

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open, submitting]);

  function closeModal() {
    if (submitting) return;
    setOpen(false);
    window.setTimeout(() => triggerRef.current?.focus(), 0);
  }

  function openModal() {
    if (!purchase) {
      recordCommerceEvent({
        type: "PURCHASE_CTA_OPENED",
        path: window.location.pathname,
        productId: product.id,
        source,
      });
    }
    setOpen(true);
  }

  async function confirmPurchase() {
    const additionalCop = additionalBudgetCop(product.priceCop, budgetCop);
    if (additionalCop > 0 && !budgetConfirmed) {
      setError("Confirma expresamente el aporte adicional requerido.");
      return;
    }
    setSubmitting(true);
    setError("");
    idempotencyKey.current ??= crypto.randomUUID();
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 15_000);

    try {
      const { visitorId } = getCommerceAnalyticsContext();
      const response = await fetch("/api/purchases/simulated", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          productId: product.id,
          source,
          visitorId,
          ...(sessionId ? { sessionId } : {}),
          ...(additionalCop > 0 ? { budgetConfirmed: true } : {}),
          idempotencyKey: idempotencyKey.current,
        }),
      });
      const payload = (await response.json()) as PurchaseResponse;
      if (!response.ok || !("data" in payload)) {
        throw new Error(
          apiError(payload, "No fue posible registrar la simulación de compra."),
        );
      }
      setPurchase(payload.data.purchase);
    } catch (cause) {
      setError(
        cause instanceof DOMException && cause.name === "AbortError"
          ? "La solicitud tardó demasiado. Reintenta: se usará la misma clave para evitar duplicados."
          : cause instanceof Error
          ? cause.message
          : "No fue posible registrar la simulación de compra.",
      );
    } finally {
      window.clearTimeout(timeout);
      setSubmitting(false);
    }
  }

  const modal = open ? (
    <div
      className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto bg-black/70 p-4 backdrop-blur-sm sm:p-6"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) closeModal();
      }}
    >
      <section
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        onKeyDown={(event) => {
          if (event.key !== "Tab") return;
          const focusable = dialogRef.current?.querySelectorAll<HTMLElement>(
            'button:not([disabled]), a[href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          );
          if (!focusable?.length) return;
          const first = focusable[0];
          const last = focusable[focusable.length - 1];
          if (event.shiftKey && document.activeElement === first) {
            event.preventDefault();
            last.focus();
          } else if (!event.shiftKey && document.activeElement === last) {
            event.preventDefault();
            first.focus();
          }
        }}
        className="relative my-auto w-full max-w-2xl overflow-hidden rounded-[2rem] bg-white shadow-[0_32px_100px_rgba(0,0,0,0.35)]"
      >
        <div className="flex items-start justify-between gap-5 border-b border-[color:var(--line)] p-6 sm:p-8">
          <div>
            <p className="eyebrow">Compra simulada</p>
            <h2
              id={titleId}
              className="mt-3 font-display text-4xl font-semibold leading-none tracking-[-0.045em]"
            >
              {purchase ? "Simulación registrada" : "Confirma tu intención de compra"}
            </h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={closeModal}
            disabled={submitting}
            aria-label="Cerrar simulación de compra"
            className="grid size-11 shrink-0 place-items-center rounded-full border border-[color:var(--line-strong)] text-xl font-bold transition hover:border-black disabled:opacity-50"
          >
            ×
          </button>
        </div>

        <div className="p-6 sm:p-8">
          {purchase ? (
            <div aria-live="polite">
              <div className="rounded-3xl bg-emerald-50 p-6 text-emerald-950">
                <p className="text-xs font-black uppercase tracking-[0.13em] opacity-65">
                  Código de simulación
                </p>
                <p className="mt-2 break-all font-mono text-xl font-black">
                  {purchase.id}
                </p>
                <p className="mt-4 leading-7">
                  Registramos tu intención sobre {purchase.productName} de{" "}
                  {purchase.storageGb} GB por {formatCop(purchase.priceCop)}.
                </p>
              </div>
              <p id={descriptionId} className="mt-5 text-sm leading-6 text-[color:var(--muted)]">
                Esta simulación no constituye una venta real: no se cobró dinero, no se
                reservó inventario y la disponibilidad sigue pendiente de confirmación.
              </p>
              <button
                type="button"
                onClick={closeModal}
                className="mt-7 inline-flex min-h-12 w-full items-center justify-center rounded-full bg-black px-7 font-black text-white hover:bg-neutral-800"
              >
                Entendido
              </button>
            </div>
          ) : (
            <>
              <div className="rounded-3xl border border-[color:var(--line)] bg-[color:var(--surface)] p-5 sm:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                  <div>
                    <p className="font-mono text-xs font-bold text-[color:var(--muted)]">
                      {product.id}
                    </p>
                    <h3 className="mt-2 text-2xl font-black tracking-[-0.035em]">
                      {product.model} · {product.storageGb} GB
                    </h3>
                    <p className="mt-2 text-sm font-bold text-[color:var(--muted)]">
                      {product.condition === "NEW" ? "Nuevo" : "Usado con revisión pendiente"}
                    </p>
                  </div>
                  <div className="sm:text-right">
                    <p className="text-xs font-black uppercase tracking-[0.12em] text-[color:var(--muted)]">
                      Precio con IVA incluido
                    </p>
                    <p className="mt-1 text-2xl font-black">{formatCop(product.priceCop)}</p>
                  </div>
                </div>
              </div>

              <div id={descriptionId} className="mt-6">
                <p className="font-extrabold">Antes de confirmar</p>
                <ul className="mt-3 space-y-2 text-sm leading-6 text-[color:var(--muted)]">
                  <li>— No se cobrará dinero ni se solicitarán datos de pago.</li>
                  <li>— La simulación no reserva inventario ni garantiza entrega.</li>
                  <li>— Precio, stock y condiciones deben confirmarse con una persona.</li>
                  {product.condition === "USED" ? (
                    <li>— El equipo usado requiere inspección de batería, IMEI y componentes.</li>
                  ) : null}
                </ul>
              </div>

              {additionalBudgetCop(product.priceCop, budgetCop) > 0 ? (
                <div className="mt-6 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-amber-950">
                  <p className="font-extrabold">Aporte adicional requerido</p>
                  <p className="mt-2 text-sm leading-6">
                    Esta referencia cuesta{" "}
                    {formatCop(additionalBudgetCop(product.priceCop, budgetCop))} más
                    que el presupuesto declarado.
                  </p>
                  <label className="mt-4 flex cursor-pointer items-start gap-3 text-sm font-bold leading-6">
                    <input
                      type="checkbox"
                      checked={budgetConfirmed}
                      onChange={(event) => setBudgetConfirmed(event.target.checked)}
                      className="mt-1 size-5 accent-black"
                    />
                    <span>
                      Confirmo que conozco el aporte adicional y quiero registrar esta
                      intención de compra.
                    </span>
                  </label>
                </div>
              ) : null}

              {error ? (
                <p
                  role="alert"
                  className="mt-5 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm font-bold text-rose-950"
                >
                  {error}
                </p>
              ) : null}

              <div className="mt-7 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="min-h-12 rounded-full border border-black px-6 font-extrabold disabled:opacity-50"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => void confirmPurchase()}
                  disabled={
                    submitting ||
                    (additionalBudgetCop(product.priceCop, budgetCop) > 0 &&
                      !budgetConfirmed)
                  }
                  className="min-h-12 rounded-full bg-black px-7 font-extrabold text-white hover:bg-neutral-800 disabled:cursor-wait disabled:opacity-60"
                >
                  {submitting
                    ? "Registrando…"
                    : error
                      ? "Reintentar con la misma solicitud"
                      : "Confirmar simulación"}
                </button>
              </div>
            </>
          )}
        </div>
      </section>
    </div>
  ) : null;

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={openModal}
        className={className}
      >
        {purchase ? "Ver simulación registrada" : label}
      </button>
      {modal && typeof document !== "undefined" ? createPortal(modal, document.body) : null}
    </>
  );
}
