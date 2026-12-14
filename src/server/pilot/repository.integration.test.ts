import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { afterEach, describe, it } from "node:test";
import { strFromU8, unzipSync } from "fflate";
import { PILOT_NOTICE_VERSION } from "@/config/pilot-notice";
import { catalogMetadata, catalogOffers } from "@/data/catalog";
import { PilotDomainError } from "./errors";
import { PilotRepository } from "./repository";
import {
  createSimulatedPurchaseRequestSchema,
  participantCodeSchema,
  progressResponsesSchema,
  recommendationInputSchema,
  saveResponsesRequestSchema,
  type ParticipantCode,
  type ProgressResponses,
  type RecommendationInput,
} from "./schemas";

const temporaryDirectories: string[] = [];
const pilotNotice = {
  noticeAcknowledged: true as const,
  noticeVersion: PILOT_NOTICE_VERSION,
} as const;

function createTestRepository(options: {
  now?: () => Date;
  createId?: () => string;
} = {}): { repository: PilotRepository; path: string } {
  const directory = mkdtempSync(join(tmpdir(), "directphone-pilot-"));
  temporaryDirectories.push(directory);
  const path = join(directory, "pilot-test.sqlite3");
  return {
    repository: new PilotRepository(path, options.now, options.createId),
    path,
  };
}

function completeResponses() {
  return {
    routeRequested: "BUY" as const,
    devicePurpose: "Estudio y productividad",
    budgetCop: 2_500_000,
    primaryUse: "STUDY" as const,
    priority: "PRICE" as const,
    urgency: "FLEXIBLE" as const,
    conditionPreference: "INDIFFERENT" as const,
    hasCurrentIphone: false,
    declaredProblems: [],
    schemaVersion: "1.0.0",
  };
}

function recommendation(): RecommendationInput {
  const alternatives: RecommendationInput["alternativesEvaluated"] = [
    {
      route: "BUY_NEW",
      status: "conditioned",
      priceCop: null,
      priceType: "pending",
      reasons: ["Requiere confirmar una oferta válida."],
      restrictions: ["Precio y disponibilidad pendientes."],
      requiresHumanReview: true,
    },
    {
      route: "BUY_USED",
      status: "recommendable",
      productId: "USED-001",
      priceCop: 2_300_000,
      priceType: "catalog",
      reasons: ["Es compatible con el presupuesto declarado."],
      restrictions: ["Sujeto a inspección técnica."],
      requiresHumanReview: true,
    },
    {
      route: "REPAIR",
      status: "not_evaluable",
      priceCop: null,
      priceType: "pending",
      reasons: ["No se declaró un equipo para diagnosticar."],
      restrictions: ["Requiere diagnóstico presencial."],
      requiresHumanReview: true,
    },
    {
      route: "TRADE_IN",
      status: "not_eligible",
      priceCop: null,
      priceType: "pending",
      reasons: ["No se declaró un equipo para retoma."],
      restrictions: ["Requiere equipo y validación de propiedad."],
      requiresHumanReview: true,
    },
  ];

  return {
    primaryRoute: "BUY_USED",
    recommendedProductId: "USED-001",
    alternativesEvaluated: alternatives,
    reasons: ["La referencia usada cabe en el presupuesto."],
    restrictions: ["Disponibilidad ilustrativa y revisión humana obligatoria."],
    displayedPriceCop: 2_300_000,
    priceType: "catalog",
    requiresHumanReview: true,
    ruleVersion: "rules-test-1",
    catalogVersion: "catalog-test-1",
    narrativeSource: "llm",
    llmMetadata: {
      provider: "ollama",
      model: "gemma3:270m",
      promptVersion: "directphone-recommendation-narrative-v2-local",
      mode: "assist",
      status: "success",
      latencyMs: 321,
      inputTokens: 180,
      outputTokens: 42,
    },
  };
}

function catalogRecommendation(): RecommendationInput {
  const newProduct = catalogOffers.find((product) => product.condition === "NEW");
  const usedProduct = catalogOffers.find((product) => product.condition === "USED");
  assert.ok(newProduct);
  assert.ok(usedProduct);

  return {
    primaryRoute: "BUY_NEW",
    recommendedProductId: newProduct.id,
    alternativesEvaluated: [
      {
        route: "BUY_NEW",
        priorityRank: 1,
        status: "conditioned",
        productId: newProduct.id,
        priceCop: newProduct.priceCop,
        priceType: "catalog",
        reasons: ["La referencia cabe en el presupuesto declarado."],
        restrictions: ["Disponibilidad comercial por confirmar."],
        requiresHumanReview: true,
      },
      {
        route: "BUY_USED",
        priorityRank: 2,
        status: "conditioned",
        productId: usedProduct.id,
        priceCop: usedProduct.priceCop,
        priceType: "catalog",
        reasons: ["La referencia usada es una alternativa disponible."],
        restrictions: ["Requiere inspección técnica."],
        requiresHumanReview: true,
      },
      {
        route: "REPAIR",
        priorityRank: 3,
        status: "not_evaluable",
        priceCop: null,
        priceType: "pending",
        reasons: ["No se declaró un equipo para diagnosticar."],
        restrictions: ["Requiere diagnóstico presencial."],
        requiresHumanReview: true,
      },
      {
        route: "TRADE_IN",
        priorityRank: 4,
        status: "not_evaluable",
        priceCop: null,
        priceType: "pending",
        reasons: ["No se declaró un equipo para retoma."],
        restrictions: ["Requiere revisión humana."],
        requiresHumanReview: true,
      },
    ],
    reasons: ["La referencia nueva coincide con la preferencia declarada."],
    restrictions: ["La disponibilidad debe confirmarse."],
    displayedPriceCop: newProduct.priceCop,
    priceType: "catalog",
    requiresHumanReview: true,
    ruleVersion: "rules-purchase-test-1",
    catalogVersion: catalogMetadata.version,
    narrativeSource: "deterministic",
    llmMetadata: null,
  };
}

function catalogRecommendationForCondition(
  condition: "NEW" | "USED",
): RecommendationInput {
  const base = catalogRecommendation();
  if (condition === "NEW") return base;

  const usedProduct = catalogOffers.find((product) => product.condition === "USED");
  assert.ok(usedProduct);
  const usedAlternative = base.alternativesEvaluated.find(
    (alternative) => alternative.route === "BUY_USED",
  );
  const newAlternative = base.alternativesEvaluated.find(
    (alternative) => alternative.route === "BUY_NEW",
  );
  const repairAlternative = base.alternativesEvaluated.find(
    (alternative) => alternative.route === "REPAIR",
  );
  const tradeInAlternative = base.alternativesEvaluated.find(
    (alternative) => alternative.route === "TRADE_IN",
  );
  assert.ok(usedAlternative);
  assert.ok(newAlternative);
  assert.ok(repairAlternative);
  assert.ok(tradeInAlternative);
  return {
    ...base,
    primaryRoute: "BUY_USED",
    recommendedProductId: usedProduct.id,
    displayedPriceCop: usedProduct.priceCop,
    alternativesEvaluated: [
      { ...usedAlternative, priorityRank: 1 },
      { ...newAlternative, priorityRank: 2 },
      { ...repairAlternative, priorityRank: 3 },
      { ...tradeInAlternative, priorityRank: 4 },
    ],
  };
}

function recordPilotInputEvents(
  repository: PilotRepository,
  sessionId: string,
  requestedRoute: NonNullable<ProgressResponses["routeRequested"]> = "BUY",
) {
  repository.recordEvent(sessionId, {
    type: "ROUTE_SELECTED",
    stage: "NEEDS",
    data: { requestedRoute },
    idempotencyKey: randomUUID(),
  });
  repository.recordEvent(sessionId, {
    type: "INFORMATION_CONFIRMED",
    stage: "CONFIRMATION",
    data: {},
    idempotencyKey: randomUUID(),
  });
}

function recordPilotResultEvent(
  repository: PilotRepository,
  sessionId: string,
  primaryRoute: RecommendationInput["primaryRoute"] = "BUY_USED",
) {
  repository.recordEvent(sessionId, {
    type: "RESULT_VIEWED",
    stage: "RESULT",
    data: { primaryRoute },
    idempotencyKey: randomUUID(),
  });
}

afterEach(() => {
  for (const directory of temporaryDirectories.splice(0)) {
    rmSync(directory, { recursive: true, force: true });
  }
});

describe("PilotRepository integration", () => {
  it("aplica procedencia determinista a recomendaciones anteriores al LLM", () => {
    const legacy = { ...recommendation() } as Record<string, unknown>;
    delete legacy.narrativeSource;
    delete legacy.llmMetadata;

    const parsed = recommendationInputSchema.parse(legacy);
    assert.equal(parsed.narrativeSource, "deterministic");
    assert.equal(parsed.llmMetadata, null);
  });

  it("conserva metadata histórica de OpenAI aunque las ejecuciones nuevas usen Ollama", () => {
    const historical = recommendationInputSchema.parse({
      ...recommendation(),
      llmMetadata: {
        provider: "openai",
        model: "gpt-6-luna",
        promptVersion: "directphone-recommendation-narrative-v1",
        mode: "assist",
        status: "success",
        latencyMs: 321,
      },
    });

    assert.equal(historical.llmMetadata?.provider, "openai");
  });

  it("aplica migraciones idempotentes, activa FK/WAL y crea solo los nueve códigos", () => {
    const { repository, path } = createTestRepository();
    assert.equal(repository.schemaVersion, 7);
    assert.equal(repository.getJournalMode(), "wal");
    assert.equal(repository.listParticipants().length, 9);
    repository.close();

    const reopened = new PilotRepository(path);
    assert.equal(reopened.schemaVersion, 7);
    assert.equal(reopened.listParticipants().length, 9);
    reopened.close();
  });

  it("reanuda un intento activo y reinicia un incompleto de forma trazable", () => {
    const { repository } = createTestRepository();
    const first = repository.createOrResumeSession({
      modality: "pilot",
      ...pilotNotice,
      participantCode: "SA-01",
      clientRequestId: randomUUID(),
      appVersion: "test",
      restartIncomplete: false,
    });

    const resumeRequestId = randomUUID();
    const resumed = repository.createOrResumeSession({
      modality: "pilot",
      ...pilotNotice,
      participantCode: "SA-01",
      clientRequestId: resumeRequestId,
      appVersion: "test",
      restartIncomplete: false,
    });
    assert.equal(resumed.resumed, true);
    assert.equal(resumed.session.id, first.session.id);

    const restarted = repository.createOrResumeSession({
      modality: "pilot",
      ...pilotNotice,
      participantCode: "SA-01",
      clientRequestId: randomUUID(),
      appVersion: "test",
      restartIncomplete: true,
    });
    assert.equal(restarted.resumed, false);
    assert.notEqual(restarted.session.id, first.session.id);
    assert.equal(repository.getPilotReport().controlledRestarts, 1);

    assert.throws(
      () =>
        repository.createOrResumeSession({
          modality: "pilot",
          ...pilotNotice,
          participantCode: "SA-01",
          clientRequestId: resumeRequestId,
          appVersion: "test",
          restartIncomplete: true,
        }),
      (error: unknown) =>
        error instanceof PilotDomainError &&
        error.code === "SESSION_REQUEST_CONFLICT",
    );

    const replayedResume = repository.createOrResumeSession({
      modality: "pilot",
      ...pilotNotice,
      participantCode: "SA-01",
      clientRequestId: resumeRequestId,
      appVersion: "test",
      restartIncomplete: false,
    });
    assert.equal(replayedResume.session.id, first.session.id);
    repository.close();
  });

  it("guarda y finaliza atómicamente, conserva datos y evita eventos duplicados", () => {
    const { repository, path } = createTestRepository();
    const session = repository.createOrResumeSession({
      modality: "pilot",
      ...pilotNotice,
      participantCode: "EAN-01",
      clientRequestId: randomUUID(),
      appVersion: "test",
      restartIncomplete: false,
    });
    const progressKey = randomUUID();
    recordPilotInputEvents(repository, session.session.id);
    repository.saveProgress(session.session.id, {
      idempotencyKey: progressKey,
      responses: completeResponses(),
      recommendation: recommendation(),
    });
    recordPilotResultEvent(repository, session.session.id);
    repository.saveProgress(session.session.id, {
      idempotencyKey: progressKey,
      responses: completeResponses(),
      recommendation: recommendation(),
    });
    assert.equal(
      repository
        .getSessionEvents(session.session.id)
        .filter((event) => event.type === "RECOMMENDATION_GENERATED").length,
      1,
    );

    const finalizeKey = randomUUID();
    const completed = repository.finalizeSession(session.session.id, {
      resultViewed: true,
      idempotencyKey: finalizeKey,
    });
    const repeated = repository.finalizeSession(session.session.id, {
      resultViewed: true,
      idempotencyKey: finalizeKey,
    });
    assert.equal(completed.session.state, "completed");
    assert.equal(repeated.session.state, "completed");
    assert.equal(repository.getSessionEvents(session.session.id).length, 6);
    assert.equal(repository.getPilotReport().integral, 1);
    repository.close();

    const reopened = new PilotRepository(path);
    const persisted = reopened.requireSessionProgress(session.session.id);
    assert.equal(persisted.session.state, "completed");
    assert.equal(persisted.session.noticeAcknowledged, true);
    assert.equal(persisted.session.noticeVersion, PILOT_NOTICE_VERSION);
    assert.match(persisted.session.noticeContentHash ?? "", /^[0-9a-f]{64}$/u);
    assert.equal(persisted.responses?.budgetCop, 2_500_000);
    assert.equal(persisted.recommendation?.catalogVersion, "catalog-test-1");
    assert.equal(persisted.recommendation?.narrativeSource, "llm");
    assert.deepEqual(persisted.recommendation?.llmMetadata, {
      provider: "ollama",
      model: "gemma3:270m",
      promptVersion: "directphone-recommendation-narrative-v2-local",
      mode: "assist",
      status: "success",
      latencyMs: 321,
      inputTokens: 180,
      outputTokens: 42,
    });
    assert.throws(
      () =>
        reopened.createOrResumeSession({
          modality: "pilot",
          ...pilotNotice,
          participantCode: "EAN-01",
          clientRequestId: randomUUID(),
          appVersion: "test",
          restartIncomplete: false,
        }),
      (error: unknown) =>
        error instanceof PilotDomainError &&
        error.code === "PARTICIPANT_ALREADY_COMPLETED",
    );
    reopened.close();
  });

  it("rechaza finalizar respuestas incompletas sin dejar una finalización parcial", () => {
    const { repository } = createTestRepository();
    const session = repository.createOrResumeSession({
      modality: "pilot",
      ...pilotNotice,
      participantCode: "USTA-01",
      clientRequestId: randomUUID(),
      appVersion: "test",
      restartIncomplete: false,
    });
    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: { budgetCop: 1_000_000, schemaVersion: "1.0.0" },
    });

    assert.throws(
      () =>
        repository.finalizeSession(session.session.id, {
          resultViewed: true,
          idempotencyKey: randomUUID(),
        }),
      (error: unknown) =>
        error instanceof PilotDomainError && error.code === "INCOMPLETE_RESPONSES",
    );
    assert.equal(repository.requireSessionProgress(session.session.id).session.state, "in_progress");
    assert.equal(
      repository
        .getSessionEvents(session.session.id)
        .some((event) => event.type === "SESSION_COMPLETED"),
      false,
    );
    repository.close();
  });

  it("invalida la recomendación cuando cambian las respuestas", () => {
    const { repository } = createTestRepository();
    const session = repository.createOrResumeSession({
      modality: "demo",
      clientRequestId: randomUUID(),
      appVersion: "test",
      restartIncomplete: false,
    });
    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: completeResponses(),
      recommendation: recommendation(),
    });
    assert.ok(repository.requireSessionProgress(session.session.id).recommendation);

    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: completeResponses(),
    });
    assert.ok(repository.requireSessionProgress(session.session.id).recommendation);

    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: { budgetCop: 1_500_000, schemaVersion: "1.0.0" },
    });
    const edited = repository.requireSessionProgress(session.session.id);
    assert.equal(edited.responses?.budgetCop, 1_500_000);
    assert.equal(edited.recommendation, null);
    assert.throws(
      () =>
        repository.finalizeSession(session.session.id, {
          resultViewed: true,
          idempotencyKey: randomUUID(),
        }),
      (error: unknown) =>
        error instanceof PilotDomainError && error.code === "MISSING_RECOMMENDATION",
    );
    repository.close();
  });

  it("invalida la recomendación al cambiar el objetivo del cuestionario", () => {
    const { repository } = createTestRepository();
    const session = repository.createOrResumeSession({
      modality: "demo",
      clientRequestId: randomUUID(),
      appVersion: "test",
      restartIncomplete: false,
    });
    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: completeResponses(),
      recommendation: recommendation(),
    });

    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: {
        routeRequested: "REPAIR",
        hasCurrentIphone: true,
        currentModel: "iPhone 13",
        currentStorageGb: 128,
        physicalCondition: "GOOD",
        batteryDeclared: 82,
        declaredProblems: ["BATTERY"],
        deviceOperation: "WORKING",
        generalCondition: "GOOD",
        schemaVersion: "1.0.0",
      },
    });

    const edited = repository.requireSessionProgress(session.session.id);
    assert.equal(edited.responses?.routeRequested, "REPAIR");
    assert.equal(edited.responses?.hasCurrentIphone, true);
    assert.equal(edited.recommendation, null);
    repository.close();
  });

  it("protege cada guardado con idempotencia y rechaza reutilizar la clave", () => {
    const { repository } = createTestRepository();
    const session = repository.createOrResumeSession({
      modality: "demo",
      clientRequestId: randomUUID(),
      appVersion: "test",
      restartIncomplete: false,
    });
    const idempotencyKey = randomUUID();
    const first = {
      idempotencyKey,
      responses: { budgetCop: 1_000_000, schemaVersion: "1.0.0" },
    };

    repository.saveProgress(session.session.id, first);
    repository.saveProgress(session.session.id, first);
    assert.throws(
      () =>
        repository.saveProgress(session.session.id, {
          idempotencyKey,
          responses: { budgetCop: 2_000_000, schemaVersion: "1.0.0" },
        }),
      (error: unknown) =>
        error instanceof PilotDomainError &&
        error.code === "PROGRESS_REQUEST_CONFLICT",
    );
    assert.equal(
      repository.requireSessionProgress(session.session.id).responses?.budgetCop,
      1_000_000,
    );
    repository.close();
  });

  it("limpia los datos del equipo cuando la persona declara que ya no tiene iPhone", () => {
    const { repository } = createTestRepository();
    const session = repository.createOrResumeSession({
      modality: "demo",
      clientRequestId: randomUUID(),
      appVersion: "test",
      restartIncomplete: false,
    });
    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: {
        hasCurrentIphone: true,
        currentModel: "iPhone 13",
        currentStorageGb: 128,
        physicalCondition: "WORN",
        batteryDeclared: 78,
        declaredProblems: ["BATTERY"],
        deviceOperation: "WORKING",
        generalCondition: "WORN",
        schemaVersion: "1.0.0",
      },
    });
    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: { hasCurrentIphone: false, schemaVersion: "1.0.0" },
    });

    const responses = repository.requireSessionProgress(session.session.id).responses;
    assert.equal(responses?.hasCurrentIphone, false);
    assert.equal(responses?.currentModel, undefined);
    assert.equal(responses?.currentStorageGb, undefined);
    assert.equal(responses?.batteryDeclared, undefined);
    assert.deepEqual(responses?.declaredProblems, []);
    repository.close();
  });

  it("el endpoint público de avance no admite recomendaciones del navegador", () => {
    assert.equal(
      saveResponsesRequestSchema.safeParse({
        idempotencyKey: randomUUID(),
        recommendation: recommendation(),
      }).success,
      false,
    );
  });

  it("rechaza patrones comunes de contacto o identificación en el texto libre", () => {
    for (const devicePurpose of [
      "Escríbeme a persona@ejemplo.com",
      "Mi teléfono es 300 123 4567",
      "Revisa https://ejemplo.com/perfil",
    ]) {
      assert.equal(
        progressResponsesSchema.safeParse({
          devicePurpose,
          schemaVersion: "1.0.0",
        }).success,
        false,
      );
    }
  });

  it("no finaliza un piloto sin evidencia previa de que el resultado fue visto", () => {
    const { repository } = createTestRepository();
    const session = repository.createOrResumeSession({
      modality: "pilot",
      ...pilotNotice,
      participantCode: "SA-02",
      clientRequestId: randomUUID(),
      appVersion: "test",
      restartIncomplete: false,
    });
    recordPilotInputEvents(repository, session.session.id);
    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: completeResponses(),
      recommendation: recommendation(),
    });

    assert.throws(
      () =>
        repository.finalizeSession(session.session.id, {
          resultViewed: true,
          idempotencyKey: randomUUID(),
        }),
      (error: unknown) =>
        error instanceof PilotDomainError &&
        error.code === "MISSING_REQUIRED_EVENT",
    );
    assert.equal(
      repository.requireSessionProgress(session.session.id).session.state,
      "in_progress",
    );
    repository.close();
  });

  it("registra una compra simulada de catálogo con snapshots e idempotencia", () => {
    const { repository, path } = createTestRepository();
    const product = catalogOffers[0];
    const otherProduct = catalogOffers[1];
    assert.ok(product);
    assert.ok(otherProduct);
    const request = {
      productId: product.id,
      source: "PRODUCT_DETAIL" as const,
      idempotencyKey: randomUUID(),
    };

    const first = repository.createSimulatedPurchase(request);
    assert.equal(first.created, true);
    assert.equal(first.purchase.productId, product.id);
    assert.equal(first.purchase.productName, product.model);
    assert.equal(first.purchase.storageGb, product.storageGb);
    assert.equal(first.purchase.condition, product.condition);
    assert.equal(first.purchase.priceCop, product.priceCop);
    assert.equal(first.purchase.catalogVersion, catalogMetadata.version);
    assert.equal(first.purchase.sessionId, null);
    assert.equal(first.purchase.status, "confirmed");

    const replayed = repository.createSimulatedPurchase(request);
    assert.equal(replayed.created, false);
    assert.equal(replayed.purchase.id, first.purchase.id);
    assert.throws(
      () =>
        repository.createSimulatedPurchase({
          ...request,
          productId: otherProduct.id,
        }),
      (error: unknown) =>
        error instanceof PilotDomainError &&
        error.code === "PURCHASE_REQUEST_CONFLICT",
    );
    repository.close();

    const reopened = new PilotRepository(path);
    const persisted = reopened.createSimulatedPurchase(request);
    assert.equal(persisted.created, false);
    assert.deepEqual(persisted.purchase, first.purchase);
    reopened.close();
  });

  it("mide visitantes, aperturas y conversiones sin duplicar reintentos", () => {
    const { repository } = createTestRepository();
    const empty = repository.getCommerceAnalyticsReport();
    assert.equal(empty.firstSeenAt, null);
    assert.equal(empty.uniqueVisitors, 0);
    assert.equal(empty.conversionRate, 0);
    assert.equal(empty.intentToConfirmationRate, 0);

    const visitorOne = randomUUID();
    const visitorTwo = randomUUID();
    const visitOne = randomUUID();
    const visitTwo = randomUUID();
    const pageViewKey = randomUUID();
    const firstPageView = {
      visitorId: visitorOne,
      visitId: visitOne,
      type: "PAGE_VIEW" as const,
      path: "/",
      idempotencyKey: pageViewKey,
    };

    assert.deepEqual(repository.recordCommerceEvent(firstPageView), {
      created: true,
    });
    assert.deepEqual(repository.recordCommerceEvent(firstPageView), {
      created: false,
    });
    assert.throws(
      () =>
        repository.recordCommerceEvent({
          ...firstPageView,
          path: "/catalogo",
        }),
      (error: unknown) =>
        error instanceof PilotDomainError &&
        error.code === "ANALYTICS_EVENT_CONFLICT",
    );

    repository.recordCommerceEvent({
      visitorId: visitorOne,
      visitId: visitOne,
      type: "PAGE_VIEW",
      path: "/catalogo",
      idempotencyKey: randomUUID(),
    });
    repository.recordCommerceEvent({
      visitorId: visitorTwo,
      visitId: visitTwo,
      type: "PAGE_VIEW",
      path: "/guia",
      idempotencyKey: randomUUID(),
    });

    const productOne = catalogOffers[0];
    const productTwo = catalogOffers[1];
    assert.ok(productOne);
    assert.ok(productTwo);
    repository.recordCommerceEvent({
      visitorId: visitorOne,
      visitId: visitOne,
      type: "PURCHASE_CTA_OPENED",
      path: `/equipo/${productOne.id}`,
      productId: productOne.id,
      source: "PRODUCT_DETAIL",
      idempotencyKey: randomUUID(),
    });

    repository.createSimulatedPurchase({
      visitorId: visitorOne,
      productId: productOne.id,
      source: "PRODUCT_DETAIL",
      idempotencyKey: randomUUID(),
    });
    repository.createSimulatedPurchase({
      visitorId: visitorOne,
      productId: productTwo.id,
      source: "PRODUCT_DETAIL",
      idempotencyKey: randomUUID(),
    });
    repository.createSimulatedPurchase({
      visitorId: visitorTwo,
      productId: productOne.id,
      source: "PRODUCT_DETAIL",
      idempotencyKey: randomUUID(),
    });
    repository.createSimulatedPurchase({
      productId: productOne.id,
      source: "PRODUCT_DETAIL",
      idempotencyKey: randomUUID(),
    });

    const report = repository.getCommerceAnalyticsReport();
    assert.notEqual(report.firstSeenAt, null);
    assert.equal(report.uniqueVisitors, 2);
    assert.equal(report.visits, 2);
    assert.equal(report.pageViews, 3);
    assert.equal(report.purchaseIntentVisitors, 1);
    assert.equal(report.purchaseIntentEvents, 1);
    assert.equal(report.confirmedPurchaseVisitors, 2);
    assert.equal(report.confirmedPurchases, 4);
    assert.equal(report.attributedConfirmedPurchases, 3);
    assert.equal(report.unattributedConfirmedPurchases, 1);
    assert.equal(report.intentRate, 50);
    assert.equal(report.conversionRate, 50);
    assert.equal(report.intentToConfirmationRate, 100);
    assert.deepEqual(report.marketingFunnel, {
      tofuVisitors: 2,
      mofuVisitors: 1,
      bofuVisitors: 1,
      tofuToMofuRate: 50,
      mofuToBofuRate: 100,
      tofuToBofuRate: 50,
    });
    repository.close();
  });

  it("cuenta TOFU solo con visitas de página y conserva compras sin intención", () => {
    const { repository } = createTestRepository();
    const pageVisitor = randomUUID();
    const purchaseOnlyVisitor = randomUUID();
    const product = catalogOffers[0];
    assert.ok(product);

    repository.recordCommerceEvent({
      visitorId: pageVisitor,
      visitId: randomUUID(),
      type: "PAGE_VIEW",
      path: "/",
      idempotencyKey: randomUUID(),
    });
    repository.createSimulatedPurchase({
      visitorId: purchaseOnlyVisitor,
      productId: product.id,
      source: "PRODUCT_DETAIL",
      idempotencyKey: randomUUID(),
    });

    const report = repository.getCommerceAnalyticsReport();
    assert.equal(report.uniqueVisitors, 1);
    assert.equal(report.confirmedPurchaseVisitors, 1);
    assert.equal(report.marketingFunnel.tofuVisitors, 1);
    assert.equal(report.marketingFunnel.mofuVisitors, 0);
    assert.equal(report.marketingFunnel.bofuVisitors, 0);
    assert.equal(report.conversionRate, 0);
    repository.close();
  });

  it("resume las simulaciones por condición y origen y lista solo las últimas cien", () => {
    let clockTick = 0;
    let idTick = 0;
    const { repository } = createTestRepository({
      now: () => new Date(Date.UTC(2026, 0, 1, 0, 0, clockTick++)),
      createId: () => `simulated-purchase-${++idTick}`,
    });
    const newProduct = catalogOffers.find((product) => product.condition === "NEW");
    const usedProduct = catalogOffers.find((product) => product.condition === "USED");
    assert.ok(newProduct);
    assert.ok(usedProduct);
    const createdIds: string[] = [];

    for (let index = 0; index < 101; index += 1) {
      const product = index % 2 === 0 ? newProduct : usedProduct;
      const result = repository.createSimulatedPurchase({
        productId: product.id,
        source: "PRODUCT_DETAIL",
        idempotencyKey: randomUUID(),
      });
      createdIds.push(result.purchase.id);
    }

    const report = repository.getSimulatedPurchaseReport();
    assert.equal(report.total, 101);
    assert.deepEqual(report.byCondition, { NEW: 51, USED: 50 });
    assert.deepEqual(report.bySource, {
      PRODUCT_DETAIL: 101,
      RECOMMENDATION_PRIMARY: 0,
      RECOMMENDATION_ALTERNATIVE: 0,
    });
    assert.equal(report.purchases.length, 100);
    assert.equal(report.purchases[0]?.id, createdIds.at(-1));
    assert.equal(report.purchases.at(-1)?.id, createdIds[1]);
    repository.close();
  });

  it("rechaza productos inexistentes y recomendaciones sin sesión", () => {
    const { repository } = createTestRepository();
    assert.throws(
      () =>
        repository.createSimulatedPurchase({
          productId: "NO-EXISTE",
          source: "PRODUCT_DETAIL",
          idempotencyKey: randomUUID(),
        }),
      (error: unknown) =>
        error instanceof PilotDomainError && error.code === "PRODUCT_NOT_FOUND",
    );

    const newProduct = catalogOffers.find((product) => product.condition === "NEW");
    assert.ok(newProduct);
    assert.throws(() =>
      repository.createSimulatedPurchase({
        productId: newProduct.id,
        source: "PRODUCT_DETAIL",
        sessionId: randomUUID(),
        idempotencyKey: randomUUID(),
      }),
    );
    assert.throws(() =>
      repository.createSimulatedPurchase({
        productId: newProduct.id,
        source: "RECOMMENDATION_PRIMARY",
        idempotencyKey: randomUUID(),
      }),
    );
    repository.close();
  });

  it("permite simular compras principal y alternativa incluso tras finalizar", () => {
    const { repository } = createTestRepository();
    const recommendationInput = catalogRecommendation();
    const newProduct = catalogOffers.find((product) => product.condition === "NEW");
    const usedProduct = catalogOffers.find((product) => product.condition === "USED");
    assert.ok(newProduct);
    assert.ok(usedProduct);
    const session = repository.createOrResumeSession({
      modality: "demo",
      clientRequestId: randomUUID(),
      appVersion: "test",
      restartIncomplete: false,
    });

    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: completeResponses(),
      recommendation: recommendationInput,
    });
    repository.finalizeSession(session.session.id, {
      resultViewed: true,
      idempotencyKey: randomUUID(),
    });

    const primary = repository.createSimulatedPurchase({
      productId: newProduct.id,
      source: "RECOMMENDATION_PRIMARY",
      sessionId: session.session.id,
      budgetConfirmed: true,
      idempotencyKey: randomUUID(),
    });
    assert.equal(primary.created, true);
    assert.equal(primary.purchase.sessionId, session.session.id);

    const alternative = repository.createSimulatedPurchase({
      productId: usedProduct.id,
      source: "RECOMMENDATION_ALTERNATIVE",
      sessionId: session.session.id,
      budgetConfirmed: true,
      idempotencyKey: randomUUID(),
    });
    assert.equal(alternative.created, true);
    assert.equal(alternative.purchase.condition, "USED");

    assert.throws(
      () =>
        repository.createSimulatedPurchase({
          productId: usedProduct.id,
          source: "RECOMMENDATION_PRIMARY",
          sessionId: session.session.id,
          budgetConfirmed: true,
          idempotencyKey: randomUUID(),
        }),
      (error: unknown) =>
        error instanceof PilotDomainError && error.code === "PURCHASE_NOT_ALLOWED",
    );
    assert.throws(
      () =>
        repository.createSimulatedPurchase({
          productId: newProduct.id,
          source: "RECOMMENDATION_ALTERNATIVE",
          sessionId: session.session.id,
          budgetConfirmed: true,
          idempotencyKey: randomUUID(),
        }),
      (error: unknown) =>
        error instanceof PilotDomainError && error.code === "PURCHASE_NOT_ALLOWED",
    );
    repository.close();
  });

  it("permite explorar una referencia por encima del presupuesto con confirmación expresa", () => {
    const { repository } = createTestRepository();
    const recommendation = catalogRecommendation();
    const usedProduct = catalogOffers.find(
      (product) => product.condition === "USED",
    );
    assert.ok(usedProduct);
    const usedAlternative = recommendation.alternativesEvaluated.find(
      (alternative) => alternative.route === "BUY_USED",
    );
    assert.ok(usedAlternative);
    usedAlternative.status = "not_eligible";
    usedAlternative.reasons = [
      "La referencia supera el presupuesto declarado.",
    ];
    usedAlternative.restrictions = [
      "Puedes explorar esta referencia si confirmas el aporte adicional.",
    ];

    const session = repository.createOrResumeSession({
      modality: "demo",
      clientRequestId: randomUUID(),
      appVersion: "test",
      restartIncomplete: false,
    });
    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: {
        ...completeResponses(),
        budgetCop: usedProduct.priceCop - 1,
      },
      recommendation,
    });

    const request = {
      productId: usedProduct.id,
      source: "RECOMMENDATION_ALTERNATIVE" as const,
      sessionId: session.session.id,
      idempotencyKey: randomUUID(),
    };
    assert.equal(
      createSimulatedPurchaseRequestSchema.safeParse(request).success,
      true,
    );
    assert.throws(
      () => repository.createSimulatedPurchase(request),
      (error: unknown) =>
        error instanceof PilotDomainError &&
        error.code === "PURCHASE_BUDGET_CONFIRMATION_REQUIRED",
    );

    const confirmed = repository.createSimulatedPurchase({
      ...request,
      budgetConfirmed: true,
    });
    assert.equal(confirmed.created, true);
    assert.equal(confirmed.purchase.source, "RECOMMENDATION_ALTERNATIVE");
    assert.equal(confirmed.purchase.priceCop, usedProduct.priceCop);
    repository.close();
  });

  it("rechaza una compra recomendada con una versión de catálogo obsoleta", () => {
    const { repository } = createTestRepository();
    const recommendationInput: RecommendationInput = {
      ...catalogRecommendation(),
      catalogVersion: "catalog-obsoleto",
    };
    const product = catalogOffers.find((entry) => entry.condition === "NEW");
    assert.ok(product);
    const session = repository.createOrResumeSession({
      modality: "demo",
      clientRequestId: randomUUID(),
      appVersion: "test",
      restartIncomplete: false,
    });
    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: completeResponses(),
      recommendation: recommendationInput,
    });

    assert.throws(
      () =>
        repository.createSimulatedPurchase({
          productId: product.id,
          source: "RECOMMENDATION_PRIMARY",
          sessionId: session.session.id,
          budgetConfirmed: true,
          idempotencyKey: randomUUID(),
        }),
      (error: unknown) =>
        error instanceof PilotDomainError &&
        error.code === "PURCHASE_NOT_ALLOWED" &&
        /catálogo desactualizado/iu.test(error.message),
    );
    repository.close();
  });

  it("rechaza una alternativa sin precio vigente aunque conserve el producto", () => {
    const { repository } = createTestRepository();
    const recommendationInput = catalogRecommendation();
    const pendingRecommendation: RecommendationInput = {
      ...recommendationInput,
      alternativesEvaluated: recommendationInput.alternativesEvaluated.map(
        (alternative) =>
          alternative.route === "BUY_USED"
            ? { ...alternative, priceCop: null, priceType: "pending" as const }
            : alternative,
      ),
    };
    const product = catalogOffers.find((entry) => entry.condition === "USED");
    assert.ok(product);
    const session = repository.createOrResumeSession({
      modality: "demo",
      clientRequestId: randomUUID(),
      appVersion: "test",
      restartIncomplete: false,
    });
    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: completeResponses(),
      recommendation: pendingRecommendation,
    });

    assert.throws(
      () =>
        repository.createSimulatedPurchase({
          productId: product.id,
          source: "RECOMMENDATION_ALTERNATIVE",
          sessionId: session.session.id,
          idempotencyKey: randomUUID(),
        }),
      (error: unknown) =>
        error instanceof PilotDomainError && error.code === "PURCHASE_NOT_ALLOWED",
    );
    repository.close();
  });

  it("completa y conserva nueve recorridos íntegros con distribución 3+3+3", () => {
    const { repository, path } = createTestRepository();
    const routeByParticipant = {
      "SA-01": "BUY",
      "SA-02": "BUY",
      "SA-03": "BUY",
      "EAN-01": "UNSURE",
      "EAN-02": "UNSURE",
      "EAN-03": "UNSURE",
      "USTA-01": "UNSURE",
      "USTA-02": "TRADE_IN",
      "USTA-03": "REPAIR",
    } satisfies Record<ParticipantCode, NonNullable<ProgressResponses["routeRequested"]>>;
    const newPrimaryParticipants = new Set<ParticipantCode>([
      "SA-01",
      "SA-02",
      "USTA-03",
    ]);
    const newProduct = catalogOffers.find((product) => product.condition === "NEW");
    const usedProduct = catalogOffers.find((product) => product.condition === "USED");
    assert.ok(newProduct);
    assert.ok(usedProduct);

    for (const participantCode of participantCodeSchema.options) {
      const requestedRoute = routeByParticipant[participantCode];
      const primaryCondition = newPrimaryParticipants.has(participantCode)
        ? "NEW"
        : "USED";
      const recommendationInput = catalogRecommendationForCondition(primaryCondition);
      const session = repository.createOrResumeSession({
        modality: "pilot",
        ...pilotNotice,
        participantCode,
        clientRequestId: randomUUID(),
        appVersion: "test-nine",
        restartIncomplete: false,
      });
      recordPilotInputEvents(repository, session.session.id, requestedRoute);
      repository.saveProgress(session.session.id, {
        idempotencyKey: randomUUID(),
        responses: {
          ...completeResponses(),
          routeRequested: requestedRoute,
          ...(requestedRoute === "REPAIR" || requestedRoute === "TRADE_IN"
            ? {
                hasCurrentIphone: true,
                currentModel: "iPhone 11",
                currentStorageGb: 128,
              }
            : {}),
        },
        recommendation: recommendationInput,
      });
      recordPilotResultEvent(
        repository,
        session.session.id,
        recommendationInput.primaryRoute,
      );
      repository.finalizeSession(session.session.id, {
        resultViewed: true,
        idempotencyKey: randomUUID(),
      });

      if (participantCode !== "USTA-02") {
        const isAlternative = participantCode === "USTA-03";
        repository.createSimulatedPurchase({
          productId: isAlternative
            ? usedProduct.id
            : primaryCondition === "NEW"
              ? newProduct.id
              : usedProduct.id,
          source: isAlternative
            ? "RECOMMENDATION_ALTERNATIVE"
            : "RECOMMENDATION_PRIMARY",
          sessionId: session.session.id,
          budgetConfirmed: true,
          idempotencyKey: randomUUID(),
        });
      }
    }

    repository.createSimulatedPurchase({
      productId: newProduct.id,
      source: "PRODUCT_DETAIL",
      idempotencyKey: randomUUID(),
    });

    const report = repository.getPilotReport();
    assert.equal(report.completed, 9);
    assert.equal(report.integral, 9);
    assert.equal(report.pending, 0);
    assert.equal(report.meetsTechnicalCriteria, true);
    assert.equal(report.databaseIntegrity.healthy, true);
    assert.equal(report.databaseIntegrity.foreignKeyViolations, 0);
    assert.equal(report.verificationStatus, "meets_technical_criteria");
    assert.deepEqual(
      Object.values(report.distribution).map((value) => value.completed),
      [3, 3, 3],
    );
    assert.equal(report.purchaseIntent.sampleSize, 9);
    assert.equal(report.purchaseIntent.resultViewedParticipants, 9);
    assert.equal(report.purchaseIntent.considerationRate, 100);
    assert.equal(report.purchaseIntent.declaredBuyParticipants, 3);
    assert.equal(report.purchaseIntent.declaredBuyRate, 33.33);
    assert.equal(report.purchaseIntent.simulatedPurchaseParticipants, 8);
    assert.equal(report.purchaseIntent.simulatedPurchases, 8);
    assert.equal(report.purchaseIntent.observedIntentRate, 88.89);
    assert.equal(report.purchaseIntent.considerationToIntentRate, 88.89);
    assert.deepEqual(report.purchaseIntent.byCondition, { NEW: 2, USED: 6 });
    assert.deepEqual(report.purchaseIntent.bySource, {
      PRODUCT_DETAIL: 0,
      RECOMMENDATION_PRIMARY: 7,
      RECOMMENDATION_ALTERNATIVE: 1,
    });
    assert.deepEqual(report.purchaseIntent.byUniversity, {
      SERGIO_ARBOLEDA: {
        sampleSize: 3,
        simulatedPurchaseParticipants: 3,
        observedIntentRate: 100,
      },
      EAN: {
        sampleSize: 3,
        simulatedPurchaseParticipants: 3,
        observedIntentRate: 100,
      },
      SANTO_TOMAS: {
        sampleSize: 3,
        simulatedPurchaseParticipants: 2,
        observedIntentRate: 66.67,
      },
    });
    assert.equal(repository.getSimulatedPurchaseReport().total, 9);
    const json = JSON.parse(repository.exportPilotJson()) as {
      exportVersion: string;
      records: Array<{ events: unknown[] }>;
      attempts: Array<{ events: unknown[] }>;
    };
    assert.equal(json.exportVersion, "pilot-export-v2");
    assert.equal(json.records.length, 9);
    assert.equal(json.attempts.length, 9);
    assert.ok(json.records.every((record) => record.events.length === 6));
    const csv = repository.exportPilotCsv();
    assert.match(csv, /"banda_presupuesto_cop"/u);
    assert.doesNotMatch(csv, /"sesion_id"/u);
    assert.equal(csv.trimEnd().split("\r\n").length, 10);
    repository.close();

    const reopened = new PilotRepository(path);
    const reopenedReport = reopened.getPilotReport();
    assert.equal(reopenedReport.meetsTechnicalCriteria, true);
    assert.equal(reopenedReport.purchaseIntent.simulatedPurchaseParticipants, 8);
    assert.equal(reopenedReport.purchaseIntent.observedIntentRate, 88.89);
    reopened.close();
  });

  it("genera un XLSX OOXML con resumen, registros, resultados y trazabilidad", () => {
    const { repository } = createTestRepository();
    const session = repository.createOrResumeSession({
      modality: "pilot",
      ...pilotNotice,
      participantCode: "USTA-01",
      clientRequestId: randomUUID(),
      appVersion: "test-xlsx",
      restartIncomplete: false,
    });
    recordPilotInputEvents(repository, session.session.id);
    repository.saveProgress(session.session.id, {
      idempotencyKey: randomUUID(),
      responses: completeResponses(),
      recommendation: recommendation(),
    });
    recordPilotResultEvent(repository, session.session.id);
    repository.finalizeSession(session.session.id, {
      resultViewed: true,
      idempotencyKey: randomUUID(),
    });

    const workbook = repository.exportPilotXlsx();
    assert.deepEqual(Array.from(workbook.slice(0, 2)), [0x50, 0x4b]);

    const archive = unzipSync(workbook);
    for (const filename of [
      "[Content_Types].xml",
      "_rels/.rels",
      "xl/workbook.xml",
      "xl/_rels/workbook.xml.rels",
      "xl/styles.xml",
      "xl/worksheets/sheet1.xml",
      "xl/worksheets/sheet2.xml",
      "xl/worksheets/sheet3.xml",
      "xl/worksheets/sheet4.xml",
    ]) {
      assert.ok(archive[filename], `Falta la parte OOXML ${filename}`);
    }

    const workbookXml = strFromU8(archive["xl/workbook.xml"]!);
    assert.match(workbookXml, /<sheet name="Resumen"/u);
    assert.match(workbookXml, /<sheet name="Registros"/u);
    assert.match(workbookXml, /<sheet name="Resultados"/u);
    assert.match(workbookXml, /<sheet name="Trazabilidad"/u);

    const summaryXml = strFromU8(archive["xl/worksheets/sheet1.xml"]!);
    assert.match(summaryXml, /DirectPhone CO · Resultados del piloto/u);
    assert.match(summaryXml, /Universidad Santo Tomás/u);
    assert.match(summaryXml, /Completados/u);

    const recordsXml = strFromU8(archive["xl/worksheets/sheet2.xml"]!);
    assert.match(recordsXml, /USTA-01/u);
    assert.match(recordsXml, /Universidad Santo Tomás/u);
    assert.match(recordsXml, /<autoFilter ref=/u);

    const resultsXml = strFromU8(archive["xl/worksheets/sheet3.xml"]!);
    assert.match(resultsXml, /Comprar usado/u);
    assert.match(resultsXml, /<c r="O\d+" s="3"><v>2300000<\/v><\/c>/u);
    assert.doesNotMatch(resultsXml, /Estudio y productividad/u);
    assert.doesNotMatch(resultsXml, /SA-01/u);
    assert.doesNotMatch(resultsXml, /EAN-01/u);

    const traceabilityXml = strFromU8(
      archive["xl/worksheets/sheet4.xml"]!,
    );
    assert.match(traceabilityXml, /Duración \(segundos\)/u);
    assert.match(traceabilityXml, /Cantidad de eventos/u);
    assert.doesNotMatch(traceabilityXml, /[0-9a-f]{8}-[0-9a-f]{4}-/iu);
    repository.close();
  });

  it("la verificación de solo lectura detecta códigos faltantes sin resembrarlos", () => {
    const { repository, path } = createTestRepository();
    repository.close();
    const database = new DatabaseSync(path);
    database.prepare("DELETE FROM pilot_participants WHERE code = ?").run("USTA-03");
    database.close();

    const readOnly = new PilotRepository(path, undefined, undefined, {
      readOnly: true,
    });
    assert.equal(readOnly.getPilotReport().totalCodes, 8);
    assert.equal(readOnly.getPilotReport().meetsTechnicalCriteria, false);
    readOnly.close();
  });

  it("separa demo y prueba de los reportes y exportaciones académicas", () => {
    const { repository } = createTestRepository();
    for (const modality of ["demo", "test"] as const) {
      const session = repository.createOrResumeSession({
        modality,
        clientRequestId: randomUUID(),
        appVersion: "test",
        restartIncomplete: false,
      });
      repository.saveProgress(session.session.id, {
        idempotencyKey: randomUUID(),
        responses: completeResponses(),
        recommendation: recommendation(),
      });
      repository.finalizeSession(session.session.id, {
        resultViewed: true,
        idempotencyKey: randomUUID(),
      });
    }

    const report = repository.getPilotReport();
    assert.equal(report.completed, 0);
    assert.equal(report.integral, 0);
    assert.equal(repository.getPilotExportRecords().length, 9);
    assert.doesNotMatch(repository.exportPilotJson(), /catalog-test-1/);
    repository.close();
  });
});
