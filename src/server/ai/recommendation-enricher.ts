import { z } from "zod";
import type { Recommendation } from "@/domain/recommendation";
import type { AdvisorInput } from "@/features/advisor/advisor.types";
import type { CompleteResponses } from "@/server/pilot/schemas";

export const RECOMMENDATION_LLM_PROMPT_VERSION =
  "directphone-recommendation-narrative-v4-local";

export const recommendationLlmModeSchema = z.enum(["off", "shadow", "assist"]);

export const recommendationNarrativeSchema = z
  .object({
    explanation: z.string().trim().min(20).max(280),
  })
  .strict();

export type RecommendationLlmMode = z.infer<typeof recommendationLlmModeSchema>;
export type RecommendationNarrativeOutput = z.infer<
  typeof recommendationNarrativeSchema
>;

export type RecommendationLlmConfig = {
  mode: RecommendationLlmMode;
  model: string;
  timeoutMs: number;
  promptVersion: string;
};

export type RecommendationNarrativeContext = {
  purpose: string | null;
  profile: {
    objective: AdvisorInput["profile"]["objective"];
    budgetCop: number;
    primaryUse: AdvisorInput["profile"]["primaryUse"];
    conditionPreference: AdvisorInput["profile"]["conditionPreference"];
    priority: AdvisorInput["profile"]["priority"];
    urgency: AdvisorInput["profile"]["urgency"];
  };
  currentDevice: null | {
    model: string;
    storageGb: number | null;
    knownFailures: string[];
    functionality: string;
    overallCondition: string;
  };
  decision: {
    primaryRoute: Recommendation["primaryRoute"];
    priorityOrder: Recommendation["priorityOrder"];
    deterministicExplanation: string;
    factors: string[];
    primary: Recommendation["comparisons"][number];
    comparisons: Array<{
      route: Recommendation["comparisons"][number]["route"];
      status: Recommendation["comparisons"][number]["status"];
      productId: string | null;
      model: string | null;
      priceCop: number | null;
      priceType: Recommendation["comparisons"][number]["priceType"];
      reasons: string[];
      restrictions: string[];
      pendingData: string[];
      requiresHumanReview: boolean;
    }>;
    rulesVersion: string;
    catalogVersion: string;
  };
};

export type RecommendationLlmClientRequest = {
  context: RecommendationNarrativeContext;
  model: string;
  timeoutMs: number;
  promptVersion: string;
};

export type RecommendationLlmClientResponse = {
  output: unknown;
  inputTokens?: number;
  outputTokens?: number;
};

export interface RecommendationLlmClient {
  generateNarrative(
    request: RecommendationLlmClientRequest,
  ): Promise<RecommendationLlmClientResponse>;
}

export type RecommendationNarrativeMetadata = {
  provider: "ollama";
  model: string;
  promptVersion: string;
  mode: RecommendationLlmMode;
  status: "disabled" | "success" | "fallback";
  latencyMs: number;
  inputTokens?: number;
  outputTokens?: number;
  fallbackReason?:
    | "client_unavailable"
    | "provider_error"
    | "invalid_output"
    | "unsafe_output";
};

export type RecommendationNarrativeResult = {
  explanation: string;
  source: "deterministic" | "llm";
  metadata: RecommendationNarrativeMetadata;
};

type EnrichRecommendationNarrativeInput = {
  input: AdvisorInput;
  responses: CompleteResponses;
  recommendation: Recommendation;
};

const DEFAULT_MODEL = "gemma3:270m";
const DEFAULT_TIMEOUT_MS = 20_000;
const MIN_TIMEOUT_MS = 1_000;
const MAX_TIMEOUT_MS = 30_000;
const llmModelSchema = z
  .string()
  .trim()
  .min(1)
  .max(80)
  .refine((model) => !model.toLocaleLowerCase("en-US").endsWith(":cloud"), {
    message: "El modelo debe estar descargado y ejecutarse localmente.",
  });

const forbiddenClaims = [
  /\bstock\b/u,
  /\ben\s+existencia\b/u,
  /\bentrega\s+inmediata\b/u,
  /\bdisponibilidad\s+confirmada\b/u,
  /\bdisponibilidad\s+(?:es\s+)?(?:clara|segura|garantizada)\b/u,
  /\bgarantia\s+confirmada\b/u,
  /\bcertificad[oa]s?\b/u,
  /\bimei\s+(?:limpio|verificado|confirmado)\b/u,
  /\bdiagnostico\s+(?:confirmado|definitivo)\b/u,
  /\bcotizacion\s+definitiva\b/u,
  /\bretoma\s+(?:garantizada|confirmada)\b/u,
  /\bbateria\s+(?:verificada|confirmada)\b/u,
];

function normalizedForGuard(value: string) {
  return value
    .normalize("NFD")
    .replaceAll(/[\u0300-\u036f]/g, "")
    .toLocaleLowerCase("es-CO");
}

export function sanitizePurposeForLlm(value: string | undefined): string | null {
  if (!value?.trim()) return null;

  const sanitized = value
    .replaceAll(/\b[\w.%+-]+@[\w.-]+\.[A-Z]{2,}\b/giu, "[correo omitido]")
    .replaceAll(/(?:https?:\/\/|www\.)\S+/giu, "[enlace omitido]")
    .replaceAll(/\+?\d(?:[\s().-]*\d){6,}/gu, "[dato numérico omitido]")
    .trim();

  return sanitized || null;
}

export function isSafeRecommendationNarrative(value: string): boolean {
  if (/\d/u.test(value)) return false;
  if (!/[.!?]$/u.test(value.trim())) return false;
  const normalized = normalizedForGuard(value);
  return forbiddenClaims.every((claim) => !claim.test(normalized));
}

function parseTimeout(value: string | undefined): number {
  if (!value) return DEFAULT_TIMEOUT_MS;
  const parsed = Number(value);
  if (!Number.isInteger(parsed)) return DEFAULT_TIMEOUT_MS;
  return Math.min(MAX_TIMEOUT_MS, Math.max(MIN_TIMEOUT_MS, parsed));
}

export function readRecommendationLlmConfig(
  environment: Record<string, string | undefined> = process.env,
): RecommendationLlmConfig {
  const mode = recommendationLlmModeSchema.catch("off").parse(
    environment.DIRECTPHONE_LLM_MODE?.trim().toLocaleLowerCase("en-US"),
  );
  const model = llmModelSchema
    .catch(DEFAULT_MODEL)
    .parse(environment.DIRECTPHONE_LLM_MODEL?.trim());

  return {
    mode,
    model,
    timeoutMs: parseTimeout(environment.DIRECTPHONE_LLM_TIMEOUT_MS),
    promptVersion: RECOMMENDATION_LLM_PROMPT_VERSION,
  };
}

export function buildRecommendationNarrativeContext({
  input,
  responses,
  recommendation,
}: EnrichRecommendationNarrativeInput): RecommendationNarrativeContext {
  const primary = recommendation.comparisons.find(
    (comparison) => comparison.route === recommendation.primaryRoute,
  );

  if (!primary) {
    throw new Error("La recomendación no contiene su comparación principal.");
  }

  return {
    purpose: sanitizePurposeForLlm(responses.devicePurpose),
    profile: {
      objective: input.profile.objective,
      budgetCop: input.profile.budgetCop,
      primaryUse: input.profile.primaryUse,
      conditionPreference: input.profile.conditionPreference,
      priority: input.profile.priority,
      urgency: input.profile.urgency,
    },
    currentDevice: input.currentDevice
      ? {
          model: input.currentDevice.model,
          storageGb: input.currentDevice.storageGb,
          knownFailures: [...input.currentDevice.knownFailures],
          functionality: input.currentDevice.functionality ?? "UNKNOWN",
          overallCondition: input.currentDevice.overallCondition ?? "UNKNOWN",
        }
      : null,
    decision: {
      primaryRoute: recommendation.primaryRoute,
      priorityOrder: [...recommendation.priorityOrder],
      deterministicExplanation: recommendation.explanation,
      factors: [...recommendation.factors],
      primary: {
        ...primary,
        advantages: [...primary.advantages],
        disadvantages: [...primary.disadvantages],
        reasons: [...primary.reasons],
        restrictions: [...primary.restrictions],
        risks: [...primary.risks],
        pendingData: [...primary.pendingData],
      },
      comparisons: recommendation.priorityOrder.map((route) => {
        const comparison = recommendation.comparisons.find(
          (item) => item.route === route,
        );
        if (!comparison) {
          throw new Error(`La prioridad incluye una ruta no evaluada: ${route}.`);
        }
        return {
          route: comparison.route,
          status: comparison.status,
          productId: comparison.productId ?? null,
          model: comparison.model ?? null,
          priceCop: comparison.priceCop,
          priceType: comparison.priceType,
          reasons: [...comparison.reasons],
          restrictions: [...comparison.restrictions],
          pendingData: [...comparison.pendingData],
          requiresHumanReview: comparison.requiresHumanReview,
        };
      }),
      rulesVersion: recommendation.rulesVersion,
      catalogVersion: recommendation.catalogVersion,
    },
  };
}

function metadata(
  config: RecommendationLlmConfig,
  status: RecommendationNarrativeMetadata["status"],
  latencyMs: number,
  additions: Partial<RecommendationNarrativeMetadata> = {},
): RecommendationNarrativeMetadata {
  return {
    provider: "ollama",
    model: config.model,
    promptVersion: config.promptVersion,
    mode: config.mode,
    status,
    latencyMs,
    ...additions,
  };
}

export async function enrichRecommendationNarrative(
  values: EnrichRecommendationNarrativeInput,
  config: RecommendationLlmConfig,
  client: RecommendationLlmClient | null,
): Promise<RecommendationNarrativeResult> {
  const deterministic = values.recommendation.explanation;

  if (config.mode === "off") {
    return {
      explanation: deterministic,
      source: "deterministic",
      metadata: metadata(config, "disabled", 0),
    };
  }

  if (!client) {
    return {
      explanation: deterministic,
      source: "deterministic",
      metadata: metadata(config, "fallback", 0, {
        fallbackReason: "client_unavailable",
      }),
    };
  }

  const startedAt = performance.now();
  let response: RecommendationLlmClientResponse;
  try {
    response = await client.generateNarrative({
      context: buildRecommendationNarrativeContext(values),
      model: config.model,
      timeoutMs: config.timeoutMs,
      promptVersion: config.promptVersion,
    });
  } catch {
    return {
      explanation: deterministic,
      source: "deterministic",
      metadata: metadata(config, "fallback", Math.round(performance.now() - startedAt), {
        fallbackReason: "provider_error",
      }),
    };
  }

  const latencyMs = Math.round(performance.now() - startedAt);
  const parsed = recommendationNarrativeSchema.safeParse(response.output);
  if (!parsed.success) {
    return {
      explanation: deterministic,
      source: "deterministic",
      metadata: metadata(config, "fallback", latencyMs, {
        fallbackReason: "invalid_output",
        inputTokens: response.inputTokens,
        outputTokens: response.outputTokens,
      }),
    };
  }

  if (!isSafeRecommendationNarrative(parsed.data.explanation)) {
    return {
      explanation: deterministic,
      source: "deterministic",
      metadata: metadata(config, "fallback", latencyMs, {
        fallbackReason: "unsafe_output",
        inputTokens: response.inputTokens,
        outputTokens: response.outputTokens,
      }),
    };
  }

  const applyNarrative = config.mode === "assist";
  return {
    explanation: applyNarrative ? parsed.data.explanation : deterministic,
    source: applyNarrative ? "llm" : "deterministic",
    metadata: metadata(config, "success", latencyMs, {
      inputTokens: response.inputTokens,
      outputTokens: response.outputTokens,
    }),
  };
}
