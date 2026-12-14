export type PilotErrorCode =
  | "PARTICIPANT_NOT_FOUND"
  | "PARTICIPANT_ALREADY_COMPLETED"
  | "SESSION_NOT_FOUND"
  | "SESSION_NOT_ACTIVE"
  | "SESSION_REQUEST_CONFLICT"
  | "PROGRESS_REQUEST_CONFLICT"
  | "NOTICE_ACKNOWLEDGEMENT_REQUIRED"
  | "INCOMPLETE_RESPONSES"
  | "MISSING_RECOMMENDATION"
  | "INVALID_RECOMMENDATION"
  | "MISSING_REQUIRED_EVENT"
  | "INVALID_EVENT"
  | "PRODUCT_NOT_FOUND"
  | "PURCHASE_NOT_ALLOWED"
  | "PURCHASE_BUDGET_CONFIRMATION_REQUIRED"
  | "PURCHASE_REQUEST_CONFLICT"
  | "ANALYTICS_EVENT_CONFLICT"
  | "ANALYTICS_VISIT_CONFLICT"
  | "DATABASE_ERROR";

export class PilotDomainError extends Error {
  constructor(
    public readonly code: PilotErrorCode,
    message: string,
    public readonly status: number = 400,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = "PilotDomainError";
  }
}

export function isPilotDomainError(error: unknown): error is PilotDomainError {
  return error instanceof PilotDomainError;
}
