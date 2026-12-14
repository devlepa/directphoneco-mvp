import assert from "node:assert/strict";
import test from "node:test";
import {
  completeResponsesSchema,
  recommendationInputSchema,
} from "@/server/pilot/schemas";
import {
  generateRecommendationRequestSchema,
  generateServerRecommendation,
  generateServerRecommendationWithLlm,
  toPersistedRecommendation,
} from "./recommendation";

const input = {
  profile: {
    sessionId: "11111111-1111-4111-8111-111111111111",
    objective: "BUY" as const,
    budgetCop: 1_500_000,
    primaryUse: "STUDY" as const,
    conditionPreference: "USED" as const,
    priority: "PRICE" as const,
    urgency: "THIS_MONTH" as const,
  },
};

const responses = {
  routeRequested: "BUY" as const,
  devicePurpose: "Estudiar, trabajar y mantener el gasto bajo control",
  budgetCop: 1_500_000,
  primaryUse: "STUDY" as const,
  priority: "PRICE" as const,
  urgency: "FLEXIBLE" as const,
  conditionPreference: "CERTIFIED_USED" as const,
  hasCurrentIphone: false,
  declaredProblems: [],
  schemaVersion: "1.0.0",
};

test("genera las cuatro rutas y un registro persistible con la misma versión", () => {
  const { recommendation, persistedRecommendation } =
    generateServerRecommendation(input);

  assert.deepEqual(
    recommendation.comparisons.map((comparison) => comparison.route),
    ["BUY_NEW", "BUY_USED", "REPAIR", "TRADE_IN"],
  );
  assert.equal(
    persistedRecommendation.catalogVersion,
    recommendation.catalogVersion,
  );
  assert.equal(persistedRecommendation.ruleVersion, recommendation.rulesVersion);
  assert.deepEqual(
    persistedRecommendation.alternativesEvaluated.map((alternative) => ({
      route: alternative.route,
      rank: alternative.priorityRank,
    })),
    recommendation.priorityOrder.map((route, index) => ({
      route,
      rank: index + 1,
    })),
  );
  assert.equal(
    persistedRecommendation.alternativesEvaluated[0]?.route,
    persistedRecommendation.primaryRoute,
  );
  assert.equal(recommendationInputSchema.safeParse(persistedRecommendation).success, true);
});

test("preserva pendientes y riesgos como restricciones auditables", () => {
  const { recommendation } = generateServerRecommendation(input);
  const persisted = toPersistedRecommendation(recommendation);
  const used = recommendation.comparisons.find(
    (comparison) => comparison.route === "BUY_USED",
  );
  const persistedUsed = persisted.alternativesEvaluated.find(
    (comparison) => comparison.route === "BUY_USED",
  );

  assert.ok(used);
  assert.ok(persistedUsed);
  for (const pending of used.pendingData) {
    assert.ok(persistedUsed.restrictions.includes(pending));
  }
});

test("rechaza una bitácora con presupuesto distinto al usado por el motor", () => {
  const result = generateRecommendationRequestSchema.safeParse({
    input,
    responses: {
      routeRequested: "BUY",
      budgetCop: 999_000,
      primaryUse: "STUDY",
      priority: "PRICE",
      urgency: "FLEXIBLE",
      conditionPreference: "CERTIFIED_USED",
      hasCurrentIphone: false,
      schemaVersion: "1.0.0",
    },
    idempotencyKey: "22222222-2222-4222-8222-222222222222",
  });

  test("acepta una bitácora que omite el equipo actual", () => {
    const result = generateRecommendationRequestSchema.safeParse({
      input,
      responses: {
        ...responses,
        hasCurrentIphone: null,
      },
      idempotencyKey: "33333333-3333-4333-8333-333333333333",
    });

    test("rechaza completar reparación o retoma sin iPhone actual", () => {
      for (const routeRequested of ["REPAIR", "TRADE_IN"] as const) {
        const result = completeResponsesSchema.safeParse({
          ...responses,
          routeRequested,
          hasCurrentIphone: false,
        });
        assert.equal(result.success, false);
      }
    });

    assert.equal(result.success, true);
  });

  assert.equal(result.success, false);
  assert.ok(
    !result.success &&
      result.error.issues.some(
        (issue) => issue.path.join(".") === "responses.budgetCop",
      ),
  );
});

test("la capa LLM solo personaliza la explicación y conserva la decisión canónica", async () => {
  const deterministic = generateServerRecommendation(input);
  const explanation =
    "Esta alternativa acompaña tu necesidad de estudio y cuida la prioridad de precio, con revisión humana antes de avanzar.";
  const enriched = await generateServerRecommendationWithLlm(
    input,
    responses,
    {
      async generateNarrative(request) {
        assert.equal(request.context.profile.budgetCop, input.profile.budgetCop);
        assert.equal("sessionId" in request.context.profile, false);
        return {
          output: { explanation },
          inputTokens: 90,
          outputTokens: 28,
        };
      },
    },
    {
      mode: "assist",
      model: "gemma3:270m",
      timeoutMs: 2_000,
      promptVersion: "directphone-recommendation-narrative-v4-local",
    },
  );

  assert.equal(enriched.recommendation.explanation, explanation);
  assert.equal(enriched.persistedRecommendation.reasons[0], explanation);
  assert.equal(enriched.persistedRecommendation.narrativeSource, "llm");
  assert.equal(enriched.persistedRecommendation.llmMetadata?.provider, "ollama");
  assert.equal(enriched.persistedRecommendation.llmMetadata?.status, "success");
  assert.equal(enriched.persistedRecommendation.llmMetadata?.inputTokens, 90);
  assert.equal(
    enriched.persistedRecommendation.primaryRoute,
    deterministic.persistedRecommendation.primaryRoute,
  );
  assert.equal(
    enriched.persistedRecommendation.recommendedProductId,
    deterministic.persistedRecommendation.recommendedProductId,
  );
  assert.equal(
    enriched.persistedRecommendation.displayedPriceCop,
    deterministic.persistedRecommendation.displayedPriceCop,
  );
  assert.deepEqual(
    enriched.persistedRecommendation.alternativesEvaluated,
    deterministic.persistedRecommendation.alternativesEvaluated,
  );
  assert.deepEqual(
    enriched.persistedRecommendation.restrictions,
    deterministic.persistedRecommendation.restrictions,
  );
});

test("un proveedor ausente conserva el resultado y registra fallback", async () => {
  const deterministic = generateServerRecommendation(input);
  const enriched = await generateServerRecommendationWithLlm(
    input,
    responses,
    null,
    {
      mode: "assist",
      model: "gemma3:270m",
      timeoutMs: 2_000,
      promptVersion: "directphone-recommendation-narrative-v4-local",
    },
  );

  assert.equal(enriched.persistedRecommendation.narrativeSource, "deterministic");
  assert.equal(enriched.persistedRecommendation.llmMetadata?.status, "fallback");
  assert.equal(
    enriched.persistedRecommendation.llmMetadata?.fallbackReason,
    "client_unavailable",
  );
  assert.equal(
    enriched.persistedRecommendation.reasons[0],
    deterministic.persistedRecommendation.reasons[0],
  );
});
