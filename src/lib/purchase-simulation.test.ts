import assert from "node:assert/strict";
import test from "node:test";
import {
  additionalBudgetCop,
  canSimulatePurchase,
  requiresBudgetConfirmation,
} from "./purchase-simulation";

test("separa elegibilidad económica de la intención de simulación", () => {
  const reference = {
    priceCop: 2_800_000,
    availability: "ILLUSTRATIVE" as const,
  };

  assert.equal(
    canSimulatePurchase("not_eligible", reference, 2_800_000, 2_000_000),
    true,
  );
  assert.equal(
    canSimulatePurchase("not_eligible", reference, 2_800_000, 3_000_000),
    false,
  );
  assert.equal(
    canSimulatePurchase("not_evaluable", reference, 2_800_000, 2_000_000),
    false,
  );
  assert.equal(
    canSimulatePurchase("recommendable", reference, 2_800_000, 2_000_000),
    true,
  );
});

test("calcula el aporte adicional requerido sin modificar la elegibilidad", () => {
  assert.equal(additionalBudgetCop(2_800_000, 2_000_000), 800_000);
  assert.equal(additionalBudgetCop(2_800_000, 3_000_000), 0);
  assert.equal(requiresBudgetConfirmation(2_800_000, 2_000_000), true);
  assert.equal(requiresBudgetConfirmation(2_800_000, 3_000_000), false);
});
