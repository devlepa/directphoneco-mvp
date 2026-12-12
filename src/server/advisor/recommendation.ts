import { z } from "zod";
import type {
  Recommendation,
  RecommendationPriceType,
  RecommendationStatus,
} from "@/domain/recommendation";
import { advisorCatalogs } from "@/features/advisor/advisor.catalogs";
import { advisorInputSchema } from "@/features/advisor/advisor.schema";
import { generateRecommendation } from "@/features/advisor/advisor.service";
import {
  enrichRecommendationNarrative,
  readRecommendationLlmConfig,
  type RecommendationLlmClient,
  type RecommendationLlmConfig,
  type RecommendationNarrativeMetadata,
} from "@/server/ai/recommendation-enricher";
import {
  completeResponsesSchema,
  recommendationInputSchema,
  type RecommendationInput,
} from "@/server/pilot/schemas";

const persistedStatus: Record<
  RecommendationStatus,
  RecommendationInput["alternativesEvaluated"][number]["status"]
> = {
  RECOMMENDED: "recommendable",
  CONDITIONAL: "conditioned",
  NOT_EVALUABLE: "not_evaluable",
  NOT_ELIGIBLE: "not_eligible",
};

const persistedPriceType: Record<
  RecommendationPriceType,
  RecommendationInput["priceType"]
> = {
  CATALOG: "catalog",
  ESTIMATE: "estimated",
  PENDING: "pending",
};

const persistedUrgency = {
  TODAY: "IMMEDIATE",
  THIS_WEEK: "SOON",
  THIS_MONTH: "FLEXIBLE",
  EXPLORING: "EXPLORING",
} as const;

const persistedCondition = {
  NEW: "NEW",
  USED: "CERTIFIED_USED",
  EITHER: "INDIFFERENT",
} as const;

export const generateRecommendationRequestSchema = z
  .object({
    input: advisorInputSchema,
    responses: completeResponsesSchema,
    idempotencyKey: z.uuid(),
  })
  .strict()
  .superRefine((request, context) => {
    const { profile } = request.input;
    const expected = {
      routeRequested: profile.objective,
      budgetCop: profile.budgetCop,
      primaryUse: profile.primaryUse,
      priority: profile.priority,
      urgency: persistedUrgency[profile.urgency],
      conditionPreference: persistedCondition[profile.conditionPreference],
    };

    for (const [field, value] of Object.entries(expected)) {
      if (request.responses[field as keyof typeof expected] !== value) {
        context.addIssue({
          code: "custom",
          path: ["responses", field],
          message: "El valor no coincide con las respuestas usadas por el motor.",
        });
      }
    }

    if (request.input.currentDevice) {
      const device = request.input.currentDevice;
      if (request.responses.hasCurrentIphone !== true) {
        context.addIssue({
          code: "custom",
          path: ["responses", "hasCurrentIphone"],
          message: "La respuesta debe declarar el equipo evaluado por el motor.",
        });
      }
      if (request.responses.currentModel !== device.model) {
        context.addIssue({
          code: "custom",
          path: ["responses", "currentModel"],
          message: "El modelo no coincide con el equipo evaluado por el motor.",
        });
      }
      if (request.responses.currentStorageGb !== device.storageGb) {
        context.addIssue({
          code: "custom",
          path: ["responses", "currentStorageGb"],
          message: "La capacidad no coincide con el equipo evaluado por el motor.",
        });
      }
    } else if (request.responses.hasCurrentIphone === true) {
      context.addIssue({
        code: "custom",
        path: ["responses", "hasCurrentIphone"],
        message: "El motor no recibió el equipo declarado en las respuestas.",
      });
    }
  });

export type GenerateRecommendationRequest = z.infer<
  typeof generateRecommendationRequestSchema
>;

function unique(values: string[]) {
  return [...new Set(values)];
}

function persistenceRestrictions(
  restrictions: string[],
  risks: string[],
  pendingData: string[],
) {
  return unique([...restrictions, ...risks, ...pendingData]).slice(0, 12);
}

function persistedLlmMetadata(
  metadata: RecommendationNarrativeMetadata,
): RecommendationInput["llmMetadata"] {
  if (metadata.mode === "off" || metadata.status === "disabled") return null;

  return {
    provider: metadata.provider,
    model: metadata.model,
    promptVersion: metadata.promptVersion,
    mode: metadata.mode,
    status: metadata.status,
    latencyMs: metadata.latencyMs,
    ...(metadata.inputTokens === undefined
      ? {}
      : { inputTokens: metadata.inputTokens }),
    ...(metadata.outputTokens === undefined
      ? {}
      : { outputTokens: metadata.outputTokens }),
    ...(metadata.fallbackReason === undefined
      ? {}
      : { fallbackReason: metadata.fallbackReason }),
  };
}

type PersistedNarrative = {
  explanation: string;
  source: RecommendationInput["narrativeSource"];
  metadata: RecommendationInput["llmMetadata"];
};

/**
 * Converts the richer advisory result to the deliberately smaller pilot audit
 * record. Parsing the result keeps the engine and database contracts aligned.
 */
export function toPersistedRecommendation(
  recommendation: Recommendation,
  narrative?: PersistedNarrative,
): RecommendationInput {
  const primary = recommendation.comparisons.find(
    (comparison) => comparison.route === recommendation.primaryRoute,
  );

  if (!primary) {
    throw new Error("La recomendación no contiene su ruta principal.");
  }

  const primaryReasons =
    narrative?.source === "llm"
      ? unique([narrative.explanation, ...primary.reasons]).slice(0, 12)
      : primary.reasons.length > 0
        ? primary.reasons
        : [recommendation.explanation];
  const comparisonsByRoute = new Map(
    recommendation.comparisons.map((comparison) => [comparison.route, comparison]),
  );
  const rankedComparisons = recommendation.priorityOrder.map((route) => {
    const comparison = comparisonsByRoute.get(route);
    if (!comparison) {
      throw new Error(`La prioridad incluye una ruta no evaluada: ${route}.`);
    }
    return comparison;
  });

  return recommendationInputSchema.parse({
    primaryRoute: recommendation.primaryRoute,
    recommendedProductId: primary.productId ?? null,
    alternativesEvaluated: rankedComparisons.map((comparison, index) => ({
      route: comparison.route,
      priorityRank: index + 1,
      status: persistedStatus[comparison.status],
      productId: comparison.productId ?? null,
      priceCop: comparison.priceCop,
      priceType: persistedPriceType[comparison.priceType],
      reasons:
        comparison.reasons.length > 0
          ? comparison.reasons
          : [recommendation.explanation],
      restrictions: persistenceRestrictions(
        comparison.restrictions,
        comparison.risks,
        comparison.pendingData,
      ),
      requiresHumanReview: comparison.requiresHumanReview,
    })),
    reasons: primaryReasons,
    restrictions: persistenceRestrictions(
      primary.restrictions,
      primary.risks,
      primary.pendingData,
    ),
    displayedPriceCop: primary.priceCop,
    priceType: persistedPriceType[primary.priceType],
    requiresHumanReview: primary.requiresHumanReview,
    ruleVersion: recommendation.rulesVersion,
    catalogVersion: recommendation.catalogVersion,
    narrativeSource: narrative?.source ?? "deterministic",
    llmMetadata: narrative?.metadata ?? null,
  });
}

export function generateServerRecommendation(
  input: GenerateRecommendationRequest["input"],
) {
  const validatedInput = advisorInputSchema.parse(input);
  const recommendation = generateRecommendation(validatedInput, advisorCatalogs);

  return {
    recommendation,
    persistedRecommendation: toPersistedRecommendation(recommendation),
  };
}

export async function generateServerRecommendationWithLlm(
  input: GenerateRecommendationRequest["input"],
  responses: GenerateRecommendationRequest["responses"],
  client: RecommendationLlmClient | null,
  config: RecommendationLlmConfig = readRecommendationLlmConfig(),
) {
  const validatedInput = advisorInputSchema.parse(input);
  const recommendation = generateRecommendation(validatedInput, advisorCatalogs);
  const narrative = await enrichRecommendationNarrative(
    { input: validatedInput, responses, recommendation },
    config,
    client,
  );
  const enrichedRecommendation =
    narrative.source === "llm"
      ? { ...recommendation, explanation: narrative.explanation }
      : recommendation;
  const persistedNarrative: PersistedNarrative = {
    explanation: narrative.explanation,
    source: narrative.source,
    metadata: persistedLlmMetadata(narrative.metadata),
  };

  return {
    recommendation: enrichedRecommendation,
    persistedRecommendation: toPersistedRecommendation(
      enrichedRecommendation,
      persistedNarrative,
    ),
  };
}
