import type {
  EventData,
  EventStage,
  EventType,
  ParticipantCode,
  ParticipantStatus,
  ProgressResponses,
  PurchaseSource,
  RecommendationInput,
  SessionModality,
  SessionState,
  University,
} from "./schemas";

export const UNIVERSITY_LABELS: Record<University, string> = {
  SERGIO_ARBOLEDA: "Universidad Sergio Arboleda",
  EAN: "Universidad EAN",
  SANTO_TOMAS: "Universidad Santo Tomás",
};

export type PilotParticipantDto = {
  code: ParticipantCode;
  university: University;
  universityLabel: string;
  status: ParticipantStatus;
};

export type SessionDto = {
  id: string;
  modality: SessionModality;
  state: SessionState;
  participant: PilotParticipantDto | null;
  startedAt: string;
  finishedAt: string | null;
  updatedAt: string;
  appVersion: string;
  noticeAcknowledged: boolean;
  noticeAcknowledgedAt: string | null;
  noticeVersion: string | null;
  noticeContentHash: string | null;
};

export type RecommendationDto = RecommendationInput & {
  generatedAt: string;
};

export type SessionProgressDto = {
  session: SessionDto;
  responses: ProgressResponses | null;
  recommendation: RecommendationDto | null;
};

export type CreatedSessionDto = SessionProgressDto & {
  resumed: boolean;
};

export type SimulatedPurchaseDto = {
  id: string;
  sessionId: string | null;
  productId: string;
  productName: string;
  storageGb: number;
  condition: "NEW" | "USED";
  priceCop: number;
  catalogVersion: string;
  source: PurchaseSource;
  status: "confirmed";
  createdAt: string;
};

export type SimulatedPurchaseReport = {
  generatedAt: string;
  total: number;
  byCondition: Record<SimulatedPurchaseDto["condition"], number>;
  bySource: Record<PurchaseSource, number>;
  purchases: SimulatedPurchaseDto[];
};

export type CommerceAnalyticsReport = {
  generatedAt: string;
  firstSeenAt: string | null;
  uniqueVisitors: number;
  visits: number;
  pageViews: number;
  purchaseIntentVisitors: number;
  purchaseIntentEvents: number;
  confirmedPurchaseVisitors: number;
  confirmedPurchases: number;
  attributedConfirmedPurchases: number;
  unattributedConfirmedPurchases: number;
  intentRate: number;
  conversionRate: number;
  intentToConfirmationRate: number;
  marketingFunnel: {
    tofuVisitors: number;
    mofuVisitors: number;
    bofuVisitors: number;
    tofuToMofuRate: number;
    mofuToBofuRate: number;
    tofuToBofuRate: number;
  };
};

export type SessionEventDto = {
  id: number;
  type: EventType;
  stage: EventStage;
  occurredAt: string;
  data: EventData;
};

export type IntegrityResult = {
  integral: boolean;
  issues: string[];
};

export type PilotReportParticipant = PilotParticipantDto & {
  sessionId: string | null;
  sessionState: SessionState | null;
  startedAt: string | null;
  finishedAt: string | null;
  durationSeconds: number | null;
  appVersion: string | null;
  attemptCount: number;
  controlledRestartCount: number;
  noticeAcknowledged: boolean;
  noticeAcknowledgedAt: string | null;
  noticeVersion: string | null;
  noticeContentHash: string | null;
  requestedRoute: string | null;
  primaryRoute: string | null;
  displayedPriceCop: number | null;
  priceType: string | null;
  ruleVersion: string | null;
  catalogVersion: string | null;
  resultViewed: boolean;
  integral: boolean;
  integrityIssues: string[];
};

export type PilotReport = {
  generatedAt: string;
  totalCodes: number;
  completed: number;
  pending: number;
  integral: number;
  errorSessions: number;
  controlledRestarts: number;
  databaseIntegrity: {
    healthy: boolean;
    integrityMessages: string[];
    foreignKeyViolations: number;
  };
  distribution: Record<University, { total: number; completed: number }>;
  verificationStatus:
    | "pending_real_participation"
    | "integrity_errors"
    | "meets_technical_criteria";
  meetsTechnicalCriteria: boolean;
  approvalNotice: string;
  purchaseIntent: {
    sampleSize: number;
    resultViewedParticipants: number;
    simulatedPurchaseParticipants: number;
    simulatedPurchases: number;
    declaredBuyParticipants: number;
    considerationRate: number;
    observedIntentRate: number;
    declaredBuyRate: number;
    considerationToIntentRate: number;
    byCondition: Record<SimulatedPurchaseDto["condition"], number>;
    bySource: Record<PurchaseSource, number>;
    byUniversity: Record<
      University,
      {
        sampleSize: number;
        simulatedPurchaseParticipants: number;
        observedIntentRate: number;
      }
    >;
  };
  participants: PilotReportParticipant[];
};

export type PilotExportRecord = PilotReportParticipant & {
  responses: ProgressResponses | null;
  recommendation: RecommendationDto | null;
  events: SessionEventDto[];
};
