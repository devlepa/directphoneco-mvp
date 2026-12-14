import assert from "node:assert/strict";
import test from "node:test";
import {
  deviceRequirements,
  formatBudgetInput,
  parseBudgetInput,
  requiresCurrentIphone,
} from "./advisor-form-state";

test("formatea y convierte presupuesto COP sin perder el entero", () => {
  assert.equal(formatBudgetInput("2000000"), "2.000.000");
  assert.equal(formatBudgetInput("2.000.000"), "2.000.000");
  assert.equal(parseBudgetInput("$2.000.000"), 2_000_000);
  assert.equal(parseBudgetInput(""), 0);
});

test("adapta datos requeridos según objetivo y propiedad del iPhone", () => {
  assert.deepEqual(deviceRequirements("BUY", false), {
    modelAndStorage: false,
    state: false,
    failures: false,
  });
  assert.deepEqual(deviceRequirements("BUY", true), {
    modelAndStorage: true,
    state: false,
    failures: false,
  });
  assert.deepEqual(deviceRequirements("REPAIR", true), {
    modelAndStorage: true,
    state: true,
    failures: true,
  });
  assert.deepEqual(deviceRequirements("TRADE_IN", true), {
    modelAndStorage: true,
    state: true,
    failures: false,
  });
  assert.equal(requiresCurrentIphone("REPAIR"), true);
  assert.equal(requiresCurrentIphone("TRADE_IN"), true);
  assert.equal(requiresCurrentIphone("UNSURE"), false);
});
