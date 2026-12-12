import "server-only";
import { PilotRepository } from "./repository";

const repositorySymbol = Symbol.for("directphone.pilot.repository");
const repositoryVersionSymbol = Symbol.for(
  "directphone.pilot.repository.runtime-version",
);
const REPOSITORY_RUNTIME_VERSION = 4;

type PilotGlobal = typeof globalThis & {
  [repositorySymbol]?: PilotRepository;
  [repositoryVersionSymbol]?: number;
};

export function getPilotRepository(): PilotRepository {
  const pilotGlobal = globalThis as PilotGlobal;
  if (
    !pilotGlobal[repositorySymbol] ||
    pilotGlobal[repositoryVersionSymbol] !== REPOSITORY_RUNTIME_VERSION
  ) {
    pilotGlobal[repositorySymbol]?.close();
    pilotGlobal[repositorySymbol] = new PilotRepository();
    pilotGlobal[repositoryVersionSymbol] = REPOSITORY_RUNTIME_VERSION;
  }
  return pilotGlobal[repositorySymbol];
}

export { PilotDomainError, isPilotDomainError } from "./errors";
export {
  createSimulatedPurchaseRequestSchema,
  createSessionRequestSchema,
  finalizeSessionRequestSchema,
  recordCommerceEventRequestSchema,
  recordEventRequestSchema,
  saveProgressRequestSchema,
  saveResponsesRequestSchema,
} from "./schemas";
export type {
  CommerceAnalyticsReport,
  CreatedSessionDto,
  PilotParticipantDto,
  PilotReport,
  SessionProgressDto,
  SimulatedPurchaseDto,
  SimulatedPurchaseReport,
} from "./types";
