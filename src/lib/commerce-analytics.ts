import "client-only";

export type CommerceAnalyticsSource =
  | "GLOBAL_CTA"
  | "PRODUCT_DETAIL"
  | "RECOMMENDATION_PRIMARY"
  | "RECOMMENDATION_ALTERNATIVE";

type AnalyticsContext = {
  visitorId: string;
  visitId: string;
};

type CommerceEvent =
  | { type: "PAGE_VIEW"; path: string }
  | {
      type: "PURCHASE_CTA_OPENED";
      path: string;
      source: CommerceAnalyticsSource;
      productId?: string;
    };

const VISITOR_STORAGE_KEY = "directphone.analytics.visitor.v1";
const VISIT_STORAGE_KEY = "directphone.analytics.visit.v1";
const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

let memoryVisitorId: string | null = null;
let memoryVisitId: string | null = null;

function storedUuid(
  storage: Storage | null,
  key: string,
  memoryValue: string | null,
): string {
  if (!storage) return memoryValue ?? crypto.randomUUID();

  try {
    const current = storage.getItem(key);
    if (current && UUID_PATTERN.test(current)) return current;

    const created = crypto.randomUUID();
    storage.setItem(key, created);
    return created;
  } catch {
    return memoryValue ?? crypto.randomUUID();
  }
}

function browserStorage(kind: "localStorage" | "sessionStorage"): Storage | null {
  try {
    return window[kind];
  } catch {
    return null;
  }
}

export function getCommerceAnalyticsContext(): AnalyticsContext {
  if (typeof window === "undefined") {
    throw new Error("La identidad analítica solo está disponible en el navegador.");
  }

  memoryVisitorId = storedUuid(
    browserStorage("localStorage"),
    VISITOR_STORAGE_KEY,
    memoryVisitorId,
  );
  memoryVisitId = storedUuid(
    browserStorage("sessionStorage"),
    VISIT_STORAGE_KEY,
    memoryVisitId,
  );

  return { visitorId: memoryVisitorId, visitId: memoryVisitId };
}

function isTrackablePath(path: string): boolean {
  return (
    path.startsWith("/") &&
    !path.startsWith("/admin") &&
    !path.startsWith("/api") &&
    !path.includes("?") &&
    !path.includes("#") &&
    path.length <= 200
  );
}

export function recordCommerceEvent(event: CommerceEvent): void {
  if (typeof window === "undefined" || !isTrackablePath(event.path)) return;

  let context: AnalyticsContext;
  try {
    context = getCommerceAnalyticsContext();
  } catch {
    return;
  }

  void fetch("/api/analytics/events", {
    method: "POST",
    cache: "no-store",
    credentials: "same-origin",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...context,
      ...event,
      idempotencyKey: crypto.randomUUID(),
    }),
  }).catch(() => {
    // Las métricas nunca deben interrumpir la navegación ni la compra simulada.
  });
}
