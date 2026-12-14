export type PurchaseSimulationStatus =
  | "recommendable"
  | "conditioned"
  | "not_evaluable"
  | "not_eligible";

type CommercialReference = {
  priceCop: number;
  availability: "AVAILABLE" | "ILLUSTRATIVE" | "UNAVAILABLE" | "UNKNOWN";
};

export function additionalBudgetCop(
  priceCop: number,
  budgetCop?: number,
): number {
  if (budgetCop === undefined || priceCop <= budgetCop) return 0;
  return priceCop - budgetCop;
}

export function requiresBudgetConfirmation(
  priceCop: number,
  budgetCop?: number,
): boolean {
  return additionalBudgetCop(priceCop, budgetCop) > 0;
}

export function canSimulatePurchase(
  status: PurchaseSimulationStatus,
  reference: CommercialReference | undefined,
  priceCop: number | null,
  budgetCop?: number,
): boolean {
  if (
    !reference ||
    priceCop === null ||
    reference.priceCop !== priceCop ||
    reference.availability === "UNAVAILABLE"
  ) {
    return false;
  }

  if (status === "recommendable" || status === "conditioned") return true;
  if (status === "not_eligible") {
    return requiresBudgetConfirmation(priceCop, budgetCop);
  }
  return false;
}
