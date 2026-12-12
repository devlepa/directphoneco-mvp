export type CustomerObjective = "BUY" | "REPAIR" | "TRADE_IN" | "UNSURE";

export type ConditionPreference = "NEW" | "USED" | "EITHER";

export type PrimaryUse =
  | "BASIC"
  | "STUDY"
  | "WORK"
  | "CAMERA"
  | "GAMING"
  | "OTHER";

export type CustomerPriority =
  | "PRICE"
  | "WARRANTY"
  | "PERFORMANCE"
  | "CAMERA"
  | "LONGEVITY";

export type CustomerUrgency =
  | "TODAY"
  | "THIS_WEEK"
  | "THIS_MONTH"
  | "EXPLORING";

export type CustomerProfile = {
  sessionId: string;
  objective: CustomerObjective;
  budgetCop: number;
  primaryUse: PrimaryUse;
  conditionPreference: ConditionPreference;
  /** A soft preference coming from a catalog detail page, never a constraint. */
  preferredProductId?: string;
  priority: CustomerPriority;
  urgency: CustomerUrgency;
};
