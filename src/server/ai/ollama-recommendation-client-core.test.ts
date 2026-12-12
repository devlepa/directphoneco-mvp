import assert from "node:assert/strict";
import test from "node:test";
import type {
  RecommendationLlmClientRequest,
  RecommendationNarrativeContext,
} from "./recommendation-enricher";
import {
  DEFAULT_OLLAMA_URL,
  createOllamaRecommendationClientCore,
  recommendationNarrativeJsonSchema,
  resolveOllamaUrl,
} from "./ollama-recommendation-client-core";

const context = {
  purpose: "Estudiar y trabajar",
  profile: {
    objective: "BUY",
    budgetCop: 1_500_000,
    primaryUse: "STUDY",
    conditionPreference: "USED",
    priority: "PRICE",
    urgency: "THIS_MONTH",
  },
  currentDevice: null,
  decision: {
    primaryRoute: "BUY_USED",
    priorityOrder: ["BUY_USED", "BUY_NEW", "REPAIR", "TRADE_IN"],
    deterministicExplanation: "La alternativa requiere revisión humana.",
    factors: ["El precio respeta el presupuesto."],
    primary: {
      route: "BUY_USED",
      status: "CONDITIONAL",
      eligible: true,
      score: 80,
      productId: "DP-13-128",
      model: "iPhone 13",
      priceCop: 1_100_000,
      priceType: "CATALOG",
      advantages: ["Cabe en el presupuesto."],
      disadvantages: ["Requiere inspección."],
      reasons: ["Tiene precio trazable."],
      restrictions: [],
      risks: ["El estado puede cambiar."],
      pendingData: ["Inspección técnica"],
      requiresHumanReview: true,
    },
    comparisons: [
      {
        route: "BUY_NEW",
        status: "NOT_ELIGIBLE",
        productId: null,
        model: null,
        priceCop: null,
        priceType: "PENDING",
        reasons: ["La alternativa excede el límite declarado."],
        restrictions: ["El precio supera el presupuesto."],
        pendingData: [],
        requiresHumanReview: false,
      },
    ],
    rulesVersion: "rules-test-v1",
    catalogVersion: "catalog-test-v1",
  },
} satisfies RecommendationNarrativeContext;

function request(
  overrides: Partial<RecommendationLlmClientRequest> = {},
): RecommendationLlmClientRequest {
  return {
    context,
    model: "gemma3:270m",
    timeoutMs: 2_000,
    promptVersion: "directphone-recommendation-narrative-v4-local",
    ...overrides,
  };
}

function jsonResponse(payload: unknown, status = 200) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

test("acepta únicamente orígenes HTTP loopback sin credenciales ni rutas", () => {
  assert.equal(resolveOllamaUrl(), DEFAULT_OLLAMA_URL);
  assert.equal(resolveOllamaUrl("http://localhost:11434/"), "http://localhost:11434");
  assert.equal(resolveOllamaUrl("http://[::1]:11434"), "http://[::1]:11434");

  for (const value of [
    "https://localhost:11434",
    "http://ollama.example:11434",
    "http://user:secret@127.0.0.1:11434",
    "http://127.0.0.1:11434/api",
    "http://127.0.0.1:11434?remote=true",
    "not-a-url",
  ]) {
    assert.equal(resolveOllamaUrl(value), null, value);
  }
});

test("envía al chat local un esquema estricto y procesa contenido y tokens", async () => {
  let requestedUrl = "";
  let requestedInit: RequestInit | undefined;
  const fetchImplementation: typeof fetch = async (input, init) => {
    requestedUrl = String(input);
    requestedInit = init;
    return jsonResponse({
      message: {
        role: "assistant",
        content: JSON.stringify({
          explanation:
            "Esta alternativa responde al uso declarado y aún requiere revisión humana.",
        }),
      },
      done: true,
      prompt_eval_count: 321,
      eval_count: 19,
    });
  };
  const client = createOllamaRecommendationClientCore(
    DEFAULT_OLLAMA_URL,
    fetchImplementation,
  );

  const result = await client.generateNarrative(request());
  const body = JSON.parse(String(requestedInit?.body)) as {
    model: string;
    stream: boolean;
    format: unknown;
    options: Record<string, unknown>;
    messages: Array<{ role: string; content: string }>;
    keep_alive: string;
  };

  assert.equal(requestedUrl, `${DEFAULT_OLLAMA_URL}/api/chat`);
  assert.equal(requestedInit?.method, "POST");
  assert.equal(requestedInit?.redirect, "error");
  assert.equal(body.model, "gemma3:270m");
  assert.equal(body.stream, false);
  assert.deepEqual(body.format, recommendationNarrativeJsonSchema);
  assert.equal(body.options.temperature, 0);
  assert.equal(body.options.num_ctx, 4096);
  assert.equal(body.options.num_predict, 70);
  assert.equal(body.keep_alive, "2m");
  assert.match(body.messages.at(-1)?.content ?? "", /esquema JSON/u);
  assert.match(body.messages.at(-1)?.content ?? "", /textoBase/u);
  assert.match(body.messages.at(-1)?.content ?? "", /supera el presupuesto/u);
  assert.doesNotMatch(body.messages.at(-1)?.content ?? "", /DP-13-128/u);
  assert.deepEqual(result, {
    output: {
      explanation:
        "Esta alternativa responde al uso declarado y aún requiere revisión humana.",
    },
    inputTokens: 321,
    outputTokens: 19,
  });
});

test("rechaza errores HTTP, sobres inválidos y contenido que no sea JSON", async () => {
  const cases: Array<{ response: Response; pattern: RegExp }> = [
    { response: jsonResponse({ error: "unavailable" }, 503), pattern: /HTTP 503/u },
    { response: jsonResponse({ done: true }), pattern: /respuesta incompleta/u },
    {
      response: jsonResponse({ message: { content: "" } }),
      pattern: /no es JSON válido/u,
    },
    {
      response: jsonResponse({ message: { content: "texto libre" } }),
      pattern: /no es JSON válido/u,
    },
  ];

  for (const item of cases) {
    const client = createOllamaRecommendationClientCore(
      DEFAULT_OLLAMA_URL,
      (async () => item.response) as typeof fetch,
    );
    await assert.rejects(client.generateNarrative(request()), item.pattern);
  }
});

test("aborta la inferencia local al superar el timeout", async () => {
  let aborted = false;
  const fetchImplementation: typeof fetch = async (_input, init) =>
    new Promise<Response>((_resolve, reject) => {
      init?.signal?.addEventListener(
        "abort",
        () => {
          aborted = true;
          reject(new DOMException("aborted", "AbortError"));
        },
        { once: true },
      );
    });
  const client = createOllamaRecommendationClientCore(
    DEFAULT_OLLAMA_URL,
    fetchImplementation,
  );

  await assert.rejects(
    client.generateNarrative(request({ timeoutMs: 5 })),
    (error: unknown) => error instanceof DOMException && error.name === "AbortError",
  );
  assert.equal(aborted, true);
});

test("rechaza crear un cliente contra un origen remoto", () => {
  assert.throws(
    () => createOllamaRecommendationClientCore("https://ollama.example"),
    /origen HTTP local/u,
  );
});
