import { formatCop } from "@/lib/currency";

const routeLabels: Record<string, string> = {
  BUY: "comprar un iPhone",
  REPAIR: "reparar mi iPhone",
  TRADE_IN: "entregar mi iPhone como parte de pago",
  UNSURE: "comparar las cuatro alternativas",
  BUY_NEW: "comprar un iPhone nuevo",
  BUY_USED: "comprar un iPhone usado con inspección pendiente",
};

const priceTypeLabels: Record<string, string> = {
  CATALOG: "precio de catálogo con IVA incluido",
  ESTIMATE: "valor estimado sujeto a revisión",
  PENDING: "cotización pendiente",
};

export const DEFAULT_WHATSAPP_CONTACT_MESSAGE =
  "Hola, quiero recibir orientación de DirectPhone CO.";

export type WhatsAppContact = {
  number: string;
  displayNumber: string;
  href: string;
};

export type WhatsAppMessageInput = {
  sessionId: string;
  requestedRoute: string;
  budgetCop: number;
  recommendedRoute: string;
  routeContext?: "recommended" | "consulted";
  productName?: string | null;
  priceCop?: number | null;
  priceType?: string | null;
  currentDevice?: {
    model?: string | null;
    storageGb?: number | null;
    declaredIssue?: string | null;
  } | null;
};

export function buildWhatsAppMessage(input: WhatsAppMessageInput) {
  const deviceParts = [
    input.currentDevice?.model,
    input.currentDevice?.storageGb
      ? `${input.currentDevice.storageGb} GB`
      : null,
  ].filter(Boolean);
  const price =
    typeof input.priceCop === "number"
      ? `${formatCop(input.priceCop)} (${
          priceTypeLabels[input.priceType ?? ""] ?? "valor referencial"
        })`
      : "pendiente de cotización o diagnóstico";

  return [
    "Hola, completé la guía local de DirectPhone Co y quiero solicitar asesoría.",
    `Sesión: ${input.sessionId}.`,
    `Necesidad declarada: ${routeLabels[input.requestedRoute] ?? input.requestedRoute}.`,
    `Presupuesto máximo: ${formatCop(input.budgetCop)}.`,
    deviceParts.length > 0
      ? `Equipo actual declarado: ${deviceParts.join(" ")}.`
      : "No registré un iPhone actual.",
    input.currentDevice?.declaredIssue
      ? `Falla declarada: ${input.currentDevice.declaredIssue}.`
      : null,
    `${
      input.routeContext === "consulted"
        ? "Ruta consultada"
        : "Ruta recomendada"
    }: ${
      routeLabels[input.recommendedRoute] ?? input.recommendedRoute
    }.`,
    input.productName ? `Referencia sugerida: ${input.productName}.` : null,
    `Precio o costo mostrado: ${price}.`,
    "Entiendo que la recomendación es orientativa y requiere confirmación humana.",
  ]
    .filter((line): line is string => Boolean(line))
    .join("\n");
}

/** Converts a configured number into the digits-only format expected by wa.me. */
export function normalizeWhatsAppNumber(value: string | null | undefined) {
  const digits = (value ?? "").replace(/\D/g, "").replace(/^00/u, "");
  if (digits.length === 10) return `57${digits}`;
  if (digits.length < 11 || digits.length > 15) return null;
  return digits;
}

export function formatWhatsAppNumber(number: string) {
  if (/^57\d{10}$/u.test(number)) {
    const localNumber = number.slice(2);
    return `+57 ${localNumber.slice(0, 3)} ${localNumber.slice(3, 6)} ${localNumber.slice(6)}`;
  }

  return `+${number}`;
}

export function buildWhatsAppUrlForNumber(
  configuredNumber: string | null | undefined,
  message: string,
) {
  const phoneNumber = normalizeWhatsAppNumber(configuredNumber);
  return phoneNumber
    ? `https://wa.me/${phoneNumber}?text=${encodeURIComponent(message)}`
    : null;
}

/** Plain serializable contact data that can cross the Server/Client boundary. */
export function getWhatsAppContact(
  configuredNumber: string | null | undefined,
  message = DEFAULT_WHATSAPP_CONTACT_MESSAGE,
): WhatsAppContact | null {
  const number = normalizeWhatsAppNumber(configuredNumber);
  if (!number) return null;

  return {
    number,
    displayNumber: formatWhatsAppNumber(number),
    href: `https://wa.me/${number}?text=${encodeURIComponent(message)}`,
  };
}

export function getConfiguredWhatsAppNumber() {
  return normalizeWhatsAppNumber(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER);
}

export function getConfiguredWhatsAppContact(
  message = DEFAULT_WHATSAPP_CONTACT_MESSAGE,
) {
  return getWhatsAppContact(process.env.NEXT_PUBLIC_WHATSAPP_NUMBER, message);
}

export function buildWhatsAppUrl(message: string) {
  return buildWhatsAppUrlForNumber(
    process.env.NEXT_PUBLIC_WHATSAPP_NUMBER,
    message,
  );
}
