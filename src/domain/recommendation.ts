export const RECOMMENDATION_ROUTES = [
  "BUY_NEW",
  "BUY_USED",
  "REPAIR",
  "TRADE_IN",
] as const;

export type RecommendationRoute = (typeof RECOMMENDATION_ROUTES)[number];

export type RecommendationStatus =
  | "RECOMMENDED"
  | "CONDITIONAL"
  | "NOT_ELIGIBLE"
  | "NOT_EVALUABLE";

export type RecommendationPriceType = "CATALOG" | "ESTIMATE" | "PENDING";

export type RouteComparison<Route extends RecommendationRoute = RecommendationRoute> = {
  route: Route;
  status: RecommendationStatus;
  /** null means the available evidence is insufficient to decide eligibility. */
  eligible: boolean | null;
  score: number;
  productId?: string;
  model?: string;
  priceCop: number | null;
  priceType: RecommendationPriceType;
  advantages: string[];
  disadvantages: string[];
  reasons: string[];
  restrictions: string[];
  risks: string[];
  pendingData: string[];
  requiresHumanReview: boolean;
};

export type RecommendationComparisons = [
  RouteComparison<"BUY_NEW">,
  RouteComparison<"BUY_USED">,
  RouteComparison<"REPAIR">,
  RouteComparison<"TRADE_IN">,
];

export type Recommendation = {
  requestedRoute: RecommendationRoute | null;
  primaryRoute: RecommendationRoute;
  /** Deterministic best-to-worst order used to present and audit the four routes. */
  priorityOrder: RecommendationRoute[];
  explanation: string;
  factors: string[];
  comparisons: RecommendationComparisons;
  rulesVersion: string;
  catalogVersion: string;
};
