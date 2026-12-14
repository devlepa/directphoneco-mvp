import { createHash, randomUUID } from "node:crypto";
import type { DatabaseSync } from "node:sqlite";
import {
  PILOT_NOTICE_ACKNOWLEDGEMENT,
  PILOT_NOTICE_ITEMS,
  PILOT_NOTICE_VERSION,
} from "@/config/pilot-notice";
import {
  catalogMetadata,
  getCatalogOfferById,
} from "@/data/catalog";
import { inTransaction, openPilotDatabase } from "./database";
import { PilotDomainError } from "./errors";
import {
  completeResponsesSchema,
  createSimulatedPurchaseRequestSchema,
  createSessionRequestSchema,
  eventDataSchema,
  finalizeSessionRequestSchema,
  progressResponsesSchema,
  recommendationInputSchema,
  recordCommerceEventRequestSchema,
  recordEventRequestSchema,
  saveProgressRequestSchema,
  type CreateSessionRequest,
  type CreateSimulatedPurchaseRequest,
  type RecordCommerceEventRequest,
  type EventData,
  type EventStage,
  type EventType,
  type FinalizeSessionRequest,
  type ParticipantCode,
  type ProgressResponses,
  type RecommendationInput,
  type RecordEventRequest,
  type SaveProgressRequest,
  type SessionModality,
  type SessionState,
  type University,
} from "./schemas";
import {
  UNIVERSITY_LABELS,
  type CommerceAnalyticsReport,
  type CreatedSessionDto,
  type IntegrityResult,
  type PilotExportRecord,
  type PilotParticipantDto,
  type PilotReport,
  type PilotReportParticipant,
  type RecommendationDto,
  type SessionDto,
  type SessionEventDto,
  type SessionProgressDto,
  type SimulatedPurchaseDto,
  type SimulatedPurchaseReport,
} from "./types";
import { buildPilotXlsx } from "./xlsx-export";

type ParticipantRow = {
  id: number;
  code: ParticipantCode;
  university: University;
  status: PilotParticipantDto["status"];
};

type SessionRow = {
  id: string;
  participant_id: number | null;
  modality: SessionModality;
  started_at: string;
  finished_at: string | null;
  updated_at: string;
  state: SessionState;
  app_version: string;
  client_request_id: string;
  closed_reason: string | null;
  notice_acknowledged: number;
  notice_acknowledged_at: string | null;
  notice_version: string | null;
  notice_content_hash: string | null;
  participant_code: ParticipantCode | null;
  university: University | null;
  participant_status: PilotParticipantDto["status"] | null;
};

type ResponsesRow = {
  requested_route: ProgressResponses["routeRequested"] | null;
  device_purpose: string | null;
  budget_cop: number | null;
  primary_use: ProgressResponses["primaryUse"] | null;
  priority: ProgressResponses["priority"] | null;
  urgency: ProgressResponses["urgency"] | null;
  condition_preference: ProgressResponses["conditionPreference"] | null;
  has_current_iphone: number | null;
  current_model: string | null;
  current_storage_gb: number | null;
  physical_condition: ProgressResponses["physicalCondition"] | null;
  battery_declared: number | null;
  declared_problems_json: string;
  device_operation: ProgressResponses["deviceOperation"] | null;
  general_condition: ProgressResponses["generalCondition"] | null;
  schema_version: string;
};

type RecommendationRow = {
  primary_route: RecommendationInput["primaryRoute"];
  recommended_product_id: string | null;
  alternatives_evaluated_json: string;
  reasons_json: string;
  restrictions_json: string;
  displayed_price_cop: number | null;
  price_type: RecommendationInput["priceType"];
  requires_human_review: number;
  rule_version: string;
  catalog_version: string;
  narrative_source: RecommendationInput["narrativeSource"];
  llm_metadata_json: string | null;
  generated_at: string;
};

type EventRow = {
  id: number;
  event_type: EventType;
  stage: EventStage;
  occurred_at: string;
  data_json: string;
  idempotency_key: string;
};

type SimulatedPurchaseRow = {
  id: string;
  session_id: string | null;
  product_id: string;
  product_name_snapshot: string;
  storage_gb_snapshot: number;
  condition_snapshot: "NEW" | "USED";
  price_cop_snapshot: number;
  catalog_version: string;
  source: CreateSimulatedPurchaseRequest["source"];
  status: "confirmed";
  client_request_id: string;
  payload_hash: string;
  created_at: string;
  visitor_id: string | null;
};

const PILOT_PARTICIPANTS: ReadonlyArray<{
  code: ParticipantCode;
  university: University;
}> = [
  { code: "SA-01", university: "SERGIO_ARBOLEDA" },
  { code: "SA-02", university: "SERGIO_ARBOLEDA" },
  { code: "SA-03", university: "SERGIO_ARBOLEDA" },
  { code: "EAN-01", university: "EAN" },
  { code: "EAN-02", university: "EAN" },
  { code: "EAN-03", university: "EAN" },
  { code: "USTA-01", university: "SANTO_TOMAS" },
  { code: "USTA-02", university: "SANTO_TOMAS" },
  { code: "USTA-03", university: "SANTO_TOMAS" },
];

const PILOT_NOTICE_CONTENT_HASH = createHash("sha256")
  .update(
    JSON.stringify({
      version: PILOT_NOTICE_VERSION,
      items: PILOT_NOTICE_ITEMS,
      acknowledgement: PILOT_NOTICE_ACKNOWLEDGEMENT,
    }),
    "utf8",
  )
  .digest("hex");

const PILOT_EVENT_SEQUENCE: readonly EventType[] = [
  "SESSION_STARTED",
  "ROUTE_SELECTED",
  "INFORMATION_CONFIRMED",
  "RECOMMENDATION_GENERATED",
  "RESULT_VIEWED",
  "SESSION_COMPLETED",
];

const SESSION_SELECT = `
  SELECT
    s.id,
    s.participant_id,
    s.modality,
    s.started_at,
    s.finished_at,
    s.updated_at,
    s.state,
    s.app_version,
    s.client_request_id,
    s.closed_reason,
    s.notice_acknowledged,
    s.notice_acknowledged_at,
    s.notice_version,
    s.notice_content_hash,
    p.code AS participant_code,
    p.university,
    p.status AS participant_status
  FROM sessions s
  LEFT JOIN pilot_participants p ON p.id = s.participant_id
`;

function asParticipantDto(row: ParticipantRow): PilotParticipantDto {
  return {
    code: row.code,
    university: row.university,
    universityLabel: UNIVERSITY_LABELS[row.university],
    status: row.status,
  };
}

function asSessionDto(row: SessionRow): SessionDto {
  const participant =
    row.participant_code && row.university && row.participant_status
      ? {
          code: row.participant_code,
          university: row.university,
          universityLabel: UNIVERSITY_LABELS[row.university],
          status: row.participant_status,
        }
      : null;

  return {
    id: row.id,
    modality: row.modality,
    state: row.state,
    participant,
    startedAt: row.started_at,
    finishedAt: row.finished_at,
    updatedAt: row.updated_at,
    appVersion: row.app_version,
    noticeAcknowledged: row.notice_acknowledged === 1,
    noticeAcknowledgedAt: row.notice_acknowledged_at,
    noticeVersion: row.notice_version,
    noticeContentHash: row.notice_content_hash,
  };
}

function parseJson<T>(value: string, fallback: T): T {
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function asResponsesDto(row: ResponsesRow | undefined): ProgressResponses | null {
  if (!row) return null;

  const candidate: ProgressResponses = {
    schemaVersion: row.schema_version,
    declaredProblems: parseJson(row.declared_problems_json, []),
  };

  if (row.requested_route !== null) candidate.routeRequested = row.requested_route;
  if (row.device_purpose !== null) candidate.devicePurpose = row.device_purpose;
  if (row.budget_cop !== null) candidate.budgetCop = Number(row.budget_cop);
  if (row.primary_use !== null) candidate.primaryUse = row.primary_use;
  if (row.priority !== null) candidate.priority = row.priority;
  if (row.urgency !== null) candidate.urgency = row.urgency;
  if (row.condition_preference !== null) {
    candidate.conditionPreference = row.condition_preference;
  }
  if (row.has_current_iphone !== null) {
    candidate.hasCurrentIphone = Boolean(row.has_current_iphone);
  }
  if (row.has_current_iphone === 1) {
    candidate.currentModel = row.current_model;
    candidate.currentStorageGb =
      row.current_storage_gb === null ? null : Number(row.current_storage_gb);
  } else {
    if (row.current_model !== null) candidate.currentModel = row.current_model;
    if (row.current_storage_gb !== null) {
      candidate.currentStorageGb = Number(row.current_storage_gb);
    }
  }
  if (row.physical_condition !== null) {
    candidate.physicalCondition = row.physical_condition;
  }
  if (row.battery_declared !== null) {
    candidate.batteryDeclared = Number(row.battery_declared);
  }
  if (row.device_operation !== null) candidate.deviceOperation = row.device_operation;
  if (row.general_condition !== null) {
    candidate.generalCondition = row.general_condition;
  }

  return progressResponsesSchema.parse(candidate);
}

function asRecommendationDto(
  row: RecommendationRow | undefined,
): RecommendationDto | null {
  if (!row) return null;

  return {
    ...recommendationInputSchema.parse({
      primaryRoute: row.primary_route,
      recommendedProductId: row.recommended_product_id,
      alternativesEvaluated: parseJson(row.alternatives_evaluated_json, []),
      reasons: parseJson(row.reasons_json, []),
      restrictions: parseJson(row.restrictions_json, []),
      displayedPriceCop:
        row.displayed_price_cop === null ? null : Number(row.displayed_price_cop),
      priceType: row.price_type,
      requiresHumanReview: Boolean(row.requires_human_review),
      ruleVersion: row.rule_version,
      catalogVersion: row.catalog_version,
      narrativeSource: row.narrative_source,
      llmMetadata:
        row.llm_metadata_json === null
          ? null
          : parseJson(row.llm_metadata_json, null),
    }),
    generatedAt: row.generated_at,
  };
}

function asRecommendationInput(
  recommendation: RecommendationDto,
): RecommendationInput {
  return {
    primaryRoute: recommendation.primaryRoute,
    recommendedProductId: recommendation.recommendedProductId,
    alternativesEvaluated: recommendation.alternativesEvaluated,
    reasons: recommendation.reasons,
    restrictions: recommendation.restrictions,
    displayedPriceCop: recommendation.displayedPriceCop,
    priceType: recommendation.priceType,
    requiresHumanReview: recommendation.requiresHumanReview,
    ruleVersion: recommendation.ruleVersion,
    catalogVersion: recommendation.catalogVersion,
    narrativeSource: recommendation.narrativeSource,
    llmMetadata: recommendation.llmMetadata,
  };
}

function asEventDto(row: EventRow): SessionEventDto {
  return {
    id: Number(row.id),
    type: row.event_type,
    stage: row.stage,
    occurredAt: row.occurred_at,
    data: eventDataSchema.parse(parseJson(row.data_json, {})),
  };
}

function asSimulatedPurchaseDto(
  row: SimulatedPurchaseRow,
): SimulatedPurchaseDto {
  return {
    id: row.id,
    sessionId: row.session_id,
    productId: row.product_id,
    productName: row.product_name_snapshot,
    storageGb: Number(row.storage_gb_snapshot),
    condition: row.condition_snapshot,
    priceCop: Number(row.price_cop_snapshot),
    catalogVersion: row.catalog_version,
    source: row.source,
    status: row.status,
    createdAt: row.created_at,
  };
}

function csvCell(value: unknown): string {
  const raw =
    typeof value === "string"
      ? value
      : value === null || value === undefined
        ? ""
        : JSON.stringify(value);
  return `"${raw.replaceAll('"', '""')}"`;
}

function canonicalJson(value: unknown): string {
  function ordered(input: unknown): unknown {
    if (Array.isArray(input)) return input.map(ordered);
    if (input && typeof input === "object") {
      return Object.fromEntries(
        Object.entries(input)
          .filter(([, child]) => child !== undefined)
          .sort(([left], [right]) => left.localeCompare(right))
          .map(([key, child]) => [key, ordered(child)]),
      );
    }
    return input;
  }
  return JSON.stringify(ordered(value));
}

function percentage(numerator: number, denominator: number): number {
  if (denominator <= 0) return 0;
  return Math.round((numerator / denominator) * 10_000) / 100;
}

function elapsedSeconds(startedAt: string, finishedAt: string | null): number | null {
  if (!finishedAt) return null;
  const elapsed = Date.parse(finishedAt) - Date.parse(startedAt);
  return Number.isFinite(elapsed) ? Math.max(0, Math.round(elapsed / 1_000)) : null;
}

function budgetBand(value: number | undefined): string | null {
  if (value === undefined) return null;
  if (value <= 1_000_000) return "HASTA_1M";
  if (value <= 2_000_000) return "MAS_1M_HASTA_2M";
  if (value <= 3_000_000) return "MAS_2M_HASTA_3M";
  return "MAS_3M";
}

function requestedRouteMatches(
  requested: ProgressResponses["routeRequested"] | undefined,
  recommended: RecommendationInput["primaryRoute"] | undefined,
): boolean | null {
  if (!requested || !recommended || requested === "UNSURE") return null;
  if (requested === "BUY") {
    return recommended === "BUY_NEW" || recommended === "BUY_USED";
  }
  return requested === recommended;
}

function hasOrderedPilotEvents(
  events: SessionEventDto[],
  includeCompletion: boolean,
): boolean {
  const sequence = includeCompletion
    ? PILOT_EVENT_SEQUENCE
    : PILOT_EVENT_SEQUENCE.slice(0, -1);
  let previousIndex = -1;
  for (const type of sequence) {
    const index = events.findIndex(
      (event, eventIndex) => eventIndex > previousIndex && event.type === type,
    );
    if (index < 0) return false;
    previousIndex = index;
  }
  return true;
}

export class PilotRepository {
  readonly path: string;
  readonly schemaVersion: number;
  private readonly db: DatabaseSync;

  constructor(
    configuredPath?: string,
    private readonly now: () => Date = () => new Date(),
    private readonly createId: () => string = randomUUID,
    options: { readOnly?: boolean } = {},
  ) {
    const database = openPilotDatabase(configuredPath, options);
    this.db = database.db;
    this.path = database.path;
    this.schemaVersion = database.schemaVersion;
    if (!options.readOnly) this.seedPilotParticipants();
  }

  close(): void {
    this.db.close();
  }

  getJournalMode(): string {
    const row = this.db.prepare("PRAGMA journal_mode").get() as {
      journal_mode: string;
    };
    return row.journal_mode;
  }

  private touchCommerceVisitor(visitorId: string, timestamp: string): void {
    this.db
      .prepare(
        `INSERT INTO analytics_visitors (id, first_seen_at, last_seen_at)
         VALUES (?, ?, ?)
         ON CONFLICT(id) DO UPDATE SET
           last_seen_at = CASE
             WHEN analytics_visitors.last_seen_at < excluded.last_seen_at
               THEN excluded.last_seen_at
             ELSE analytics_visitors.last_seen_at
           END`,
      )
      .run(visitorId, timestamp, timestamp);
  }

  listParticipants(): PilotParticipantDto[] {
    const rows = this.db
      .prepare(
        `SELECT id, code, university, status
         FROM pilot_participants
         ORDER BY
           CASE university
             WHEN 'SERGIO_ARBOLEDA' THEN 1
             WHEN 'EAN' THEN 2
             ELSE 3
           END,
           code`,
      )
      .all() as ParticipantRow[];
    return rows.map(asParticipantDto);
  }

  createOrResumeSession(rawInput: CreateSessionRequest): CreatedSessionDto {
    const input = createSessionRequestSchema.parse(rawInput);
    const requestPayloadHash = createHash("sha256")
      .update(
        canonicalJson({
          modality: input.modality,
          participantCode: input.participantCode,
          appVersion: input.appVersion,
          restartIncomplete: input.restartIncomplete,
          noticeAcknowledged: input.noticeAcknowledged,
          noticeVersion: input.noticeVersion,
        }),
        "utf8",
      )
      .digest("hex");

    const result = inTransaction(this.db, () => {
      const existingByRequest = this.getSessionRowByClientRequestId(
        input.clientRequestId,
      );
      if (existingByRequest) {
        const previousPayloadHash = this.getSessionRequestPayloadHash(
          input.clientRequestId,
        );
        const requestedParticipant = input.participantCode ?? null;
        if (
          existingByRequest.modality !== input.modality ||
          existingByRequest.participant_code !== requestedParticipant ||
          (previousPayloadHash !== null &&
            previousPayloadHash !== requestPayloadHash)
        ) {
          throw new PilotDomainError(
            "SESSION_REQUEST_CONFLICT",
            "El identificador de solicitud ya se usó con otra sesión.",
            409,
          );
        }
        if (previousPayloadHash === null) {
          this.setSessionRequestPayloadHash(
            input.clientRequestId,
            requestPayloadHash,
          );
        }
        if (input.modality === "pilot") {
          this.acknowledgePilotNotice(
            existingByRequest.id,
            input.noticeVersion!,
            this.now().toISOString(),
          );
        }
        return { sessionId: existingByRequest.id, resumed: true };
      }

      let participant: ParticipantRow | undefined;
      if (input.modality === "pilot") {
        participant = this.getParticipantRow(input.participantCode!);
        if (!participant) {
          throw new PilotDomainError(
            "PARTICIPANT_NOT_FOUND",
            "El código de participación no existe.",
            404,
          );
        }

        const completed = this.getPilotSessionByState(participant.id, "completed");
        if (completed) {
          throw new PilotDomainError(
            "PARTICIPANT_ALREADY_COMPLETED",
            "Este código ya tiene un recorrido finalizado y no puede reemplazarse.",
            409,
          );
        }

        const active = this.getActivePilotSession(participant.id);
        if (active && !input.restartIncomplete) {
          const timestamp = this.now().toISOString();
          this.acknowledgePilotNotice(active.id, input.noticeVersion!, timestamp);
          this.insertSessionRequestKey(
            input.clientRequestId,
            active.id,
            timestamp,
            requestPayloadHash,
          );
          return { sessionId: active.id, resumed: true };
        }

        if (active && input.restartIncomplete) {
          const timestamp = this.now().toISOString();
          this.db
            .prepare(
              `UPDATE sessions
               SET state = 'error', finished_at = ?, updated_at = ?, closed_reason = 'restarted'
               WHERE id = ?`,
            )
            .run(timestamp, timestamp, active.id);
          this.insertEvent(
            active.id,
            "ERROR",
            "SYSTEM",
            { errorCode: "CONTROLLED_RESTART" },
            `system:restart:${input.clientRequestId}`,
            timestamp,
          );
        }
      }

      const timestamp = this.now().toISOString();
      const sessionId = this.createId();
      this.db
        .prepare(
          `INSERT INTO sessions (
             id, participant_id, modality, started_at, finished_at, updated_at,
             state, app_version, client_request_id, closed_reason,
             notice_acknowledged, notice_acknowledged_at, notice_version,
             notice_content_hash
           ) VALUES (?, ?, ?, ?, NULL, ?, 'started', ?, ?, NULL, ?, ?, ?, ?)`,
        )
        .run(
          sessionId,
          participant?.id ?? null,
          input.modality,
          timestamp,
          timestamp,
          input.appVersion,
          input.clientRequestId,
          input.modality === "pilot" ? 1 : 0,
          input.modality === "pilot" ? timestamp : null,
          input.modality === "pilot" ? input.noticeVersion! : null,
          input.modality === "pilot" ? PILOT_NOTICE_CONTENT_HASH : null,
        );
      this.insertSessionRequestKey(
        input.clientRequestId,
        sessionId,
        timestamp,
        requestPayloadHash,
      );
      this.insertEvent(
        sessionId,
        "SESSION_STARTED",
        "START",
        {},
        "system:session-started",
        timestamp,
      );

      if (participant) {
        this.db
          .prepare("UPDATE pilot_participants SET status = 'in_progress' WHERE id = ?")
          .run(participant.id);
      }

      return { sessionId, resumed: false };
    });

    return {
      ...this.requireSessionProgress(result.sessionId),
      resumed: result.resumed,
    };
  }

  getSessionProgress(sessionId: string): SessionProgressDto | null {
    const session = this.getSessionRow(sessionId);
    if (!session) return null;
    return this.mapSessionProgress(session);
  }

  requireSessionProgress(sessionId: string): SessionProgressDto {
    const progress = this.getSessionProgress(sessionId);
    if (!progress) {
      throw new PilotDomainError(
        "SESSION_NOT_FOUND",
        "No se encontró la sesión solicitada.",
        404,
      );
    }
    return progress;
  }

  recordCommerceEvent(
    rawInput: RecordCommerceEventRequest,
  ): { created: boolean } {
    const input = recordCommerceEventRequestSchema.parse(rawInput);
    if (
      input.type === "PURCHASE_CTA_OPENED" &&
      input.source !== "GLOBAL_CTA" &&
      input.productId &&
      !getCatalogOfferById(input.productId)
    ) {
      throw new PilotDomainError(
        "PRODUCT_NOT_FOUND",
        "No se encontró el producto asociado al botón de compra.",
        404,
      );
    }

    const normalizedPayload = {
      visitorId: input.visitorId,
      visitId: input.visitId,
      type: input.type,
      path: input.path,
      productId: input.productId ?? null,
      source: input.source ?? null,
    };
    const payloadHash = createHash("sha256")
      .update(canonicalJson(normalizedPayload), "utf8")
      .digest("hex");

    return inTransaction(this.db, () => {
      const previous = this.db
        .prepare(
          `SELECT payload_hash
           FROM analytics_events
           WHERE visitor_id = ? AND idempotency_key = ?`,
        )
        .get(input.visitorId, input.idempotencyKey) as
        | { payload_hash: string }
        | undefined;
      if (previous) {
        if (previous.payload_hash !== payloadHash) {
          throw new PilotDomainError(
            "ANALYTICS_EVENT_CONFLICT",
            "La clave del evento ya se usó con otros datos.",
            409,
          );
        }
        return { created: false };
      }

      const existingVisit = this.db
        .prepare("SELECT visitor_id FROM analytics_visits WHERE id = ?")
        .get(input.visitId) as { visitor_id: string } | undefined;
      if (existingVisit && existingVisit.visitor_id !== input.visitorId) {
        throw new PilotDomainError(
          "ANALYTICS_VISIT_CONFLICT",
          "La visita ya está asociada con otro navegador.",
          409,
        );
      }

      const timestamp = this.now().toISOString();
      this.touchCommerceVisitor(input.visitorId, timestamp);
      if (existingVisit) {
        this.db
          .prepare("UPDATE analytics_visits SET last_seen_at = ? WHERE id = ?")
          .run(timestamp, input.visitId);
      } else {
        this.db
          .prepare(
            `INSERT INTO analytics_visits (
               id, visitor_id, started_at, last_seen_at, landing_path
             ) VALUES (?, ?, ?, ?, ?)`,
          )
          .run(
            input.visitId,
            input.visitorId,
            timestamp,
            timestamp,
            input.path,
          );
      }

      this.db
        .prepare(
          `INSERT INTO analytics_events (
             visitor_id, visit_id, event_type, path, product_id, source,
             occurred_at, idempotency_key, payload_hash
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(
          input.visitorId,
          input.visitId,
          input.type,
          input.path,
          input.productId ?? null,
          input.source ?? null,
          timestamp,
          input.idempotencyKey,
          payloadHash,
        );

      return { created: true };
    });
  }

  getCommerceAnalyticsReport(): CommerceAnalyticsReport {
    const visitRow = this.db
      .prepare("SELECT COUNT(*) AS total FROM analytics_visits")
      .get() as { total: number };
    const eventRow = this.db
      .prepare(
        `SELECT
           SUM(CASE WHEN event_type = 'PAGE_VIEW' THEN 1 ELSE 0 END) AS page_views,
           SUM(CASE WHEN event_type = 'PURCHASE_CTA_OPENED' THEN 1 ELSE 0 END) AS intent_events,
           COUNT(DISTINCT CASE
             WHEN event_type = 'PAGE_VIEW' THEN visitor_id
           END) AS tofu_visitors,
           COUNT(DISTINCT CASE
             WHEN event_type = 'PURCHASE_CTA_OPENED' THEN visitor_id
           END) AS intent_visitors,
           MIN(CASE
             WHEN event_type = 'PAGE_VIEW' THEN occurred_at
           END) AS first_seen_at
         FROM analytics_events`,
      )
      .get() as {
      page_views: number | null;
      intent_events: number | null;
      tofu_visitors: number;
      intent_visitors: number;
      first_seen_at: string | null;
    };
    const purchaseRow = this.db
      .prepare(
        `SELECT
           COUNT(*) AS total,
           SUM(CASE WHEN visitor_id IS NOT NULL THEN 1 ELSE 0 END) AS attributed,
           COUNT(DISTINCT visitor_id) AS visitors
         FROM simulated_purchases`,
      )
      .get() as {
      total: number;
      attributed: number | null;
      visitors: number;
    };
    const completedFunnelRow = this.db
      .prepare(
        `SELECT COUNT(DISTINCT purchase.visitor_id) AS total
         FROM simulated_purchases purchase
         WHERE purchase.visitor_id IS NOT NULL
           AND EXISTS (
             SELECT 1
             FROM analytics_events event
             WHERE event.visitor_id = purchase.visitor_id
               AND event.event_type = 'PURCHASE_CTA_OPENED'
               AND event.occurred_at <= purchase.created_at
           )`,
      )
      .get() as { total: number };

    const uniqueVisitors = Number(eventRow.tofu_visitors);
    const purchaseIntentVisitors = Number(eventRow.intent_visitors);
    const confirmedPurchaseVisitors = Number(purchaseRow.visitors);
    const confirmedPurchases = Number(purchaseRow.total);
    const attributedConfirmedPurchases = Number(purchaseRow.attributed ?? 0);
    const completedFunnelVisitors = Number(completedFunnelRow.total);
    const intentRate = percentage(purchaseIntentVisitors, uniqueVisitors);
    const conversionRate = percentage(completedFunnelVisitors, uniqueVisitors);
    const intentToConfirmationRate = percentage(
      completedFunnelVisitors,
      purchaseIntentVisitors,
    );

    return {
      generatedAt: this.now().toISOString(),
      firstSeenAt: eventRow.first_seen_at,
      uniqueVisitors,
      visits: Number(visitRow.total),
      pageViews: Number(eventRow.page_views ?? 0),
      purchaseIntentVisitors,
      purchaseIntentEvents: Number(eventRow.intent_events ?? 0),
      confirmedPurchaseVisitors,
      confirmedPurchases,
      attributedConfirmedPurchases,
      unattributedConfirmedPurchases:
        confirmedPurchases - attributedConfirmedPurchases,
      intentRate,
      conversionRate,
      intentToConfirmationRate,
      marketingFunnel: {
        tofuVisitors: uniqueVisitors,
        mofuVisitors: purchaseIntentVisitors,
        bofuVisitors: completedFunnelVisitors,
        tofuToMofuRate: intentRate,
        mofuToBofuRate: intentToConfirmationRate,
        tofuToBofuRate: percentage(completedFunnelVisitors, uniqueVisitors),
      },
    };
  }

  createSimulatedPurchase(
    rawInput: CreateSimulatedPurchaseRequest,
  ): { purchase: SimulatedPurchaseDto; created: boolean } {
    const input = createSimulatedPurchaseRequestSchema.parse(rawInput);
    const product = getCatalogOfferById(input.productId);
    if (!product) {
      throw new PilotDomainError(
        "PRODUCT_NOT_FOUND",
        "No se encontró el producto que quieres simular.",
        404,
      );
    }
    const availability: string = product.availability;
    if (availability === "UNAVAILABLE") {
      throw new PilotDomainError(
        "PURCHASE_NOT_ALLOWED",
        "La referencia no está disponible para una simulación comercial.",
        409,
      );
    }

    const normalizedPayload = {
      productId: product.id,
      source: input.source,
      sessionId: input.sessionId ?? null,
      ...(input.visitorId ? { visitorId: input.visitorId } : {}),
      ...(input.budgetConfirmed ? { budgetConfirmed: true } : {}),
    };
    const payloadHash = createHash("sha256")
      .update(canonicalJson(normalizedPayload), "utf8")
      .digest("hex");

    return inTransaction(this.db, () => {
      const previous = this.db
        .prepare(
          `SELECT
             id, session_id, product_id, product_name_snapshot,
             storage_gb_snapshot, condition_snapshot, price_cop_snapshot,
             catalog_version, source, status, client_request_id, payload_hash,
             created_at, visitor_id
           FROM simulated_purchases
           WHERE client_request_id = ?`,
        )
        .get(input.idempotencyKey) as SimulatedPurchaseRow | undefined;

      if (previous) {
        if (previous.payload_hash !== payloadHash) {
          throw new PilotDomainError(
            "PURCHASE_REQUEST_CONFLICT",
            "La clave de la simulación ya se usó con otra compra.",
            409,
          );
        }
        return { purchase: asSimulatedPurchaseDto(previous), created: false };
      }

      const progress = input.sessionId
        ? this.requireSessionProgress(input.sessionId)
        : null;
      const budgetCop = progress?.responses?.budgetCop;
      const exceedsBudget =
        budgetCop !== undefined && product.priceCop > budgetCop;
      if (exceedsBudget && input.budgetConfirmed !== true) {
        throw new PilotDomainError(
          "PURCHASE_BUDGET_CONFIRMATION_REQUIRED",
          "Confirma expresamente el aporte adicional requerido antes de simular esta compra.",
          409,
        );
      }

      if (input.source !== "PRODUCT_DETAIL") {
        const recommendation = progress?.recommendation;
        if (!recommendation) {
          throw new PilotDomainError(
            "PURCHASE_NOT_ALLOWED",
            "La sesión no tiene una recomendación disponible para esta simulación.",
            409,
          );
        }
        if (recommendation.catalogVersion !== catalogMetadata.version) {
          throw new PilotDomainError(
            "PURCHASE_NOT_ALLOWED",
            "La recomendación usa un catálogo desactualizado. Vuelve a ejecutar la guía antes de simular la compra.",
            409,
          );
        }

        const expectedRoute = product.condition === "NEW" ? "BUY_NEW" : "BUY_USED";
        const allowedStatuses = new Set([
          "recommendable",
          "conditioned",
          "not_eligible",
        ]);
        const matchingAlternative = recommendation.alternativesEvaluated.find(
          (alternative) =>
            alternative.route === expectedRoute &&
            alternative.productId === product.id &&
            allowedStatuses.has(alternative.status) &&
            alternative.priceType === "catalog" &&
            alternative.priceCop !== null &&
            alternative.priceCop === product.priceCop &&
            (alternative.status !== "not_eligible" || exceedsBudget),
        );
        const isPrimaryProduct =
          recommendation.primaryRoute === expectedRoute &&
          recommendation.recommendedProductId === product.id;
        const allowedAsPrimary =
          input.source === "RECOMMENDATION_PRIMARY" &&
          isPrimaryProduct &&
          matchingAlternative !== undefined;
        const allowedAsAlternative =
          input.source === "RECOMMENDATION_ALTERNATIVE" &&
          matchingAlternative !== undefined &&
          !isPrimaryProduct;

        if (!allowedAsPrimary && !allowedAsAlternative) {
          throw new PilotDomainError(
            "PURCHASE_NOT_ALLOWED",
            "El producto, su precio o el origen ya no coinciden con una opción de compra vigente. Vuelve a ejecutar la guía antes de simular la compra.",
            409,
          );
        }
      }

      const timestamp = this.now().toISOString();
      if (input.visitorId) {
        this.touchCommerceVisitor(input.visitorId, timestamp);
      }
      const purchaseId = this.createId();
      this.db
        .prepare(
          `INSERT INTO simulated_purchases (
             id, session_id, product_id, product_name_snapshot,
             storage_gb_snapshot, condition_snapshot, price_cop_snapshot,
             catalog_version, source, status, client_request_id, payload_hash,
             created_at, visitor_id
           ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'confirmed', ?, ?, ?, ?)`,
        )
        .run(
          purchaseId,
          input.sessionId ?? null,
          product.id,
          product.model,
          product.storageGb,
          product.condition,
          product.priceCop,
          catalogMetadata.version,
          input.source,
          input.idempotencyKey,
          payloadHash,
          timestamp,
          input.visitorId ?? null,
        );

      const created = this.db
        .prepare(
          `SELECT
             id, session_id, product_id, product_name_snapshot,
             storage_gb_snapshot, condition_snapshot, price_cop_snapshot,
             catalog_version, source, status, client_request_id, payload_hash,
             created_at, visitor_id
           FROM simulated_purchases
           WHERE id = ?`,
        )
        .get(purchaseId) as SimulatedPurchaseRow | undefined;
      if (!created) {
        throw new PilotDomainError(
          "DATABASE_ERROR",
          "No fue posible registrar la compra simulada.",
          500,
        );
      }

      return { purchase: asSimulatedPurchaseDto(created), created: true };
    });
  }

  getSimulatedPurchaseReport(): SimulatedPurchaseReport {
    const totalRow = this.db
      .prepare("SELECT COUNT(*) AS total FROM simulated_purchases")
      .get() as { total: number };
    const conditionRows = this.db
      .prepare(
        `SELECT condition_snapshot AS condition, COUNT(*) AS total
         FROM simulated_purchases
         GROUP BY condition_snapshot`,
      )
      .all() as Array<{ condition: SimulatedPurchaseDto["condition"]; total: number }>;
    const sourceRows = this.db
      .prepare(
        `SELECT source, COUNT(*) AS total
         FROM simulated_purchases
         GROUP BY source`,
      )
      .all() as Array<{
      source: CreateSimulatedPurchaseRequest["source"];
      total: number;
    }>;
    const purchaseRows = this.db
      .prepare(
        `SELECT
           id, session_id, product_id, product_name_snapshot,
           storage_gb_snapshot, condition_snapshot, price_cop_snapshot,
           catalog_version, source, status, client_request_id, payload_hash,
           created_at, visitor_id
         FROM simulated_purchases
         ORDER BY created_at DESC, rowid DESC
         LIMIT 100`,
      )
      .all() as SimulatedPurchaseRow[];

    const byCondition: SimulatedPurchaseReport["byCondition"] = {
      NEW: 0,
      USED: 0,
    };
    for (const row of conditionRows) {
      byCondition[row.condition] = Number(row.total);
    }

    const bySource: SimulatedPurchaseReport["bySource"] = {
      PRODUCT_DETAIL: 0,
      RECOMMENDATION_PRIMARY: 0,
      RECOMMENDATION_ALTERNATIVE: 0,
    };
    for (const row of sourceRows) {
      bySource[row.source] = Number(row.total);
    }

    return {
      generatedAt: this.now().toISOString(),
      total: Number(totalRow.total),
      byCondition,
      bySource,
      purchases: purchaseRows.map(asSimulatedPurchaseDto),
    };
  }

  saveProgress(
    sessionId: string,
    rawInput: SaveProgressRequest,
  ): SessionProgressDto {
    const input = saveProgressRequestSchema.parse(rawInput);
    const payload = {
      ...(input.responses ? { responses: input.responses } : {}),
      ...(input.recommendation ? { recommendation: input.recommendation } : {}),
    };
    const payloadHash = createHash("sha256")
      .update(canonicalJson(payload), "utf8")
      .digest("hex");

    const replayed = inTransaction(this.db, () => {
      const session = this.requireActiveSessionRow(sessionId);
      const timestamp = this.now().toISOString();
      const previous = this.db
        .prepare(
          `SELECT payload_hash
           FROM progress_request_keys
           WHERE session_id = ? AND idempotency_key = ?`,
        )
        .get(sessionId, input.idempotencyKey) as
        | { payload_hash: string }
        | undefined;

      if (previous) {
        if (previous.payload_hash !== payloadHash) {
          throw new PilotDomainError(
            "PROGRESS_REQUEST_CONFLICT",
            "La clave de guardado ya se usó con información diferente.",
            409,
          );
        }
        return true;
      }

      if (input.responses) {
        const current = this.getResponses(sessionId) ?? { schemaVersion: "1.0.0" };
        const responsePatch =
          input.responses.hasCurrentIphone === false
            ? {
                ...input.responses,
                currentModel: undefined,
                currentStorageGb: undefined,
                physicalCondition: undefined,
                batteryDeclared: undefined,
                declaredProblems: [],
                deviceOperation: undefined,
                generalCondition: undefined,
              }
            : input.responses;
        const merged = progressResponsesSchema.parse({
          ...current,
          ...responsePatch,
        });
        const responsesChanged = canonicalJson(current) !== canonicalJson(merged);
        this.upsertResponses(sessionId, merged, timestamp);

        // A saved recommendation belongs to an exact set of answers. Editing
        // those answers requires a fresh server-side evaluation before the
        // session can be finalized.
        if (responsesChanged && !input.recommendation) {
          this.db
            .prepare("DELETE FROM recommendations WHERE session_id = ?")
            .run(sessionId);
        }
      }

      if (input.recommendation) {
        this.upsertRecommendation(sessionId, input.recommendation, timestamp);
        this.insertEvent(
          sessionId,
          "RECOMMENDATION_GENERATED",
          "RESULT",
          { primaryRoute: input.recommendation.primaryRoute },
          `${input.idempotencyKey}:recommendation`,
          timestamp,
        );
      }

      this.db
        .prepare(
          `UPDATE sessions
           SET state = 'in_progress', updated_at = ?
           WHERE id = ? AND state IN ('started', 'in_progress')`,
        )
        .run(timestamp, session.id);

      this.db
        .prepare(
          `INSERT INTO progress_request_keys (
             session_id, idempotency_key, payload_hash, created_at
           ) VALUES (?, ?, ?, ?)`,
        )
        .run(sessionId, input.idempotencyKey, payloadHash, timestamp);
      return false;
    });

    if (replayed) return this.requireSessionProgress(sessionId);
    return this.requireSessionProgress(sessionId);
  }

  recordEvent(
    sessionId: string,
    rawInput: RecordEventRequest,
  ): { event: SessionEventDto; created: boolean } {
    const input = recordEventRequestSchema.parse(rawInput);

    return inTransaction(this.db, () => {
      const session = this.getSessionRow(sessionId);
      if (!session) {
        throw new PilotDomainError(
          "SESSION_NOT_FOUND",
          "No se encontró la sesión solicitada.",
          404,
        );
      }
      if (session.state === "error") {
        throw new PilotDomainError(
          "SESSION_NOT_ACTIVE",
          "La sesión cerrada por error no admite eventos nuevos.",
          409,
        );
      }

      if (session.modality === "pilot" && session.notice_acknowledged !== 1) {
        throw new PilotDomainError(
          "NOTICE_ACKNOWLEDGEMENT_REQUIRED",
          "Confirma nuevamente el aviso académico antes de finalizar este recorrido.",
          409,
        );
      }
      if (
        session.state === "completed" &&
        !["RESULT_VIEWED", "WHATSAPP_PREPARED", "WHATSAPP_OPENED"].includes(
          input.type,
        )
      ) {
        throw new PilotDomainError(
          "SESSION_NOT_ACTIVE",
          "La sesión finalizada solo admite eventos de resultado o WhatsApp.",
          409,
        );
      }

      const previous = this.getEventByIdempotencyKey(
        sessionId,
        input.idempotencyKey,
      );
      if (previous) {
        const previousData = JSON.stringify(asEventDto(previous).data);
        const requestedData = JSON.stringify(input.data);
        if (
          previous.event_type !== input.type ||
          previous.stage !== input.stage ||
          previousData !== requestedData
        ) {
          throw new PilotDomainError(
            "INVALID_EVENT",
            "La clave de idempotencia ya se usó con otro evento.",
            409,
          );
        }
        return { event: asEventDto(previous), created: false };
      }

      const timestamp = this.now().toISOString();
      const event = this.insertEvent(
        sessionId,
        input.type,
        input.stage,
        input.data,
        input.idempotencyKey,
        timestamp,
      );

      if (session.state === "started") {
        this.db
          .prepare("UPDATE sessions SET state = 'in_progress', updated_at = ? WHERE id = ?")
          .run(timestamp, sessionId);
      } else {
        this.db
          .prepare("UPDATE sessions SET updated_at = ? WHERE id = ?")
          .run(timestamp, sessionId);
      }

      return { event, created: true };
    });
  }

  finalizeSession(
    sessionId: string,
    rawInput: FinalizeSessionRequest,
  ): SessionProgressDto {
    const input = finalizeSessionRequestSchema.parse(rawInput);

    inTransaction(this.db, () => {
      const session = this.getSessionRow(sessionId);
      if (!session) {
        throw new PilotDomainError(
          "SESSION_NOT_FOUND",
          "No se encontró la sesión solicitada.",
          404,
        );
      }
      if (session.state === "completed") return;
      if (session.state === "error") {
        throw new PilotDomainError(
          "SESSION_NOT_ACTIVE",
          "La sesión cerrada por error no puede finalizarse.",
          409,
        );
      }

      const responses = this.getResponses(sessionId);
      const completeResponses = completeResponsesSchema.safeParse(responses);
      if (!completeResponses.success) {
        throw new PilotDomainError(
          "INCOMPLETE_RESPONSES",
          "Faltan respuestas obligatorias para finalizar el recorrido.",
          409,
          { cause: completeResponses.error },
        );
      }

      const recommendation = this.getRecommendation(sessionId);
      if (!recommendation) {
        throw new PilotDomainError(
          "MISSING_RECOMMENDATION",
          "La sesión aún no tiene una recomendación guardada.",
          409,
        );
      }
      const validRecommendation = recommendationInputSchema.safeParse(
        asRecommendationInput(recommendation),
      );
      if (!validRecommendation.success) {
        throw new PilotDomainError(
          "INVALID_RECOMMENDATION",
          "La recomendación guardada no contiene las cuatro rutas requeridas.",
          409,
          { cause: validRecommendation.error },
        );
      }

      if (session.modality === "pilot") {
        const events = this.getSessionEvents(sessionId);
        const requiredEvents: Array<[EventType, string]> = [
          ["SESSION_STARTED", "el inicio de la sesión"],
          ["ROUTE_SELECTED", "la selección de la necesidad"],
          ["INFORMATION_CONFIRMED", "la confirmación de la información"],
          ["RECOMMENDATION_GENERATED", "la generación de la recomendación"],
          ["RESULT_VIEWED", "la visualización del resultado"],
        ];
        const missing = requiredEvents.find(
          ([type]) => !events.some((event) => event.type === type),
        );
        if (missing) {
          throw new PilotDomainError(
            "MISSING_REQUIRED_EVENT",
            `No se registró ${missing[1]}; vuelve a la guía antes de finalizar.`,
            409,
          );
        }
        if (!hasOrderedPilotEvents(events, false)) {
          throw new PilotDomainError(
            "MISSING_REQUIRED_EVENT",
            "La secuencia técnica del recorrido está incompleta o fuera de orden.",
            409,
          );
        }
      }

      const timestamp = this.now().toISOString();
      this.insertEvent(
        sessionId,
        "SESSION_COMPLETED",
        "FINALIZATION",
        { primaryRoute: recommendation.primaryRoute },
        `${input.idempotencyKey}:session-completed`,
        timestamp,
      );
      this.db
        .prepare(
          `UPDATE sessions
           SET state = 'completed', finished_at = ?, updated_at = ?, closed_reason = NULL
           WHERE id = ? AND state IN ('started', 'in_progress')`,
        )
        .run(timestamp, timestamp, sessionId);

      if (session.participant_id !== null) {
        this.db
          .prepare("UPDATE pilot_participants SET status = 'completed' WHERE id = ?")
          .run(session.participant_id);
      }
    });

    return this.requireSessionProgress(sessionId);
  }

  getSessionEvents(sessionId: string): SessionEventDto[] {
    const rows = this.db
      .prepare(
        `SELECT id, event_type, stage, occurred_at, data_json, idempotency_key
         FROM session_events
         WHERE session_id = ?
         ORDER BY id`,
      )
      .all(sessionId) as EventRow[];
    return rows.map(asEventDto);
  }

  getPilotReport(): PilotReport {
    const generatedAt = this.now().toISOString();
    const integrityMessages = (
      this.db.prepare("PRAGMA integrity_check").all() as Array<
        Record<string, string>
      >
    ).map((row) => String(Object.values(row)[0] ?? "unknown"));
    const foreignKeyViolations = (
      this.db.prepare("PRAGMA foreign_key_check").all() as unknown[]
    ).length;
    const databaseIntegrity = {
      healthy:
        integrityMessages.length === 1 &&
        integrityMessages[0] === "ok" &&
        foreignKeyViolations === 0,
      integrityMessages,
      foreignKeyViolations,
    };
    const participants = this.db
      .prepare(
        `SELECT id, code, university, status
         FROM pilot_participants
         ORDER BY
           CASE university
             WHEN 'SERGIO_ARBOLEDA' THEN 1
             WHEN 'EAN' THEN 2
             ELSE 3
           END,
           code`,
      )
      .all() as ParticipantRow[];

    const participantReports = participants.map((participant) =>
      this.buildParticipantReport(participant),
    );
    const completed = participantReports.filter(
      (participant) => participant.sessionState === "completed",
    ).length;
    const integral = participantReports.filter((participant) => participant.integral).length;
    const distribution = {
      SERGIO_ARBOLEDA: { total: 0, completed: 0 },
      EAN: { total: 0, completed: 0 },
      SANTO_TOMAS: { total: 0, completed: 0 },
    } satisfies PilotReport["distribution"];

    for (const participant of participantReports) {
      distribution[participant.university].total += 1;
      if (participant.sessionState === "completed") {
        distribution[participant.university].completed += 1;
      }
    }

    const errorCounts = this.db
      .prepare(
        `SELECT
           SUM(CASE WHEN closed_reason = 'restarted' THEN 1 ELSE 0 END) AS controlled_restarts,
           SUM(CASE WHEN closed_reason IS NULL OR closed_reason <> 'restarted' THEN 1 ELSE 0 END) AS error_sessions
         FROM sessions
         WHERE modality = 'pilot' AND state = 'error'`,
      )
      .get() as { controlled_restarts: number | null; error_sessions: number | null };

    const completedWithIssues = participantReports.some(
      (participant) =>
        participant.sessionState === "completed" && !participant.integral,
    );
    const distributionComplete = Object.values(distribution).every(
      (university) => university.total === 3 && university.completed === 3,
    );
    const errorSessions = Number(errorCounts.error_sessions ?? 0);
    const meetsTechnicalCriteria =
      completed === 9 &&
      integral === 9 &&
      distributionComplete &&
      !completedWithIssues &&
      errorSessions === 0 &&
      databaseIntegrity.healthy;
    const verificationStatus = meetsTechnicalCriteria
      ? "meets_technical_criteria"
      : completedWithIssues || errorSessions > 0 || !databaseIntegrity.healthy
        ? "integrity_errors"
        : "pending_real_participation";

    const eligibleParticipants = participantReports.filter(
      (participant) =>
        participant.sessionId !== null &&
        participant.sessionState === "completed" &&
        participant.integral,
    );
    const eligibleSessionIds = eligibleParticipants.flatMap((participant) =>
      participant.sessionId === null ? [] : [participant.sessionId],
    );
    const linkedPurchases = (
      eligibleSessionIds.length === 0
        ? []
        : this.db
            .prepare(
              `SELECT session_id, condition_snapshot, source
               FROM simulated_purchases
               WHERE status = 'confirmed'
                 AND session_id IN (${eligibleSessionIds.map(() => "?").join(", ")})`,
            )
            .all(...eligibleSessionIds)
    ) as Array<
      Pick<SimulatedPurchaseRow, "session_id" | "condition_snapshot" | "source">
    >;
    const simulatedPurchaseSessionIds = new Set(
      linkedPurchases.flatMap((purchase) =>
        purchase.session_id === null ? [] : [purchase.session_id],
      ),
    );
    const resultViewedParticipants = eligibleParticipants.filter(
      (participant) => participant.resultViewed,
    ).length;
    const declaredBuyParticipants = eligibleParticipants.filter(
      (participant) => participant.requestedRoute === "BUY",
    ).length;
    const byCondition: PilotReport["purchaseIntent"]["byCondition"] = {
      NEW: 0,
      USED: 0,
    };
    const bySource: PilotReport["purchaseIntent"]["bySource"] = {
      PRODUCT_DETAIL: 0,
      RECOMMENDATION_PRIMARY: 0,
      RECOMMENDATION_ALTERNATIVE: 0,
    };
    const byUniversity: PilotReport["purchaseIntent"]["byUniversity"] = {
      SERGIO_ARBOLEDA: {
        sampleSize: 0,
        simulatedPurchaseParticipants: 0,
        observedIntentRate: 0,
      },
      EAN: {
        sampleSize: 0,
        simulatedPurchaseParticipants: 0,
        observedIntentRate: 0,
      },
      SANTO_TOMAS: {
        sampleSize: 0,
        simulatedPurchaseParticipants: 0,
        observedIntentRate: 0,
      },
    };

    for (const purchase of linkedPurchases) {
      byCondition[purchase.condition_snapshot] += 1;
      bySource[purchase.source] += 1;
    }
    for (const participant of eligibleParticipants) {
      const universitySummary = byUniversity[participant.university];
      universitySummary.sampleSize += 1;
      if (
        participant.sessionId !== null &&
        simulatedPurchaseSessionIds.has(participant.sessionId)
      ) {
        universitySummary.simulatedPurchaseParticipants += 1;
      }
    }
    for (const universitySummary of Object.values(byUniversity)) {
      universitySummary.observedIntentRate = percentage(
        universitySummary.simulatedPurchaseParticipants,
        universitySummary.sampleSize,
      );
    }

    const sampleSize = eligibleParticipants.length;
    const simulatedPurchaseParticipants = simulatedPurchaseSessionIds.size;
    const purchaseIntent: PilotReport["purchaseIntent"] = {
      sampleSize,
      resultViewedParticipants,
      simulatedPurchaseParticipants,
      simulatedPurchases: linkedPurchases.length,
      declaredBuyParticipants,
      considerationRate: percentage(resultViewedParticipants, sampleSize),
      observedIntentRate: percentage(simulatedPurchaseParticipants, sampleSize),
      declaredBuyRate: percentage(declaredBuyParticipants, sampleSize),
      considerationToIntentRate: percentage(
        simulatedPurchaseParticipants,
        resultViewedParticipants,
      ),
      byCondition,
      bySource,
      byUniversity,
    };

    return {
      generatedAt,
      totalCodes: participants.length,
      completed,
      pending: participants.length - completed,
      integral,
      errorSessions,
      controlledRestarts: Number(errorCounts.controlled_restarts ?? 0),
      databaseIntegrity,
      distribution,
      verificationStatus,
      meetsTechnicalCriteria,
      approvalNotice:
        "La verificación técnica no sustituye la confirmación humana de que los nueve recorridos fueron realizados por los participantes reales.",
      purchaseIntent,
      participants: participantReports,
    };
  }

  getPilotExportRecords(): PilotExportRecord[] {
    const report = this.getPilotReport();
    return report.participants.map((participant) => {
      if (!participant.sessionId) {
        return {
          ...participant,
          responses: null,
          recommendation: null,
          events: [],
        };
      }
      const progress = this.getSessionProgress(participant.sessionId);
      return {
        ...participant,
        responses: progress?.responses ?? null,
        recommendation: progress?.recommendation ?? null,
        events: this.getSessionEvents(participant.sessionId),
      };
    });
  }

  getPilotAttemptExportRecords() {
    const sessions = this.db
      .prepare(
        `${SESSION_SELECT}
         WHERE s.modality = 'pilot'
         ORDER BY s.started_at, s.id`,
      )
      .all() as SessionRow[];

    return sessions.map((session) => ({
      session: {
        ...asSessionDto(session),
        closedReason: session.closed_reason,
      },
      responses: this.getResponses(session.id),
      recommendation: this.getRecommendation(session.id),
      events: this.getSessionEvents(session.id),
    }));
  }

  exportPilotJson(): string {
    return JSON.stringify(
      {
        exportVersion: "pilot-export-v2",
        dataClassification: "restricted_pseudonymous_academic_data",
        privacyNotice:
          "Contiene códigos y respuestas seudónimas. Mantener local, con acceso restringido, y no publicar.",
        report: this.getPilotReport(),
        records: this.getPilotExportRecords(),
        attempts: this.getPilotAttemptExportRecords(),
      },
      null,
      2,
    );
  }

  exportPilotCsv(): string {
    const report = this.getPilotReport();
    const headers = [
      "codigo",
      "universidad",
      "generado_utc",
      "estado_verificacion_global",
      "completados_total",
      "integros_total",
      "pendientes_total",
      "errores_sesiones_total",
      "reinicios_total",
      "base_datos_integra",
      "violaciones_claves_foraneas",
      "estado_participante",
      "estado_sesion",
      "completado",
      "registro_integro",
      "errores_integridad",
      "duracion_segundos",
      "intentos",
      "reinicios_controlados",
      "version_app",
      "version_respuestas",
      "version_reglas",
      "version_catalogo",
      "aviso_reconocido",
      "version_aviso",
      "ruta_solicitada",
      "banda_presupuesto_cop",
      "uso_principal",
      "prioridad",
      "urgencia",
      "preferencia_condicion",
      "tiene_iphone_actual",
      "condicion_fisica",
      "operacion_dispositivo",
      "condicion_general",
      "problemas_declarados",
      "ruta_recomendada",
      "coincide_ruta_solicitada",
      "producto_recomendado",
      "precio_mostrado_cop",
      "tipo_precio",
      "requiere_revision_humana",
      "estado_comprar_nuevo",
      "estado_comprar_usado",
      "estado_reparar",
      "estado_retoma",
      "resultado_visualizado",
      "whatsapp_preparado",
      "whatsapp_abierto",
      "origen_narrativa",
      "modelo_llm",
      "modo_llm",
      "estado_llm",
      "motivo_fallback_llm",
      "version_prompt_llm",
    ];

    const rows = this.getPilotExportRecords().map((record) => {
      const alternatives = new Map(
        record.recommendation?.alternativesEvaluated.map((alternative) => [
          alternative.route,
          alternative.status,
        ]) ?? [],
      );
      const llm = record.recommendation?.llmMetadata;
      const eventTypes = new Set(record.events.map((event) => event.type));

      return [
        record.code,
        record.universityLabel,
        report.generatedAt,
        report.verificationStatus,
        report.completed,
        report.integral,
        report.pending,
        report.errorSessions,
        report.controlledRestarts,
        report.databaseIntegrity.healthy,
        report.databaseIntegrity.foreignKeyViolations,
        record.status,
        record.sessionState,
        record.sessionState === "completed",
        record.integral,
        record.integrityIssues,
        record.durationSeconds,
        record.attemptCount,
        record.controlledRestartCount,
        record.appVersion,
        record.responses?.schemaVersion,
        record.ruleVersion,
        record.catalogVersion,
        record.noticeAcknowledged,
        record.noticeVersion,
        record.responses?.routeRequested,
        budgetBand(record.responses?.budgetCop),
        record.responses?.primaryUse,
        record.responses?.priority,
        record.responses?.urgency,
        record.responses?.conditionPreference,
        record.responses?.hasCurrentIphone,
        record.responses?.physicalCondition,
        record.responses?.deviceOperation,
        record.responses?.generalCondition,
        record.responses?.declaredProblems,
        record.recommendation?.primaryRoute,
        requestedRouteMatches(
          record.responses?.routeRequested,
          record.recommendation?.primaryRoute,
        ),
        record.recommendation?.recommendedProductId,
        record.recommendation?.displayedPriceCop,
        record.recommendation?.priceType,
        record.recommendation?.requiresHumanReview,
        alternatives.get("BUY_NEW"),
        alternatives.get("BUY_USED"),
        alternatives.get("REPAIR"),
        alternatives.get("TRADE_IN"),
        record.resultViewed,
        eventTypes.has("WHATSAPP_PREPARED"),
        eventTypes.has("WHATSAPP_OPENED"),
        record.recommendation?.narrativeSource,
        llm?.model,
        llm?.mode,
        llm?.status,
        llm?.fallbackReason,
        llm?.promptVersion,
      ];
    });

    return [headers, ...rows]
      .map((row) => row.map(csvCell).join(","))
      .join("\r\n")
      .concat("\r\n");
  }

  exportPilotXlsx(): Uint8Array {
    const report = this.getPilotReport();
    return buildPilotXlsx(report, this.getPilotExportRecords());
  }

  private acknowledgePilotNotice(
    sessionId: string,
    noticeVersion: string,
    timestamp: string,
  ): void {
    const result = this.db
      .prepare(
        `UPDATE sessions
         SET notice_acknowledged = 1,
             notice_acknowledged_at = CASE
               WHEN notice_acknowledged = 1
                 AND notice_version = ?
                 AND notice_content_hash = ?
               THEN notice_acknowledged_at
               ELSE ?
             END,
             notice_version = ?,
             notice_content_hash = ?,
             updated_at = ?
         WHERE id = ? AND modality = 'pilot'`,
      )
      .run(
        noticeVersion,
        PILOT_NOTICE_CONTENT_HASH,
        timestamp,
        noticeVersion,
        PILOT_NOTICE_CONTENT_HASH,
        timestamp,
        sessionId,
      );

    if (Number(result.changes) !== 1) {
      throw new PilotDomainError(
        "DATABASE_ERROR",
        "No fue posible registrar el acuse del aviso académico.",
        500,
      );
    }
  }

  private seedPilotParticipants(): void {
    inTransaction(this.db, () => {
      const timestamp = this.now().toISOString();
      const insert = this.db.prepare(
        `INSERT OR IGNORE INTO pilot_participants
          (code, university, status, created_at)
         VALUES (?, ?, 'available', ?)`,
      );

      for (const participant of PILOT_PARTICIPANTS) {
        insert.run(participant.code, participant.university, timestamp);
      }

      const rows = this.db
        .prepare("SELECT id, code, university, status FROM pilot_participants")
        .all() as ParticipantRow[];
      for (const expected of PILOT_PARTICIPANTS) {
        const actual = rows.find((row) => row.code === expected.code);
        if (!actual || actual.university !== expected.university) {
          throw new PilotDomainError(
            "DATABASE_ERROR",
            `El código ${expected.code} no coincide con la configuración del piloto.`,
            500,
          );
        }
      }

      this.db.exec(`
        UPDATE pilot_participants
        SET status = CASE
          WHEN EXISTS (
            SELECT 1 FROM sessions
            WHERE sessions.participant_id = pilot_participants.id
              AND sessions.modality = 'pilot'
              AND sessions.state = 'completed'
          ) THEN 'completed'
          WHEN EXISTS (
            SELECT 1 FROM sessions
            WHERE sessions.participant_id = pilot_participants.id
              AND sessions.modality = 'pilot'
              AND sessions.state IN ('started', 'in_progress')
          ) THEN 'in_progress'
          ELSE 'available'
        END;
      `);
    });
  }

  private getParticipantRow(code: ParticipantCode): ParticipantRow | undefined {
    return this.db
      .prepare(
        "SELECT id, code, university, status FROM pilot_participants WHERE code = ?",
      )
      .get(code) as ParticipantRow | undefined;
  }

  private getSessionRow(sessionId: string): SessionRow | undefined {
    return this.db
      .prepare(`${SESSION_SELECT} WHERE s.id = ?`)
      .get(sessionId) as SessionRow | undefined;
  }

  private getSessionRowByClientRequestId(
    clientRequestId: string,
  ): SessionRow | undefined {
    return this.db
      .prepare(
        `${SESSION_SELECT}
         INNER JOIN session_request_keys request_key ON request_key.session_id = s.id
         WHERE request_key.request_id = ?`,
      )
      .get(clientRequestId) as SessionRow | undefined;
  }

  private insertSessionRequestKey(
    requestId: string,
    sessionId: string,
    timestamp: string,
    payloadHash: string,
  ): void {
    this.db
      .prepare(
        `INSERT INTO session_request_keys (
           request_id, session_id, created_at, payload_hash
         ) VALUES (?, ?, ?, ?)
         ON CONFLICT(request_id) DO NOTHING`,
      )
      .run(requestId, sessionId, timestamp, payloadHash);
  }

  private getSessionRequestPayloadHash(requestId: string): string | null {
    const row = this.db
      .prepare(
        "SELECT payload_hash FROM session_request_keys WHERE request_id = ?",
      )
      .get(requestId) as { payload_hash: string | null } | undefined;
    return row?.payload_hash ?? null;
  }

  private setSessionRequestPayloadHash(
    requestId: string,
    payloadHash: string,
  ): void {
    this.db
      .prepare(
        `UPDATE session_request_keys
         SET payload_hash = ?
         WHERE request_id = ? AND payload_hash IS NULL`,
      )
      .run(payloadHash, requestId);
  }

  private getPilotSessionByState(
    participantId: number,
    state: SessionState,
  ): SessionRow | undefined {
    return this.db
      .prepare(
        `${SESSION_SELECT}
         WHERE s.participant_id = ? AND s.modality = 'pilot' AND s.state = ?
         ORDER BY s.started_at DESC
         LIMIT 1`,
      )
      .get(participantId, state) as SessionRow | undefined;
  }

  private getActivePilotSession(participantId: number): SessionRow | undefined {
    return this.db
      .prepare(
        `${SESSION_SELECT}
         WHERE s.participant_id = ?
           AND s.modality = 'pilot'
           AND s.state IN ('started', 'in_progress')
         ORDER BY s.started_at DESC
         LIMIT 1`,
      )
      .get(participantId) as SessionRow | undefined;
  }

  private requireActiveSessionRow(sessionId: string): SessionRow {
    const session = this.getSessionRow(sessionId);
    if (!session) {
      throw new PilotDomainError(
        "SESSION_NOT_FOUND",
        "No se encontró la sesión solicitada.",
        404,
      );
    }
    if (!['started', 'in_progress'].includes(session.state)) {
      throw new PilotDomainError(
        "SESSION_NOT_ACTIVE",
        "La sesión ya está cerrada y no admite cambios.",
        409,
      );
    }
    return session;
  }

  private mapSessionProgress(session: SessionRow): SessionProgressDto {
    return {
      session: asSessionDto(session),
      responses: this.getResponses(session.id),
      recommendation: this.getRecommendation(session.id),
    };
  }

  private getResponses(sessionId: string): ProgressResponses | null {
    const row = this.db
      .prepare(
        `SELECT
           requested_route, device_purpose, budget_cop, primary_use, priority,
           urgency, condition_preference, has_current_iphone, current_model,
           current_storage_gb, physical_condition, battery_declared,
           declared_problems_json, device_operation, general_condition,
           schema_version
         FROM responses
         WHERE session_id = ?`,
      )
      .get(sessionId) as ResponsesRow | undefined;
    return asResponsesDto(row);
  }

  private getRecommendation(sessionId: string): RecommendationDto | null {
    const row = this.db
      .prepare(
        `SELECT
           primary_route, recommended_product_id, alternatives_evaluated_json,
           reasons_json, restrictions_json, displayed_price_cop, price_type,
           requires_human_review, rule_version, catalog_version,
           narrative_source, llm_metadata_json, generated_at
         FROM recommendations
         WHERE session_id = ?`,
      )
      .get(sessionId) as RecommendationRow | undefined;
    return asRecommendationDto(row);
  }

  private upsertResponses(
    sessionId: string,
    responses: ProgressResponses,
    timestamp: string,
  ): void {
    this.db
      .prepare(
        `INSERT INTO responses (
           session_id, requested_route, device_purpose, budget_cop, primary_use,
           priority, urgency, condition_preference, has_current_iphone,
           current_model, current_storage_gb, physical_condition,
           battery_declared, declared_problems_json, device_operation,
           general_condition, schema_version, updated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(session_id) DO UPDATE SET
           requested_route = excluded.requested_route,
           device_purpose = excluded.device_purpose,
           budget_cop = excluded.budget_cop,
           primary_use = excluded.primary_use,
           priority = excluded.priority,
           urgency = excluded.urgency,
           condition_preference = excluded.condition_preference,
           has_current_iphone = excluded.has_current_iphone,
           current_model = excluded.current_model,
           current_storage_gb = excluded.current_storage_gb,
           physical_condition = excluded.physical_condition,
           battery_declared = excluded.battery_declared,
           declared_problems_json = excluded.declared_problems_json,
           device_operation = excluded.device_operation,
           general_condition = excluded.general_condition,
           schema_version = excluded.schema_version,
           updated_at = excluded.updated_at`,
      )
      .run(
        sessionId,
        responses.routeRequested ?? null,
        responses.devicePurpose ?? null,
        responses.budgetCop ?? null,
        responses.primaryUse ?? null,
        responses.priority ?? null,
        responses.urgency ?? null,
        responses.conditionPreference ?? null,
        responses.hasCurrentIphone === undefined
          ? null
          : Number(responses.hasCurrentIphone),
        responses.currentModel ?? null,
        responses.currentStorageGb ?? null,
        responses.physicalCondition ?? null,
        responses.batteryDeclared ?? null,
        JSON.stringify(responses.declaredProblems ?? []),
        responses.deviceOperation ?? null,
        responses.generalCondition ?? null,
        responses.schemaVersion,
        timestamp,
      );
  }

  private upsertRecommendation(
    sessionId: string,
    recommendation: RecommendationInput,
    timestamp: string,
  ): void {
    this.db
      .prepare(
        `INSERT INTO recommendations (
           session_id, primary_route, recommended_product_id,
           alternatives_evaluated_json, reasons_json, restrictions_json,
           displayed_price_cop, price_type, requires_human_review,
           rule_version, catalog_version, narrative_source,
           llm_metadata_json, generated_at
         ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT(session_id) DO UPDATE SET
           primary_route = excluded.primary_route,
           recommended_product_id = excluded.recommended_product_id,
           alternatives_evaluated_json = excluded.alternatives_evaluated_json,
           reasons_json = excluded.reasons_json,
           restrictions_json = excluded.restrictions_json,
           displayed_price_cop = excluded.displayed_price_cop,
           price_type = excluded.price_type,
           requires_human_review = excluded.requires_human_review,
           rule_version = excluded.rule_version,
           catalog_version = excluded.catalog_version,
           narrative_source = excluded.narrative_source,
           llm_metadata_json = excluded.llm_metadata_json,
           generated_at = excluded.generated_at`,
      )
      .run(
        sessionId,
        recommendation.primaryRoute,
        recommendation.recommendedProductId ?? null,
        JSON.stringify(recommendation.alternativesEvaluated),
        JSON.stringify(recommendation.reasons),
        JSON.stringify(recommendation.restrictions),
        recommendation.displayedPriceCop,
        recommendation.priceType,
        Number(recommendation.requiresHumanReview),
        recommendation.ruleVersion,
        recommendation.catalogVersion,
        recommendation.narrativeSource,
        recommendation.llmMetadata === null
          ? null
          : JSON.stringify(recommendation.llmMetadata),
        timestamp,
      );
  }

  private insertEvent(
    sessionId: string,
    type: EventType,
    stage: EventStage,
    data: EventData,
    idempotencyKey: string,
    timestamp: string,
  ): SessionEventDto {
    const result = this.db
      .prepare(
        `INSERT INTO session_events (
           session_id, event_type, stage, occurred_at, data_json, idempotency_key
         ) VALUES (?, ?, ?, ?, ?, ?)
         ON CONFLICT(session_id, idempotency_key) DO NOTHING`,
      )
      .run(
        sessionId,
        type,
        stage,
        timestamp,
        JSON.stringify(eventDataSchema.parse(data)),
        idempotencyKey,
      );

    const row =
      Number(result.changes) === 1
        ? (this.db
            .prepare(
              `SELECT id, event_type, stage, occurred_at, data_json, idempotency_key
               FROM session_events WHERE id = ?`,
            )
            .get(Number(result.lastInsertRowid)) as EventRow | undefined)
        : this.getEventByIdempotencyKey(sessionId, idempotencyKey);

    if (!row) {
      throw new PilotDomainError(
        "DATABASE_ERROR",
        "No fue posible registrar el evento de sesión.",
        500,
      );
    }
    return asEventDto(row);
  }

  private getEventByIdempotencyKey(
    sessionId: string,
    idempotencyKey: string,
  ): EventRow | undefined {
    return this.db
      .prepare(
        `SELECT id, event_type, stage, occurred_at, data_json, idempotency_key
         FROM session_events
         WHERE session_id = ? AND idempotency_key = ?`,
      )
      .get(sessionId, idempotencyKey) as EventRow | undefined;
  }

  private buildParticipantReport(
    participant: ParticipantRow,
  ): PilotReportParticipant {
    const attemptStats = this.db
      .prepare(
        `SELECT
           COUNT(*) AS attempt_count,
           SUM(CASE WHEN closed_reason = 'restarted' THEN 1 ELSE 0 END)
             AS controlled_restart_count
         FROM sessions
         WHERE participant_id = ? AND modality = 'pilot'`,
      )
      .get(participant.id) as {
      attempt_count: number;
      controlled_restart_count: number | null;
    };
    const attemptCount = Number(attemptStats.attempt_count ?? 0);
    const controlledRestartCount = Number(
      attemptStats.controlled_restart_count ?? 0,
    );
    const session = this.db
      .prepare(
        `${SESSION_SELECT}
         WHERE s.participant_id = ? AND s.modality = 'pilot'
         ORDER BY
           CASE s.state
             WHEN 'completed' THEN 1
             WHEN 'in_progress' THEN 2
             WHEN 'started' THEN 3
             ELSE 4
           END,
           s.started_at DESC
         LIMIT 1`,
      )
      .get(participant.id) as SessionRow | undefined;

    if (!session) {
      return {
        ...asParticipantDto(participant),
        sessionId: null,
        sessionState: null,
        startedAt: null,
        finishedAt: null,
        durationSeconds: null,
        appVersion: null,
        attemptCount,
        controlledRestartCount,
        noticeAcknowledged: false,
        noticeAcknowledgedAt: null,
        noticeVersion: null,
        noticeContentHash: null,
        requestedRoute: null,
        primaryRoute: null,
        displayedPriceCop: null,
        priceType: null,
        ruleVersion: null,
        catalogVersion: null,
        resultViewed: false,
        integral: false,
        integrityIssues: ["SESSION_NOT_STARTED"],
      };
    }

    const progress = this.mapSessionProgress(session);
    const events = this.getSessionEvents(session.id);
    const integrity = this.checkIntegrity(progress, events);
    return {
      ...asParticipantDto(participant),
      sessionId: session.id,
      sessionState: session.state,
      startedAt: session.started_at,
      finishedAt: session.finished_at,
      durationSeconds: elapsedSeconds(session.started_at, session.finished_at),
      appVersion: session.app_version,
      attemptCount,
      controlledRestartCount,
      noticeAcknowledged: progress.session.noticeAcknowledged,
      noticeAcknowledgedAt: progress.session.noticeAcknowledgedAt,
      noticeVersion: progress.session.noticeVersion,
      noticeContentHash: progress.session.noticeContentHash,
      requestedRoute: progress.responses?.routeRequested ?? null,
      primaryRoute: progress.recommendation?.primaryRoute ?? null,
      displayedPriceCop: progress.recommendation?.displayedPriceCop ?? null,
      priceType: progress.recommendation?.priceType ?? null,
      ruleVersion: progress.recommendation?.ruleVersion ?? null,
      catalogVersion: progress.recommendation?.catalogVersion ?? null,
      resultViewed: events.some((event) => event.type === "RESULT_VIEWED"),
      integral: integrity.integral,
      integrityIssues: integrity.issues,
    };
  }

  private checkIntegrity(
    progress: SessionProgressDto,
    events: SessionEventDto[],
  ): IntegrityResult {
    const issues: string[] = [];
    if (
      !progress.session.noticeAcknowledged ||
      !progress.session.noticeAcknowledgedAt ||
      !progress.session.noticeVersion ||
      !progress.session.noticeContentHash
    ) {
      issues.push("NOTICE_NOT_ACKNOWLEDGED");
    }
    if (progress.session.state !== "completed") issues.push("SESSION_NOT_COMPLETED");
    if (!completeResponsesSchema.safeParse(progress.responses).success) {
      issues.push("RESPONSES_INCOMPLETE");
    }
    const recommendationInput = progress.recommendation
      ? asRecommendationInput(progress.recommendation)
      : null;
    if (!recommendationInputSchema.safeParse(recommendationInput).success) {
      issues.push("RECOMMENDATION_INVALID_OR_MISSING");
    }
    if (!events.some((event) => event.type === "RESULT_VIEWED")) {
      issues.push("RESULT_NOT_VIEWED");
    }
    if (!events.some((event) => event.type === "ROUTE_SELECTED")) {
      issues.push("ROUTE_SELECTION_EVENT_MISSING");
    }
    if (!events.some((event) => event.type === "INFORMATION_CONFIRMED")) {
      issues.push("INFORMATION_CONFIRMATION_EVENT_MISSING");
    }
    if (!events.some((event) => event.type === "SESSION_COMPLETED")) {
      issues.push("COMPLETION_EVENT_MISSING");
    }
    if (
      progress.session.state === "completed" &&
      !hasOrderedPilotEvents(events, true)
    ) {
      issues.push("EVENT_SEQUENCE_INVALID");
    }
    return { integral: issues.length === 0, issues };
  }
}

export function createPilotRepository(
  configuredPath?: string,
  now?: () => Date,
  createId?: () => string,
  options?: { readOnly?: boolean },
): PilotRepository {
  return new PilotRepository(configuredPath, now, createId, options);
}

export function createReadOnlyPilotRepository(
  configuredPath?: string,
): PilotRepository {
  return new PilotRepository(configuredPath, undefined, undefined, {
    readOnly: true,
  });
}
