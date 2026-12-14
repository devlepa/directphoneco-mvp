"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import {
  getCatalogOfferById,
} from "@/data/catalog";
import { formatCop } from "@/lib/currency";
import {
  resolveCommercialVisual,
  resolveCurrentDeviceVisual,
} from "@/lib/recommendation-visual";
import { canSimulatePurchase } from "@/lib/purchase-simulation";
import { SimulatedPurchaseButton } from "@/components/purchase/simulated-purchase-button";
import {
  buildWhatsAppMessage,
  buildWhatsAppUrl,
} from "@/lib/whatsapp";

type Route = "BUY_NEW" | "BUY_USED" | "REPAIR" | "TRADE_IN";
type AlternativeStatus =
  | "recommendable"
  | "conditioned"
  | "not_evaluable"
  | "not_eligible";

type Alternative = {
  route: Route;
  priorityRank?: number;
  status: AlternativeStatus;
  productId?: string | null;
  priceCop: number | null;
  priceType: "catalog" | "estimated" | "pending";
  reasons: string[];
  restrictions: string[];
  requiresHumanReview: boolean;
};

type Recommendation = {
  primaryRoute: Route;
  recommendedProductId?: string | null;
  alternativesEvaluated: Alternative[];
  reasons: string[];
  restrictions: string[];
  displayedPriceCop: number | null;
  priceType: "catalog" | "estimated" | "pending";
  requiresHumanReview: boolean;
  ruleVersion: string;
  catalogVersion: string;
  narrativeSource: "deterministic" | "llm";
  generatedAt: string;
};

type Responses = {
  routeRequested?: "BUY" | "REPAIR" | "TRADE_IN" | "UNSURE";
  devicePurpose?: string;
  budgetCop?: number;
  primaryUse?: string;
  priority?: string;
  urgency?: string;
  conditionPreference?: string;
  hasCurrentIphone?: boolean | null;
  currentModel?: string | null;
  currentStorageGb?: number | null;
  batteryDeclared?: number | null;
  declaredProblems?: string[];
};

type Progress = {
  session: {
    id: string;
    modality: "pilot" | "demo" | "test";
    state: "started" | "in_progress" | "completed" | "error";
    participant: { code: string; universityLabel: string } | null;
  };
  responses: Responses | null;
  recommendation: Recommendation | null;
};

const routeLabels: Record<Route, string> = {
  BUY_NEW: "Comprar nuevo",
  BUY_USED: "Comprar usado con revisión",
  REPAIR: "Reparar el equipo actual",
  TRADE_IN: "Entregarlo como parte de pago",
};

const requestedLabels: Record<NonNullable<Responses["routeRequested"]>, string> = {
  BUY: "Comprar un iPhone",
  REPAIR: "Reparar mi iPhone",
  TRADE_IN: "Entregar mi iPhone como parte de pago",
  UNSURE: "Comparar las cuatro rutas",
};

const statusLabels: Record<AlternativeStatus, string> = {
  recommendable: "Recomendable",
  conditioned: "Condicionada",
  not_evaluable: "No evaluable",
  not_eligible: "No elegible",
};

const statusClasses: Record<AlternativeStatus, string> = {
  recommendable: "bg-emerald-100 text-emerald-900",
  conditioned: "bg-amber-100 text-amber-950",
  not_evaluable: "bg-slate-100 text-slate-700",
  not_eligible: "bg-rose-100 text-rose-900",
};

const priceLabels = {
  catalog: "Precio final de catálogo con IVA incluido",
  estimated: "Estimación sujeta a revisión",
  pending: "Precio o cotización pendiente",
} as const;

function priceLabel(
  route: Route,
  priceType: Alternative["priceType"],
) {
  if (route === "TRADE_IN" && priceType === "estimated") {
    return "Diferencia estimada después de retoma";
  }
  if (route === "REPAIR" && priceType === "estimated") {
    return "Costo académico estimado de reparación";
  }
  return priceLabels[priceType];
}

function uuid() {
  return crypto.randomUUID();
}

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

async function postEvent(
  sessionId: string,
  type: "RESULT_VIEWED" | "WHATSAPP_PREPARED" | "WHATSAPP_OPENED",
  data: Record<string, string>,
) {
  const stage = type === "RESULT_VIEWED" ? "RESULT" : "WHATSAPP";
  const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}/events`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ type, stage, data, idempotencyKey: uuid() }),
  });
  if (!response.ok) {
    const payload = (await response.json()) as unknown;
    throw new Error(apiError(payload, "No fue posible registrar la interacción."));
  }
}

function Price({ alternative }: { alternative: Alternative }) {
  return (
    <div>
      <p className="text-xs font-black uppercase tracking-[0.13em] text-[color:var(--muted)]">
        {priceLabel(alternative.route, alternative.priceType)}
      </p>
      <p className="mt-2 text-2xl font-black">
        {alternative.priceCop === null ? "Pendiente" : formatCop(alternative.priceCop)}
      </p>
    </div>
  );
}

function isPurchaseRoute(route: Route) {
  return route === "BUY_NEW" || route === "BUY_USED";
}

function isAdviceRoute(route: Route) {
  return route === "REPAIR" || route === "TRADE_IN";
}

function priceTypeForMessage(priceType: Alternative["priceType"]) {
  if (priceType === "estimated") return "ESTIMATE";
  return priceType.toUpperCase();
}

function buildAlternativeMessage(progress: Progress, alternative: Alternative) {
  const { responses, session } = progress;
  if (!responses) return "";
  const product = alternative.productId
    ? getCatalogOfferById(alternative.productId)
    : undefined;

  return buildWhatsAppMessage({
    sessionId: session.id,
    requestedRoute: responses.routeRequested ?? "UNSURE",
    budgetCop: responses.budgetCop ?? 0,
    recommendedRoute: alternative.route,
    routeContext: "consulted",
    productName: product ? `${product.model} ${product.storageGb} GB` : null,
    priceCop: alternative.priceCop,
    priceType: priceTypeForMessage(alternative.priceType),
    currentDevice: responses.hasCurrentIphone
      ? {
          model: responses.currentModel,
          storageGb: responses.currentStorageGb,
          declaredIssue: responses.declaredProblems?.join(", ") || null,
        }
      : null,
  });
}

function AdviceAction({
  sessionId,
  route,
  message,
  whatsappUrl,
}: {
  sessionId: string;
  route: Route;
  message: string;
  whatsappUrl: string | null;
}) {
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");

  async function copyAdvice() {
    try {
      await navigator.clipboard.writeText(message);
      setCopyState("copied");
      void postEvent(sessionId, "WHATSAPP_PREPARED", {
        interaction: "copy",
        route,
      }).catch(() => undefined);
    } catch {
      setCopyState("error");
    }
  }

  function openAdvice() {
    if (!whatsappUrl) return;
    window.open(whatsappUrl, "_blank", "noopener,noreferrer");
    void postEvent(sessionId, "WHATSAPP_OPENED", {
      interaction: "open",
      route,
    }).catch(() => undefined);
  }

  return (
    <div className="mt-5">
      {whatsappUrl ? (
        <button
          type="button"
          onClick={openAdvice}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-[#25D366] px-6 text-center font-extrabold text-black transition hover:brightness-95"
        >
          Solicitar asesoría por WhatsApp
        </button>
      ) : (
        <button
          type="button"
          onClick={() => void copyAdvice()}
          className="inline-flex min-h-12 w-full items-center justify-center rounded-full border border-black px-6 text-center font-extrabold"
        >
          Copiar solicitud de asesoría
        </button>
      )}
      {copyState === "copied" ? (
        <p className="mt-2 text-sm font-bold text-emerald-800" role="status">
          Solicitud copiada. Puedes pegarla en WhatsApp.
        </p>
      ) : copyState === "error" ? (
        <p className="mt-2 text-sm font-bold text-rose-800" role="alert">
          No se pudo copiar la solicitud.
        </p>
      ) : null}
    </div>
  );
}

function AlternativeCard({
  alternative,
  isPrimary,
  sessionId,
  adviceMessage,
  adviceUrl,
  budgetCop,
  currentDeviceVisual,
}: {
  alternative: Alternative;
  isPrimary: boolean;
  sessionId: string;
  adviceMessage: string;
  adviceUrl: string | null;
  budgetCop?: number;
  currentDeviceVisual?: ReturnType<typeof resolveCurrentDeviceVisual>;
}) {
  const product = alternative.productId
    ? getCatalogOfferById(alternative.productId)
    : undefined;
  const visual = product
    ? resolveCommercialVisual(product.id)
    : alternative.route === "REPAIR"
      ? currentDeviceVisual
      : undefined;
  const purchaseEligible =
    isPurchaseRoute(alternative.route) &&
    canSimulatePurchase(
      alternative.status,
      product,
      alternative.priceCop,
      budgetCop,
    );
  const purchaseAllowed = purchaseEligible && !isPrimary;
  const adviceTitle =
    alternative.route === "REPAIR"
      ? "Requiere diagnóstico técnico y asesoría humana."
      : "Requiere inspección, avalúo y asesoría humana.";

  return (
    <article className="flex h-full flex-col rounded-3xl border border-[color:var(--line)] bg-white p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {alternative.priorityRank ? (
            <span
              className="grid size-7 place-items-center rounded-full bg-black text-xs font-black text-white"
              aria-label={`Prioridad ${alternative.priorityRank}`}
            >
              {alternative.priorityRank}
            </span>
          ) : null}
          <p className="text-xs font-black uppercase tracking-[0.14em] text-[color:var(--accent)]">
            {routeLabels[alternative.route]}
          </p>
        </div>
        <span
          className={`rounded-full px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.1em] ${statusClasses[alternative.status]}`}
        >
          {statusLabels[alternative.status]}
        </span>
      </div>
      <h3 className="mt-4 text-2xl font-extrabold tracking-[-0.03em]">
        {product ? `${product.model} · ${product.storageGb} GB` : routeLabels[alternative.route]}
      </h3>
      {visual ? (
        <div className="relative mt-5 aspect-[16/9] overflow-hidden rounded-2xl bg-[color:var(--surface)]">
          <Image
            src={visual.src}
            alt={visual.alt}
            fill
            sizes="(max-width: 1024px) 100vw, 50vw"
            className="object-contain p-4"
          />
        </div>
      ) : alternative.route === "REPAIR" ? (
        <div
          aria-label="Imagen del equipo actual no disponible"
          className="mt-5 grid aspect-[16/9] place-items-center rounded-2xl bg-[color:var(--surface)] text-5xl text-[color:var(--muted)]"
        >
          ◎
        </div>
      ) : null}
      <div className="mt-5">
        <Price alternative={alternative} />
      </div>
      <div className="mt-6 flex-1">
        <p className="text-xs font-black uppercase tracking-[0.12em] text-[color:var(--muted)]">
          Motivos de evaluación
        </p>
        <ul className="mt-3 space-y-2 text-sm leading-6 text-[color:var(--muted)]">
          {alternative.reasons.slice(0, 3).map((reason) => (
            <li key={reason} className="flex gap-2">
              <span aria-hidden="true">—</span>
              {reason}
            </li>
          ))}
        </ul>
      </div>
      {alternative.restrictions.length > 0 ? (
        <details className="mt-5 rounded-2xl bg-[color:var(--surface)] p-4">
          <summary className="cursor-pointer text-sm font-extrabold">
            Restricciones y pendientes ({alternative.restrictions.length})
          </summary>
          <ul className="mt-3 space-y-2 text-sm leading-6 text-[color:var(--muted)]">
            {alternative.restrictions.map((restriction) => (
              <li key={restriction}>— {restriction}</li>
            ))}
          </ul>
        </details>
      ) : null}
      {alternative.requiresHumanReview ? (
        <p className="mt-4 text-xs font-black uppercase tracking-[0.11em] text-[color:var(--muted)]">
          Requiere revisión humana
        </p>
      ) : null}
      {purchaseAllowed && product ? (
        <div className="mt-5 border-t border-[color:var(--line)] pt-5">
          <SimulatedPurchaseButton
            product={{
              id: product.id,
              model: product.model,
              storageGb: product.storageGb,
              condition: product.condition,
              priceCop: product.priceCop,
            }}
            source="RECOMMENDATION_ALTERNATIVE"
            sessionId={sessionId}
            budgetCop={budgetCop}
            label="Simular esta compra"
            className="inline-flex min-h-12 w-full items-center justify-center rounded-full bg-black px-6 text-center font-extrabold text-white hover:bg-neutral-800"
          />
        </div>
      ) : null}
      {isPurchaseRoute(alternative.route) && isPrimary && purchaseEligible ? (
        <p className="mt-5 rounded-2xl bg-[color:var(--surface)] p-4 text-sm font-bold leading-6 text-[color:var(--muted)]">
          Esta es la recomendación principal. Puedes simularla desde el resumen superior.
        </p>
      ) : null}
      {isPurchaseRoute(alternative.route) && !purchaseEligible ? (
        <p className="mt-5 rounded-2xl bg-[color:var(--surface)] p-4 text-sm font-bold leading-6 text-[color:var(--muted)]">
          Esta alternativa no está habilitada para simulación porque falta una referencia
          comercial vigente con precio de catálogo.
        </p>
      ) : null}
      {isAdviceRoute(alternative.route) ? (
        <div className="mt-5 border-t border-[color:var(--line)] pt-5">
          <p className="rounded-2xl bg-[color:var(--surface)] p-4 text-sm font-bold leading-6">
            {adviceTitle}
          </p>
          <AdviceAction
            sessionId={sessionId}
            route={alternative.route}
            message={adviceMessage}
            whatsappUrl={adviceUrl}
          />
        </div>
      ) : null}
    </article>
  );
}

export function ResultView() {
  const searchParams = useSearchParams();
  const sessionId = searchParams.get("session");

  // Result routes are also preserved by React Activity. A session key resets
  // progress and the RESULT_VIEWED guard whenever the URL selects a new run.
  return <SessionResultView key={sessionId ?? "missing-session"} sessionId={sessionId} />;
}

function SessionResultView({ sessionId }: { sessionId: string | null }) {
  const viewed = useRef(false);
  const [progress, setProgress] = useState<Progress | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [finalizing, setFinalizing] = useState(false);
  const [confirmFinalize, setConfirmFinalize] = useState(false);
  const [copyState, setCopyState] = useState<"idle" | "copied" | "error">("idle");

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        if (!sessionId) throw new Error("Falta el identificador de la sesión.");
        const response = await fetch(`/api/sessions/${encodeURIComponent(sessionId)}`, {
          cache: "no-store",
        });
        const payload = (await response.json()) as
          | { data: Progress }
          | { error?: { message?: string } };
        if (!response.ok || !("data" in payload)) {
          throw new Error(apiError(payload, "No fue posible recuperar el resultado."));
        }
        if (!payload.data.recommendation || !payload.data.responses) {
          throw new Error("La sesión aún no tiene una recomendación completa.");
        }
        if (!viewed.current) {
          viewed.current = true;
          try {
            await postEvent(sessionId, "RESULT_VIEWED", {
              primaryRoute: payload.data.recommendation.primaryRoute,
            });
          } catch (cause) {
            viewed.current = false;
            throw cause;
          }
        }
        if (cancelled) return;
        setProgress(payload.data);
        setLoading(false);
      } catch (cause) {
        if (!cancelled) {
          setError(cause instanceof Error ? cause.message : "No fue posible abrir el resultado.");
          setLoading(false);
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [sessionId]);

  const message = useMemo(() => {
    if (!progress?.responses || !progress.recommendation) return "";
    const { responses, recommendation, session } = progress;
    const primary = recommendation.alternativesEvaluated.find(
      (alternative) => alternative.route === recommendation.primaryRoute,
    );
    const product = recommendation.recommendedProductId
      ? getCatalogOfferById(recommendation.recommendedProductId)
      : undefined;
    return buildWhatsAppMessage({
      sessionId: session.id,
      requestedRoute: responses.routeRequested ?? "UNSURE",
      budgetCop: responses.budgetCop ?? 0,
      recommendedRoute: recommendation.primaryRoute,
      productName: product ? `${product.model} ${product.storageGb} GB` : null,
      priceCop: recommendation.displayedPriceCop,
      priceType: primary ? priceTypeForMessage(primary.priceType) : "PENDING",
      currentDevice: responses.hasCurrentIphone
        ? {
            model: responses.currentModel,
            storageGb: responses.currentStorageGb,
            declaredIssue: responses.declaredProblems?.join(", ") || null,
          }
        : null,
    });
  }, [progress]);

  async function finalize() {
    if (!progress) return;
    setFinalizing(true);
    setError("");
    try {
      const response = await fetch(
        `/api/sessions/${encodeURIComponent(progress.session.id)}/finalize`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ resultViewed: true, idempotencyKey: uuid() }),
        },
      );
      const payload = (await response.json()) as
        | { data: Progress }
        | { error?: { message?: string } };
      if (!response.ok || !("data" in payload)) {
        throw new Error(apiError(payload, "No fue posible finalizar el recorrido."));
      }
      setProgress(payload.data);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No fue posible finalizar el recorrido.");
    } finally {
      setFinalizing(false);
    }
  }

  async function copyMessage() {
    if (!progress || !message) return;
    try {
      await navigator.clipboard.writeText(message);
      setCopyState("copied");
      void postEvent(progress.session.id, "WHATSAPP_PREPARED", {
        interaction: "copy",
      }).catch(() => undefined);
    } catch {
      setCopyState("error");
    }
  }

  function openWhatsApp(url: string) {
    if (!progress) return;
    window.open(url, "_blank", "noopener,noreferrer");
    void postEvent(progress.session.id, "WHATSAPP_OPENED", {
      interaction: "open",
    }).catch(() => undefined);
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-6xl px-5 py-16 sm:px-8">
        <div className="h-[38rem] animate-pulse rounded-[2rem] bg-white/70" />
      </div>
    );
  }

  if (!progress?.recommendation || !progress.responses) {
    return (
      <div className="mx-auto flex w-full max-w-3xl flex-1 items-center px-5 py-20 sm:px-8">
        <div className="w-full rounded-[2rem] border border-[color:var(--line)] bg-white p-8 text-center sm:p-12">
          <span className="mx-auto grid size-16 place-items-center rounded-full bg-[color:var(--surface-bright)] text-2xl font-black">
            ?
          </span>
          <h1 className="mt-6 font-display text-4xl font-semibold">No hay resultado disponible.</h1>
          <p className="mx-auto mt-4 max-w-xl leading-7 text-[color:var(--muted)]">{error}</p>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="mt-7 inline-flex min-h-12 items-center rounded-full bg-black px-7 font-extrabold text-white"
          >
            Reintentar esta sesión
          </button>
          <Link
            href="/piloto"
            className="mt-4 block text-sm font-bold text-[color:var(--muted)] underline underline-offset-4"
          >
            Volver a los códigos del piloto
          </Link>
        </div>
      </div>
    );
  }

  const { recommendation, responses, session } = progress;
  const primary = recommendation.alternativesEvaluated.find(
    (alternative) => alternative.route === recommendation.primaryRoute,
  )!;
  const primaryProductId = primary.productId ?? recommendation.recommendedProductId;
  const product = primaryProductId
    ? getCatalogOfferById(primaryProductId)
    : undefined;
  const image =
    primary.route === "REPAIR"
      ? resolveCurrentDeviceVisual(
          responses.currentModel,
          responses.currentStorageGb,
        )
      : resolveCommercialVisual(primaryProductId ?? "");
  const hasPrimaryVisual = Boolean(image) || primary.route === "REPAIR";
  const whatsappUrl = buildWhatsAppUrl(message);
  const primaryPurchaseAllowed =
    isPurchaseRoute(primary.route) &&
    canSimulatePurchase(
      primary.status,
      product,
      primary.priceCop,
      responses.budgetCop,
    );
  const completed = session.state === "completed";

  return (
    <div className="mx-auto w-full max-w-6xl px-5 py-12 sm:px-8 lg:py-16">
      <div className="mb-7 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="eyebrow">Resultado orientativo</p>
          <p className="mt-2 text-sm text-[color:var(--muted)]">
            Sesión {session.id.slice(0, 8)} · {session.participant?.code ?? "demostración"}
          </p>
        </div>
        {!completed ? (
          <Link
            href={`/guia?session=${encodeURIComponent(session.id)}&mode=${session.modality}`}
            className="rounded-full border border-[color:var(--line-strong)] bg-white px-5 py-2.5 text-sm font-bold"
          >
            Modificar respuestas
          </Link>
        ) : (
          <span className="rounded-full bg-emerald-100 px-4 py-2 text-xs font-black uppercase tracking-[0.12em] text-emerald-950">
            Recorrido finalizado
          </span>
        )}
      </div>

      <section className="overflow-hidden rounded-[2.25rem] bg-[color:var(--ink)] p-5 text-white shadow-[0_35px_100px_rgba(0,0,0,0.22)] sm:p-8 lg:p-10">
        <div className={hasPrimaryVisual ? "grid gap-8 lg:grid-cols-[1fr_17rem] lg:items-center" : ""}>
          <div>
            <p className="text-xs font-black uppercase tracking-[0.17em] text-[color:var(--surface-bright)]">
              Ruta principal · {routeLabels[recommendation.primaryRoute]}
            </p>
            <h1 className="mt-4 font-display text-4xl font-semibold leading-[0.98] tracking-[-0.045em] sm:text-6xl">
              {product
                ? `${product.model} · ${product.storageGb} GB`
                : routeLabels[recommendation.primaryRoute]}
            </h1>
            {recommendation.narrativeSource === "llm" ? (
              <div className="mt-5 max-w-2xl rounded-2xl border border-white/15 bg-white/[0.06] px-5 py-4">
                <p className="text-xs font-black uppercase tracking-[0.13em] text-[color:var(--surface-bright)]">
                  Explicación redactada por IA local
                </p>
                <p className="mt-3 text-lg leading-8 text-white/80">
                  {recommendation.reasons[0]}
                </p>
                <p className="mt-3 border-t border-white/10 pt-3 text-xs leading-5 text-white/50">
                  La recomendación fue calculada por el motor de reglas. La IA local solo
                  redactó este párrafo; no cambió la ruta, el producto, el precio ni las
                  restricciones.
                </p>
              </div>
            ) : (
              <div className="mt-5 max-w-2xl">
                <p className="text-xs font-black uppercase tracking-[0.13em] text-[color:var(--surface-bright)]">
                  Explicación del motor de reglas
                </p>
                <p className="mt-3 text-lg leading-8 text-white/65">
                  {recommendation.reasons[0]}
                </p>
              </div>
            )}
            <div className="mt-7 flex flex-wrap gap-3">
              <span className="rounded-full border border-white/20 px-4 py-2 text-xs font-black uppercase tracking-[0.12em]">
                {statusLabels[primary.status]}
              </span>
              {recommendation.requiresHumanReview ? (
                <span className="rounded-full border border-white/20 px-4 py-2 text-xs font-black uppercase tracking-[0.12em]">
                  Revisión humana requerida
                </span>
              ) : null}
            </div>
          </div>
          {hasPrimaryVisual ? (
            <div className="relative mt-8 aspect-square overflow-hidden rounded-2xl bg-white lg:mt-0">
              {image ? (
                <Image
                  src={image.src}
                  alt={image.alt}
                  fill
                  sizes="(max-width: 1024px) 100vw, 17rem"
                  className="object-contain p-4"
                />
              ) : (
                <span
                  aria-label="Imagen del equipo actual no disponible"
                  className="grid h-full place-items-center text-7xl text-[color:var(--muted)]"
                >
                  ◎
                </span>
              )}
            </div>
          ) : null}
        </div>

        <dl className="mt-9 grid gap-px overflow-hidden rounded-2xl bg-white/10 sm:grid-cols-3">
          <div className="bg-white/[0.055] p-5">
            <dt className="text-xs font-black uppercase tracking-[0.13em] text-white/50">
              Necesidad declarada
            </dt>
            <dd className="mt-2 font-extrabold">
              {responses.routeRequested
                ? requestedLabels[responses.routeRequested]
                : "No registrada"}
            </dd>
          </div>
          <div className="bg-white/[0.055] p-5">
            <dt className="text-xs font-black uppercase tracking-[0.13em] text-white/50">
              Presupuesto máximo
            </dt>
            <dd className="mt-2 font-extrabold">
              {responses.budgetCop ? formatCop(responses.budgetCop) : "No registrado"}
            </dd>
          </div>
          <div className="bg-[color:var(--surface-bright)] p-5 text-[color:var(--ink)]">
            <dt className="text-xs font-black uppercase tracking-[0.13em] opacity-55">
              {priceLabel(recommendation.primaryRoute, recommendation.priceType)}
            </dt>
            <dd className="mt-2 text-xl font-black">
              {recommendation.displayedPriceCop === null
                ? "Pendiente"
                : formatCop(recommendation.displayedPriceCop)}
            </dd>
          </div>
        </dl>

        {recommendation.restrictions.length > 0 ? (
          <div className="mt-8 rounded-2xl border border-white/12 bg-white/[0.05] p-5">
            <h2 className="text-sm font-black uppercase tracking-[0.14em] text-white/55">
              Restricciones, riesgos y datos pendientes
            </h2>
            <ul className="mt-4 grid gap-3 text-sm leading-6 text-white/70 sm:grid-cols-2">
              {recommendation.restrictions.map((restriction) => (
                <li key={restriction}>— {restriction}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {primaryPurchaseAllowed && product ? (
          <div className="mt-8 grid gap-5 rounded-2xl bg-white p-5 text-black sm:grid-cols-[1fr_auto] sm:items-center">
            <div>
              <p className="text-xs font-black uppercase tracking-[0.13em] text-[color:var(--muted)]">
                Siguiente paso del MVP
              </p>
              <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.03em]">
                Registra una intención de compra sin pagar.
              </h2>
              <p className="mt-2 text-sm leading-6 text-[color:var(--muted)]">
                No reserva inventario ni confirma disponibilidad o entrega.
              </p>
            </div>
            <SimulatedPurchaseButton
              product={{
                id: product.id,
                model: product.model,
                storageGb: product.storageGb,
                condition: product.condition,
                priceCop: product.priceCop,
              }}
              source="RECOMMENDATION_PRIMARY"
              sessionId={session.id}
              budgetCop={responses.budgetCop}
              label="Simular compra recomendada"
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-black px-7 text-center font-black text-white hover:bg-neutral-800"
            />
          </div>
        ) : null}

        {isAdviceRoute(primary.route) ? (
          <div className="mt-8 rounded-2xl bg-white p-5 text-black sm:p-6">
            <p className="text-xs font-black uppercase tracking-[0.13em] text-[color:var(--muted)]">
              Asesoría necesaria
            </p>
            <h2 className="mt-2 text-2xl font-extrabold tracking-[-0.03em]">
              {primary.route === "REPAIR"
                ? "La reparación requiere un diagnóstico técnico."
                : "La retoma requiere inspección y avalúo del equipo."}
            </h2>
            <p className="mt-2 text-sm leading-6 text-[color:var(--muted)]">
              Continúa con una persona por WhatsApp para confirmar el estado, el valor y
              los siguientes pasos.
            </p>
            <AdviceAction
              sessionId={session.id}
              route={primary.route}
              message={message}
              whatsappUrl={whatsappUrl}
            />
          </div>
        ) : null}
      </section>

      <section className="mt-12">
        <div className="max-w-3xl">
          <p className="eyebrow">Comparación completa</p>
          <h2 className="mt-3 text-4xl font-extrabold tracking-[-0.04em]">
            Las cuatro rutas, ordenadas por prioridad.
          </h2>
          <p className="mt-4 leading-7 text-[color:var(--muted)]">
            El motor ordena las rutas con reglas verificables; el modelo local solo mejora la
            explicación. Un costo desconocido nunca se presenta como económicamente superior.
          </p>
        </div>
        <div className="mt-8 grid gap-5 lg:grid-cols-2">
          {recommendation.alternativesEvaluated.map((alternative) => {
            const adviceMessage = buildAlternativeMessage(progress, alternative);
            return (
              <AlternativeCard
                key={alternative.route}
                alternative={alternative}
                isPrimary={alternative.route === recommendation.primaryRoute}
                sessionId={session.id}
                adviceMessage={adviceMessage}
                adviceUrl={buildWhatsAppUrl(adviceMessage)}
                budgetCop={progress.responses?.budgetCop}
                currentDeviceVisual={resolveCurrentDeviceVisual(
                  progress.responses?.currentModel,
                  progress.responses?.currentStorageGb,
                )}
              />
            );
          })}
        </div>
      </section>

      <section className="mt-12 grid gap-6 rounded-[2rem] border border-[color:var(--line)] bg-white p-6 sm:p-8 lg:grid-cols-[1fr_auto] lg:items-center">
        <div>
          <p className="eyebrow">Asesoría opcional</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-[-0.035em]">
            El mensaje está preparado; nunca se envía solo.
          </h2>
          <p className="mt-3 max-w-3xl text-sm leading-6 text-[color:var(--muted)]">
            Incluye sesión, necesidad, presupuesto, equipo declarado, ruta, precio o pendiente
            y solicitud de confirmación humana. No incluye datos personales ni IMEI.
          </p>
          {copyState === "copied" ? (
            <p className="mt-3 text-sm font-bold text-emerald-800">Mensaje copiado.</p>
          ) : copyState === "error" ? (
            <p className="mt-3 text-sm font-bold">No se pudo copiar automáticamente.</p>
          ) : null}
        </div>
        <div className="flex flex-col gap-3 sm:flex-row lg:flex-col">
          <button
            type="button"
            onClick={() => void copyMessage()}
            className="min-h-12 rounded-full border border-[color:var(--line-strong)] px-6 font-extrabold"
          >
            Copiar mensaje
          </button>
          {whatsappUrl ? (
            <button
              type="button"
              onClick={() => openWhatsApp(whatsappUrl)}
              className="min-h-12 rounded-full bg-[#25D366] px-6 font-extrabold text-black"
            >
              Abrir WhatsApp
            </button>
          ) : (
            <p className="max-w-xs text-xs leading-5 text-[color:var(--muted)]">
              No hay un número verificado configurado; copiar el mensaje mantiene el piloto
              operativo.
            </p>
          )}
        </div>
      </section>

      {!completed && session.modality === "pilot" ? (
        <a
          href="#finalizar-recorrido"
          className="sticky top-20 z-20 mt-5 flex min-h-12 items-center justify-center rounded-full border border-black bg-white/95 px-5 text-center text-sm font-black shadow-lg backdrop-blur"
        >
          Cuando termines de revisar, recuerda finalizar el recorrido ↓
        </a>
      ) : null}

      <section
        id="finalizar-recorrido"
        className="mt-8 scroll-mt-28 rounded-[2rem] bg-[color:var(--surface)] p-6 sm:p-8"
      >
        {error ? (
          <p role="alert" className="mb-5 rounded-2xl border border-black bg-white p-4 text-sm font-bold">
            {error}
          </p>
        ) : null}
        {completed ? (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-extrabold">Recorrido guardado y finalizado.</h2>
              <p className="mt-2 text-sm text-[color:var(--muted)]">
                La sesión, respuestas, recomendación y visualización quedaron en SQLite.
              </p>
            </div>
            <Link
              href={session.modality === "pilot" ? "/piloto" : "/guia"}
              className="inline-flex min-h-12 items-center justify-center rounded-full bg-black px-7 font-extrabold text-white"
            >
              {session.modality === "pilot" ? "Volver al piloto" : "Nueva demostración"}
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h2 className="text-2xl font-extrabold">¿Terminaste de revisar el resultado?</h2>
              <p className="mt-2 text-sm text-[color:var(--muted)]">
                Finalizar bloquea cambios posteriores y, en modo piloto, completa el código.
              </p>
            </div>
            {confirmFinalize ? (
              <div className="flex flex-col gap-2 sm:items-end">
                <p className="max-w-sm text-sm font-bold">
                  Confirma solo después de revisar el resultado. Esta acción no se puede
                  deshacer.
                </p>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => void finalize()}
                    disabled={finalizing}
                    className="min-h-12 rounded-full bg-black px-7 font-extrabold text-white disabled:opacity-60"
                  >
                    {finalizing ? "Finalizando…" : "Sí, finalizar"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmFinalize(false)}
                    disabled={finalizing}
                    className="min-h-12 rounded-full border border-black px-6 font-extrabold disabled:opacity-60"
                  >
                    Seguir revisando
                  </button>
                </div>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setConfirmFinalize(true)}
                className="min-h-12 rounded-full bg-black px-7 font-extrabold text-white"
              >
                Finalizar recorrido
              </button>
            )}
          </div>
        )}
      </section>

      <p className="mt-7 text-center text-xs leading-5 text-[color:var(--muted)]">
        Reglas {recommendation.ruleVersion} · catálogo {recommendation.catalogVersion.slice(0, 32)}…
      </p>
    </div>
  );
}
