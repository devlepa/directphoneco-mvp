import assert from "node:assert/strict";
import test from "node:test";
import type { Recommendation } from "@/domain/recommendation";
import type { AdvisorInput } from "@/features/advisor/advisor.types";
import type { CompleteResponses } from "@/server/pilot/schemas";
import {
  buildRecommendationNarrativeContext,
  enrichRecommendationNarrative,
  readRecommendationLlmConfig,
  sanitizePurposeForLlm,
  type RecommendationLlmClient,
  type RecommendationLlmConfig,
} from "./recommendation-enricher";

const secretSessionId = "11111111-1111-4111-8111-111111111111";

const input: AdvisorInput = {
  profile: {
    sessionId: secretSessionId,
    objective: "BUY",
    budgetCop: 1_500_000,
    primaryUse: "STUDY",
    conditionPreference: "USED",
    priority: "PRICE",
    urgency: "THIS_MONTH",
  },
};

const responses: CompleteResponses = {
  routeRequested: "BUY",
  devicePurpose: "Estudiar y trabajar sin gastar de más",
  budgetCop: 1_500_000,
  primaryUse: "STUDY",
  priority: "PRICE",
  urgency: "FLEXIBLE",
  conditionPreference: "CERTIFIED_USED",
  hasCurrentIphone: false,
  declaredProblems: [],
  schemaVersion: "1.0.0",
};

const recommendation: Recommendation = {
  requestedRoute: "BUY_USED",
  primaryRoute: "BUY_USED",
  priorityOrder: ["BUY_USED", "BUY_NEW", "REPAIR", "TRADE_IN"],
  explanation:
    "La orientación principal es comprar un equipo usado, condicionada a revisión humana.",
  factors: ["El precio está dentro del presupuesto declarado."],
  comparisons: [
    {
      route: "BUY_NEW",
      status: "NOT_EVALUABLE",
      eligible: null,
      score: 0,
      priceCop: null,
      priceType: "PENDING",
      advantages: [],
      disadvantages: ["No hay evidencia suficiente."],
      reasons: ["No existe una oferta nueva validada."],
      restrictions: ["No se puede recomendar sin una oferta trazable."],
      risks: ["Una conclusión sería especulativa."],
      pendingData: ["Oferta aprobada"],
      requiresHumanReview: true,
    },
    {
      route: "BUY_USED",
      status: "CONDITIONAL",
      eligible: true,
      score: 80,
      productId: "DP-13-128",
      model: "iPhone 13",
      priceCop: 1_100_000,
      priceType: "CATALOG",
      advantages: ["El precio cabe en el presupuesto declarado."],
      disadvantages: ["La unidad requiere inspección."],
      reasons: ["La referencia tiene precio trazable."],
      restrictions: [],
      risks: ["El estado final puede cambiar."],
      pendingData: ["Inspección técnica individual"],
      requiresHumanReview: true,
    },
    {
      route: "REPAIR",
      status: "NOT_EVALUABLE",
      eligible: null,
      score: 0,
      priceCop: null,
      priceType: "PENDING",
      advantages: [],
      disadvantages: ["No hay equipo actual."],
      reasons: ["No se registró un equipo para diagnosticar."],
      restrictions: ["Requiere identificar un equipo."],
      risks: ["Una conclusión sería especulativa."],
      pendingData: ["Equipo actual"],
      requiresHumanReview: true,
    },
    {
      route: "TRADE_IN",
      status: "NOT_EVALUABLE",
      eligible: null,
      score: 0,
      priceCop: null,
      priceType: "PENDING",
      advantages: [],
      disadvantages: ["No hay equipo actual."],
      reasons: ["No se registró un equipo para valorar."],
      restrictions: ["Requiere identificar un equipo."],
      risks: ["Una conclusión sería especulativa."],
      pendingData: ["Modelo y capacidad"],
      requiresHumanReview: true,
    },
  ],
  rulesVersion: "rules-test-v1",
  catalogVersion: "catalog-test-v1",
};

const baseConfig: RecommendationLlmConfig = {
  mode: "assist",
  model: "gemma3:270m",
  timeoutMs: 2_000,
  promptVersion: "directphone-recommendation-narrative-v4-local",
};

function clientWith(output: unknown): RecommendationLlmClient {
  return {
    async generateNarrative() {
      return { output, inputTokens: 120, outputTokens: 30 };
    },
  };
}

test("lee una configuración segura y acota el timeout", () => {
  assert.deepEqual(readRecommendationLlmConfig({}), {
    mode: "off",
    model: "gemma3:270m",
    timeoutMs: 20_000,
    promptVersion: "directphone-recommendation-narrative-v4-local",
  });
  assert.equal(
    readRecommendationLlmConfig({ DIRECTPHONE_LLM_TIMEOUT_MS: "999999" }).timeoutMs,
    30_000,
  );
  assert.equal(
    readRecommendationLlmConfig({ DIRECTPHONE_LLM_MODE: "INVALID" }).mode,
    "off",
  );
  assert.equal(
    readRecommendationLlmConfig({ DIRECTPHONE_LLM_MODEL: "gemma4:cloud" }).model,
    "gemma3:270m",
  );
});

test("el contexto omite el identificador de sesión y conserva la necesidad", () => {
  const context = buildRecommendationNarrativeContext({
    input,
    responses,
    recommendation,
  });

  assert.equal(context.purpose, responses.devicePurpose);
  assert.doesNotMatch(JSON.stringify(context), new RegExp(secretSessionId));
  assert.equal(context.decision.primaryRoute, "BUY_USED");
  assert.deepEqual(context.decision.priorityOrder, recommendation.priorityOrder);
  assert.deepEqual(
    context.decision.comparisons.map((comparison) => comparison.route),
    recommendation.priorityOrder,
  );
});

test("redacta patrones comunes de contacto antes de enviar el propósito", () => {
  const sanitized = sanitizePurposeForLlm(
    "Estudiar; contacto persona@example.com, +57 300 123 4567 y https://example.com/perfil",
  );

  assert.equal(sanitized?.includes("persona@example.com"), false);
  assert.equal(sanitized?.includes("300 123 4567"), false);
  assert.equal(sanitized?.includes("https://example.com"), false);
  assert.match(sanitized ?? "", /omitido/u);
});

test("modo off conserva el resultado y nunca llama al proveedor", async () => {
  let calls = 0;
  const client: RecommendationLlmClient = {
    async generateNarrative() {
      calls += 1;
      return { output: { explanation: "No debe utilizarse esta explicación." } };
    },
  };

  const result = await enrichRecommendationNarrative(
    { input, responses, recommendation },
    { ...baseConfig, mode: "off" },
    client,
  );

  assert.equal(calls, 0);
  assert.equal(result.source, "deterministic");
  assert.equal(result.explanation, recommendation.explanation);
  assert.equal(result.metadata.status, "disabled");
});

test("modo assist aplica únicamente una explicación estructurada y segura", async () => {
  const explanation =
    "Esta ruta se ajusta a tu propósito de estudiar y prioriza el presupuesto, con revisión humana antes de avanzar.";
  let receivedContext = "";
  const client: RecommendationLlmClient = {
    async generateNarrative(request) {
      receivedContext = JSON.stringify(request.context);
      return { output: { explanation }, inputTokens: 120, outputTokens: 30 };
    },
  };

  const result = await enrichRecommendationNarrative(
    { input, responses, recommendation },
    baseConfig,
    client,
  );

  assert.equal(result.source, "llm");
  assert.equal(result.explanation, explanation);
  assert.equal(result.metadata.status, "success");
  assert.equal(result.metadata.provider, "ollama");
  assert.equal(result.metadata.inputTokens, 120);
  assert.doesNotMatch(receivedContext, new RegExp(secretSessionId));
  assert.equal(recommendation.explanation.includes("orientación principal"), true);
});

test("modo shadow evalúa el modelo sin modificar la explicación", async () => {
  const result = await enrichRecommendationNarrative(
    { input, responses, recommendation },
    { ...baseConfig, mode: "shadow" },
    clientWith({
      explanation:
        "La alternativa encaja con tu necesidad de estudio, pero aún requiere una revisión humana.",
    }),
  );

  assert.equal(result.source, "deterministic");
  assert.equal(result.explanation, recommendation.explanation);
  assert.equal(result.metadata.status, "success");
});

test("rechaza salidas inválidas o afirmaciones no demostradas", async () => {
  const invalid = await enrichRecommendationNarrative(
    { input, responses, recommendation },
    baseConfig,
    clientWith({ explanation: "Muy corta" }),
  );
  const numeric = await enrichRecommendationNarrative(
    { input, responses, recommendation },
    baseConfig,
    clientWith({
      explanation:
        "Esta ruta recomienda el iPhone 13 porque responde al uso declarado y al presupuesto.",
    }),
  );
  const unsupported = await enrichRecommendationNarrative(
    { input, responses, recommendation },
    baseConfig,
    clientWith({
      explanation:
        "Esta ruta responde a tu necesidad y cuenta con disponibilidad confirmada para avanzar.",
    }),
  );
  const truncated = await enrichRecommendationNarrative(
    { input, responses, recommendation },
    baseConfig,
    clientWith({
      explanation:
        "Esta ruta acompaña la necesidad declarada y conserva una revisión antes de",
    }),
  );

  assert.equal(invalid.metadata.fallbackReason, "invalid_output");
  assert.equal(numeric.metadata.fallbackReason, "unsafe_output");
  assert.equal(unsupported.metadata.fallbackReason, "unsafe_output");
  assert.equal(truncated.metadata.fallbackReason, "unsafe_output");
  assert.equal(unsupported.explanation, recommendation.explanation);
});

test("un error del proveedor activa el fallback determinista", async () => {
  const client: RecommendationLlmClient = {
    async generateNarrative() {
      throw new Error("provider unavailable");
    },
  };

  const result = await enrichRecommendationNarrative(
    { input, responses, recommendation },
    baseConfig,
    client,
  );

  assert.equal(result.source, "deterministic");
  assert.equal(result.metadata.status, "fallback");
  assert.equal(result.metadata.fallbackReason, "provider_error");
});
