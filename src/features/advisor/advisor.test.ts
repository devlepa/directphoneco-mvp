import assert from "node:assert/strict";
import test from "node:test";
import type { CustomerProfile } from "@/domain/customer-profile";
import { isStrictIPhoneUpgrade } from "@/domain/iphone-model";
import type { Product } from "@/domain/product";
import {
  RECOMMENDATION_ROUTES,
  type RecommendationRoute,
} from "@/domain/recommendation";
import type { AdvisorCatalogs, AdvisorInput } from "./advisor.types";
import { advisorCatalogs } from "./advisor.catalogs";
import { advisorInputSchema, productSchema } from "./advisor.schema";
import { generateRecommendation } from "./advisor.service";

function usedProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: "used-13",
    sku: "DP-13-128",
    model: "iPhone 13",
    generation: 13,
    storageGb: 128,
    condition: "USED",
    range: "LOW",
    priceCop: 1_100_000,
    priceValidated: true,
    catalogApproved: true,
    availability: "ILLUSTRATIVE",
    comparisonUnits: 2,
    warrantyMonths: 3,
    warrantyStatus: "PROJECTED",
    grade: "AB+",
    batteryHealth: null,
    batteryStatus: "NOT_AVAILABLE",
    technicalStatus: "PENDING",
    imeiStatus: "PENDING",
    componentsStatus: "PENDING",
    cameraMegapixels: 12,
    displayRefreshHz: 60,
    source: { label: "Catálogo definitivo" },
    ...overrides,
  };
}

function newProduct(overrides: Partial<Product> = {}): Product {
  return {
    id: "new-16",
    model: "iPhone 16",
    generation: 16,
    storageGb: 128,
    condition: "NEW",
    range: "MEDIUM",
    priceCop: 2_800_000,
    priceValidated: true,
    catalogApproved: true,
    availability: "AVAILABLE",
    warrantyMonths: 12,
    warrantyStatus: "CONFIRMED",
    technicalStatus: "VERIFIED",
    imeiStatus: "VERIFIED",
    componentsStatus: "VERIFIED",
    cameraMegapixels: 48,
    displayRefreshHz: 60,
    source: { label: "Oferta validada" },
    ...overrides,
  };
}

const catalogs: AdvisorCatalogs = {
  catalogVersion: "catalog-test-v1",
  usedProducts: [usedProduct()],
  newProducts: [newProduct()],
  repairOptions: [
    {
      id: "repair-battery",
      label: "Cambio de batería",
      failureCategory: "BATTERY",
      estimatedCostCop: 220_000,
      priceValidated: true,
      catalogApproved: true,
      requiresDiagnosis: true,
      source: { label: "Tabla de reparación" },
    },
  ],
  tradeInValues: [
    {
      id: "trade-12-128",
      model: "iPhone 12",
      storageGb: 128,
      estimatedValueCop: 800_000,
      priceValidated: true,
      catalogApproved: true,
      requiresInspection: true,
      eligibleFunctionalities: ["FUNCTIONAL", "PARTIAL"],
      eligibleOverallConditions: ["GOOD", "FAIR"],
      source: { label: "Tabla de retoma" },
    },
  ],
};

function profile(overrides: Partial<CustomerProfile> = {}): CustomerProfile {
  return {
    sessionId: "session-test-001",
    objective: "BUY",
    budgetCop: 2_000_000,
    primaryUse: "STUDY",
    conditionPreference: "EITHER",
    priority: "PRICE",
    urgency: "THIS_MONTH",
    ...overrides,
  };
}

const currentDevice: NonNullable<AdvisorInput["currentDevice"]> = {
  model: "iPhone 12",
  storageGb: 128,
  batteryHealth: 82,
  screenCondition: "GOOD",
  cameraCondition: "GOOD",
  bodyCondition: "WORN",
  knownFailures: ["BATTERY"],
  previousRepairs: false,
  functionality: "FUNCTIONAL",
  overallCondition: "FAIR",
  requiresTechnicalInspection: true,
};

const iPhone16BatteryDevice: NonNullable<AdvisorInput["currentDevice"]> = {
  ...currentDevice,
  model: "iPhone 16",
  storageGb: 128,
  batteryHealth: 78,
  knownFailures: ["BATTERY"],
  screenCondition: "GOOD",
  cameraCondition: "GOOD",
  bodyCondition: "GOOD",
  functionality: "FUNCTIONAL",
  overallCondition: "FAIR",
};

function comparison(
  result: ReturnType<typeof generateRecommendation>,
  route: RecommendationRoute,
) {
  return result.comparisons.find((item) => item.route === route)!;
}

test("RF-16: devuelve exactamente las cuatro rutas en orden estable", () => {
  const result = generateRecommendation({ profile: profile() }, catalogs);

  assert.equal(result.comparisons.length, 4);
  assert.deepEqual(
    result.comparisons.map((item) => item.route),
    RECOMMENDATION_ROUTES,
  );
  assert.deepEqual(result.priorityOrder, [
    "BUY_USED",
    "REPAIR",
    "TRADE_IN",
    "BUY_NEW",
  ]);
});

test("RF-16: elige un usado aprobado compatible con el presupuesto", () => {
  const result = generateRecommendation({ profile: profile() }, catalogs);
  const used = comparison(result, "BUY_USED");

  assert.equal(result.primaryRoute, "BUY_USED");
  assert.equal(used.productId, "used-13");
  assert.equal(used.priceCop, 1_100_000);
  assert.equal(used.priceType, "CATALOG");
  assert.equal(used.status, "CONDITIONAL");
});

test("usuarios Android o de primer iPhone pueden comparar compras sin equipo anterior", () => {
  const result = generateRecommendation(
    {
      profile: profile({
        objective: "BUY",
        budgetCop: 3_000_000,
        conditionPreference: "NEW",
      }),
    },
    catalogs,
  );

  assert.equal(comparison(result, "BUY_NEW").status, "RECOMMENDED");
  assert.equal(comparison(result, "BUY_USED").status, "CONDITIONAL");
  assert.equal(comparison(result, "REPAIR").status, "NOT_EVALUABLE");
  assert.equal(comparison(result, "TRADE_IN").status, "NOT_EVALUABLE");
});

test("omitir el equipo actual mantiene las compras evaluables y las rutas actuales pendientes", () => {
  const parsed = advisorInputSchema.safeParse({
    profile: profile({ objective: "UNSURE" }),
  });

  test("reparación y retoma sin iPhone actual quedan inválidas en el contrato", () => {
    for (const objective of ["REPAIR", "TRADE_IN"] as const) {
      const result = advisorInputSchema.safeParse({
        profile: profile({ objective }),
      });
      assert.equal(result.success, false);
    }
  });

  test("comprador que ya posee iPhone conserva comparación con jerarquía", () => {
    const result = generateRecommendation(
      {
        profile: profile({
          objective: "BUY",
          budgetCop: 3_000_000,
        }),
        currentDevice,
      },
      catalogs,
    );

    assert.equal(comparison(result, "BUY_NEW").status, "RECOMMENDED");
    assert.equal(comparison(result, "BUY_USED").status, "CONDITIONAL");
  });
  assert.equal(parsed.success, true);
  if (!parsed.success) return;

  const result = generateRecommendation(parsed.data, catalogs);
  assert.ok(
    ["BUY_NEW", "BUY_USED"].every(
      (route) =>
        comparison(result, route as "BUY_NEW" | "BUY_USED").status !==
        "NOT_EVALUABLE",
    ),
  );
  assert.equal(comparison(result, "REPAIR").status, "NOT_EVALUABLE");
  assert.equal(comparison(result, "TRADE_IN").status, "NOT_EVALUABLE");
});

test("RF-16: prioriza nuevo con garantía cuando existe oferta validada", () => {
  const result = generateRecommendation(
    {
      profile: profile({
        budgetCop: 3_000_000,
        conditionPreference: "NEW",
        priority: "WARRANTY",
      }),
    },
    catalogs,
  );

  assert.equal(result.requestedRoute, "BUY_NEW");
  assert.equal(result.primaryRoute, "BUY_NEW");
  assert.equal(comparison(result, "BUY_NEW").status, "RECOMMENDED");
});

test("RF-16: reparación usa únicamente una tarifa aprobada y exige diagnóstico", () => {
  const result = generateRecommendation(
    {
      profile: profile({ objective: "REPAIR", budgetCop: 700_000 }),
      currentDevice,
    },
    catalogs,
  );
  const repair = comparison(result, "REPAIR");

  assert.equal(result.primaryRoute, "REPAIR");
  assert.equal(repair.status, "CONDITIONAL");
  assert.equal(repair.priceCop, 220_000);
  assert.equal(repair.priceType, "ESTIMATE");
  assert.equal(repair.requiresHumanReview, true);
});

test("RF-16: reparación sin tarifa legítima conserva precio pendiente", () => {
  const result = generateRecommendation(
    {
      profile: profile({ objective: "REPAIR" }),
      currentDevice: { ...currentDevice, knownFailures: ["SCREEN"] },
    },
    { ...catalogs, repairOptions: [] },
  );
  const repair = comparison(result, "REPAIR");

  assert.equal(repair.status, "NOT_EVALUABLE");
  assert.equal(repair.priceCop, null);
  assert.equal(repair.priceType, "PENDING");
  assert.ok(repair.pendingData.some((item) => item.includes("SCREEN")));
});

test("RF-16: retoma conserva el valor fuente y calcula la diferencia del reemplazo", () => {
  const result = generateRecommendation(
    {
      profile: profile({
        objective: "TRADE_IN",
        budgetCop: 500_000,
        conditionPreference: "NEW",
      }),
      currentDevice,
    },
    catalogs,
  );
  const tradeIn = comparison(result, "TRADE_IN");

  assert.equal(result.primaryRoute, "TRADE_IN");
  assert.equal(tradeIn.productId, "used-13");
  assert.equal(tradeIn.model, "iPhone 13");
  assert.equal(tradeIn.priceCop, 300_000);
  assert.equal(tradeIn.priceType, "ESTIMATE");
  assert.equal(tradeIn.requiresHumanReview, true);
  assert.ok(
    tradeIn.reasons.some(
      (reason) => reason.includes("800.000") && reason.includes("300.000"),
    ),
  );
});

test("RF-16: retoma no genera devolución cuando el equipo entregado vale más", () => {
  const result = generateRecommendation(
    {
      profile: profile({
        objective: "TRADE_IN",
        budgetCop: 500_000,
        conditionPreference: "USED",
      }),
      currentDevice,
    },
    {
      ...catalogs,
      newProducts: [],
      tradeInValues: catalogs.tradeInValues!.map((value) => ({
        ...value,
        estimatedValueCop: 1_500_000,
      })),
    },
  );
  const tradeIn = comparison(result, "TRADE_IN");

  assert.equal(tradeIn.productId, "used-13");
  assert.equal(tradeIn.status, "NOT_ELIGIBLE");
  assert.equal(tradeIn.eligible, false);
  assert.equal(tradeIn.priceCop, 0);
  assert.ok(
    tradeIn.reasons.some((reason) => reason.includes("400.000")),
  );
  assert.ok(
    tradeIn.reasons.some((reason) => reason.includes("saldos a favor")),
  );
  assert.ok(
    tradeIn.restrictions.some((restriction) =>
      restriction.includes("saldo a favor"),
    ),
  );
});

test("RF-16: retoma sin equipo actual no es evaluable", () => {
  const result = generateRecommendation(
    { profile: profile({ objective: "UNSURE" }) },
    catalogs,
  );
  const tradeIn = comparison(result, "TRADE_IN");

  assert.equal(tradeIn.status, "NOT_EVALUABLE");
  assert.equal(tradeIn.eligible, null);
  assert.equal(tradeIn.priceCop, null);
});

test("RF-16: un usuario indeciso recibe la ruta con evidencia más fuerte", () => {
  const result = generateRecommendation(
    {
      profile: profile({
        objective: "UNSURE",
        budgetCop: 3_000_000,
        conditionPreference: "EITHER",
      }),
    },
    catalogs,
  );

  assert.equal(result.requestedRoute, null);
  assert.equal(result.primaryRoute, "BUY_NEW");
});

test("RF-16: la preferencia por nuevo no oculta la comparación usada", () => {
  const result = generateRecommendation(
    {
      profile: profile({
        conditionPreference: "NEW",
        preferredProductId: "used-13",
      }),
    },
    catalogs,
  );
  const used = comparison(result, "BUY_USED");

  assert.equal(used.status, "CONDITIONAL");
  assert.equal(used.eligible, true);
  assert.equal(used.productId, "used-13");
});

test("RF-16: ausencia de usado aprobado produce ruta pendiente, no producto ficticio", () => {
  const result = generateRecommendation(
    { profile: profile({ conditionPreference: "USED" }) },
    {
      ...catalogs,
      usedProducts: [usedProduct({ catalogApproved: false, priceCop: 100_000 })],
    },
  );
  const used = comparison(result, "BUY_USED");

  assert.equal(used.status, "NOT_EVALUABLE");
  assert.equal(used.priceCop, null);
  assert.equal(used.productId, undefined);
});

test("RF-16: una preferencia de ficha no salta el presupuesto", () => {
  const result = generateRecommendation(
    {
      profile: profile({ preferredProductId: "used-preferred-expensive" }),
    },
    {
      ...catalogs,
      newProducts: [],
      usedProducts: [
        usedProduct({ id: "used-in-budget", priceCop: 1_500_000 }),
        usedProduct({
          id: "used-preferred-expensive",
          model: "iPhone 15 Pro Max",
          priceCop: 3_050_000,
          range: "MEDIUM",
        }),
      ],
    },
  );

  assert.equal(comparison(result, "BUY_USED").productId, "used-in-budget");
});

test("RF-16: una ruta solicitada sobre presupuesto no vence una alternativa compatible", () => {
  const result = generateRecommendation(
    {
      profile: profile({
        budgetCop: 2_000_000,
        conditionPreference: "NEW",
        preferredProductId: "new-16",
      }),
    },
    catalogs,
  );

  assert.equal(result.requestedRoute, "BUY_NEW");
  assert.equal(comparison(result, "BUY_NEW").status, "NOT_ELIGIBLE");
  assert.equal(comparison(result, "BUY_NEW").eligible, false);
  assert.ok(
    comparison(result, "BUY_NEW").restrictions.some(
      (item) => item.includes("aporte"),
    ),
  );
  assert.ok(
    comparison(result, "BUY_NEW").reasons.some(
      (item) => item.includes("supera"),
    ),
  );
  assert.equal(result.primaryRoute, "BUY_USED");
});

test("RF-16: una compra sin referencias dentro del presupuesto queda descartada", () => {
  const result = generateRecommendation(
    {
      profile: profile({ budgetCop: 900_000, conditionPreference: "USED" }),
    },
    { ...catalogs, newProducts: [] },
  );
  const used = comparison(result, "BUY_USED");

  assert.equal(used.status, "NOT_ELIGIBLE");
  assert.equal(used.eligible, false);
  assert.equal(used.productId, "used-13");
  assert.equal(used.priceCop, 1_100_000);
  assert.ok(used.reasons.some((item) => item.includes("supera el presupuesto")));
  assert.ok(
    used.restrictions.some(
      (item) => item.includes("$ 200.000") && item.includes("adicionales"),
    ),
  );
});

test("RF-16: desempata candidatos de forma estable por precio e ID", () => {
  const firstCatalog: AdvisorCatalogs = {
    ...catalogs,
    newProducts: [],
    usedProducts: [
      usedProduct({ id: "b", priceCop: 1_200_000 }),
      usedProduct({ id: "a", priceCop: 1_200_000 }),
    ],
  };
  const secondCatalog = {
    ...firstCatalog,
    usedProducts: [...firstCatalog.usedProducts].reverse(),
  };

  assert.equal(
    comparison(generateRecommendation({ profile: profile() }, firstCatalog), "BUY_USED")
      .productId,
    "a",
  );
  assert.equal(
    comparison(generateRecommendation({ profile: profile() }, secondCatalog), "BUY_USED")
      .productId,
    "a",
  );
});

test("RF-16: la misma entrada y catálogos producen salida idéntica", () => {
  const input = { profile: profile(), currentDevice };

  assert.deepEqual(
    generateRecommendation(input, catalogs),
    generateRecommendation(input, catalogs),
  );
});

test("RF-16: oferta nueva ausente queda pendiente y no se compara como barata", () => {
  const result = generateRecommendation(
    { profile: profile({ conditionPreference: "NEW" }) },
    { ...catalogs, newProducts: undefined },
  );
  const route = comparison(result, "BUY_NEW");

  assert.equal(route.status, "NOT_EVALUABLE");
  assert.equal(route.priceCop, null);
  assert.equal(route.priceType, "PENDING");
  assert.equal(route.advantages.some((item) => item.includes("econ")), false);
});

test("RF-16: disponibilidad no elegible prevalece aunque el precio sea menor", () => {
  const result = generateRecommendation(
    { profile: profile() },
    {
      ...catalogs,
      newProducts: [],
      usedProducts: [
        usedProduct({ id: "unavailable", priceCop: 100_000, availability: "UNAVAILABLE" }),
        usedProduct({ id: "comparable", priceCop: 1_500_000 }),
      ],
    },
  );

  assert.equal(comparison(result, "BUY_USED").productId, "comparable");
});

test("RF-16: valida presupuesto positivo y batería entre cero y cien", () => {
  const valid = advisorInputSchema.safeParse({
    profile: profile({ budgetCop: 1 }),
    currentDevice: {
      ...currentDevice,
      batteryHealth: 0,
      functionality: undefined,
      overallCondition: undefined,
    },
  });
  const invalidBudget = advisorInputSchema.safeParse({
    profile: profile({ budgetCop: 0 }),
  });
  const overLimit = advisorInputSchema.safeParse({
    profile: profile({ budgetCop: 30_000_001 }),
  });
  const invalidBattery = advisorInputSchema.safeParse({
    profile: profile(),
    currentDevice: { ...currentDevice, batteryHealth: 101 },
  });
  const missingPreference: Partial<CustomerProfile> = profile();
  delete missingPreference.conditionPreference;
  const invalidPreference = advisorInputSchema.safeParse({
    profile: missingPreference,
  });

  assert.equal(valid.success, true);
  if (valid.success) {
    assert.equal(valid.data.profile.conditionPreference, "EITHER");
    assert.equal(valid.data.currentDevice?.functionality, "UNKNOWN");
  }
  assert.equal(invalidBudget.success, false);
  assert.equal(overLimit.success, false);
  assert.equal(invalidBattery.success, false);
  assert.equal(invalidPreference.success, false);
});

test("RF-16: información insuficiente genera cuatro orientaciones sin lanzar error", () => {
  const emptyCatalogs: AdvisorCatalogs = {
    catalogVersion: "catalog-empty",
    usedProducts: [],
  };
  const result = generateRecommendation(
    { profile: profile({ objective: "UNSURE" }) },
    emptyCatalogs,
  );

  assert.equal(result.comparisons.length, 4);
  assert.ok(result.comparisons.every((item) => item.status === "NOT_EVALUABLE"));
  assert.equal(result.primaryRoute, "BUY_NEW");
});

test("RF-16: restricción de estado de retoma prevalece sobre la intención", () => {
  const result = generateRecommendation(
    {
      profile: profile({ objective: "TRADE_IN" }),
      currentDevice: {
        ...currentDevice,
        functionality: "NOT_FUNCTIONAL",
        overallCondition: "POOR",
      },
    },
    catalogs,
  );
  const tradeIn = comparison(result, "TRADE_IN");

  assert.equal(tradeIn.status, "NOT_ELIGIBLE");
  assert.equal(tradeIn.eligible, false);
});

test("regla de jerarquía: iPhone 15 solo acepta categorías superiores o generaciones posteriores", () => {
  const candidates = [
    { model: "iPhone 14 Pro", generation: 14, tier: "PRO" as const },
    { model: "iPhone 15", generation: 15, tier: "STANDARD" as const },
    { model: "iPhone 15 Pro", generation: 15, tier: "PRO" as const },
    { model: "iPhone 15 Pro Max", generation: 15, tier: "PRO_MAX" as const },
    { model: "iPhone 16", generation: 16, tier: "STANDARD" as const },
  ];

  assert.deepEqual(
    candidates.map((candidate) =>
      isStrictIPhoneUpgrade("iPhone 15", candidate),
    ),
    [false, false, true, true, true],
  );

  const result = generateRecommendation(
    {
      profile: profile({
        budgetCop: 2_000_000,
        preferredProductId: "old-14",
      }),
      currentDevice: { ...currentDevice, model: "iPhone 15" },
    },
    {
      ...catalogs,
      newProducts: [],
      usedProducts: [
        usedProduct({
          id: "old-14",
          model: "iPhone 14 Pro",
          generation: 14,
          tier: "PRO",
          priceCop: 900_000,
        }),
        usedProduct({
          id: "same-15",
          model: "iPhone 15",
          generation: 15,
          tier: "STANDARD",
          priceCop: 950_000,
        }),
        usedProduct({
          id: "higher-15-pro",
          model: "iPhone 15 Pro",
          generation: 15,
          tier: "PRO",
          priceCop: 1_500_000,
        }),
        usedProduct({
          id: "higher-15-pro-max",
          model: "iPhone 15 Pro Max",
          generation: 15,
          tier: "PRO_MAX",
          priceCop: 1_600_000,
        }),
        usedProduct({
          id: "newer-16",
          model: "iPhone 16",
          generation: 16,
          tier: "STANDARD",
          priceCop: 1_700_000,
        }),
      ],
    },
  );

  assert.equal(comparison(result, "BUY_USED").productId, "higher-15-pro");
  assert.ok(
    comparison(result, "BUY_USED").reasons.some((reason) =>
      reason.includes("categoría superior dentro de la generación 15"),
    ),
  );
});

test("regla de jerarquía: iPhone 15 Pro solo acepta Pro Max dentro de su generación", () => {
  assert.equal(
    isStrictIPhoneUpgrade("iPhone 15 Pro", {
      model: "iPhone 15",
      generation: 15,
      tier: "STANDARD",
    }),
    false,
  );
  assert.equal(
    isStrictIPhoneUpgrade("iPhone 15 Pro", {
      model: "iPhone 15 Pro",
      generation: 15,
      tier: "PRO",
    }),
    false,
  );
  assert.equal(
    isStrictIPhoneUpgrade("iPhone 15 Pro", {
      model: "iPhone 15 Pro Max",
      generation: 15,
      tier: "PRO_MAX",
    }),
    true,
  );

  const result = generateRecommendation(
    {
      profile: profile({ preferredProductId: "same-pro" }),
      currentDevice: { ...currentDevice, model: "iPhone 15 Pro" },
    },
    {
      ...catalogs,
      newProducts: [],
      usedProducts: [
        usedProduct({
          id: "same-pro",
          model: "iPhone 15 Pro",
          generation: 15,
          tier: "PRO",
          priceCop: 1_000_000,
        }),
        usedProduct({
          id: "same-pro-max",
          model: "iPhone 15 Pro Max",
          generation: 15,
          tier: "PRO_MAX",
          priceCop: 1_800_000,
        }),
      ],
    },
  );

  assert.equal(comparison(result, "BUY_USED").productId, "same-pro-max");
});

test("modelo actual desconocido bloquea compras hasta validar la jerarquía", () => {
  const result = generateRecommendation(
    {
      profile: profile(),
      currentDevice: {
        ...currentDevice,
        model: "iPhone modelo no identificado",
      },
    },
    catalogs,
  );

  for (const route of ["BUY_NEW", "BUY_USED"] as const) {
    const evaluated = comparison(result, route);
    assert.equal(evaluated.status, "NOT_EVALUABLE");
    assert.equal(evaluated.productId, undefined);
    assert.ok(
      evaluated.pendingData.some((item) => item.includes("Modelo exacto")),
    );
  }
});

test("integra exactamente 12 referencias y 30 unidades del catálogo completo", () => {
  assert.equal(advisorCatalogs.usedProducts.length, 10);
  assert.equal(advisorCatalogs.newProducts?.length, 2);
  assert.equal(
    advisorCatalogs.usedProducts.reduce(
      (total, product) => total + (product.comparisonUnits ?? 0),
      0,
    ),
    20,
  );
  assert.equal(
    (advisorCatalogs.newProducts ?? []).reduce(
      (total, product) => total + (product.comparisonUnits ?? 0),
      0,
    ),
    10,
  );
  assert.ok(
    advisorCatalogs.usedProducts.every(
      (product) =>
        product.condition === "USED" &&
        product.catalogApproved &&
        product.priceValidated &&
        product.availability === "ILLUSTRATIVE" &&
        product.imeiStatus === "PENDING" &&
        product.componentsStatus === "PENDING",
    ),
  );
  assert.ok(
    (advisorCatalogs.newProducts ?? []).every(
      (product) =>
        product.condition === "NEW" &&
        product.catalogApproved &&
        product.priceValidated &&
        product.availability === "ILLUSTRATIVE",
    ),
  );
  assert.ok(advisorCatalogs.catalogVersion.startsWith("catalog-v3-"));
  assert.equal(
    productSchema
      .array()
      .safeParse([
        ...advisorCatalogs.usedProducts,
        ...(advisorCatalogs.newProducts ?? []),
      ]).success,
    true,
  );
});

test("iPhone 16 con única falla de batería muestra reparación y retoma explicadas", () => {
  const result = generateRecommendation(
    {
      profile: profile({
        objective: "UNSURE",
        budgetCop: 1_000_000,
        conditionPreference: "EITHER",
      }),
      currentDevice: iPhone16BatteryDevice,
    },
    advisorCatalogs,
  );
  const repair = comparison(result, "REPAIR");
  const tradeIn = comparison(result, "TRADE_IN");
  const used = comparison(result, "BUY_USED");
  const newRoute = comparison(result, "BUY_NEW");

  assert.equal(repair.status, "CONDITIONAL");
  assert.equal(repair.priceCop, 280_000);
  assert.equal(repair.priceType, "ESTIMATE");
  assert.ok(
    repair.reasons.some((reason) => reason.includes("única falla declarada")),
  );
  assert.ok(
    repair.restrictions.some((restriction) =>
      restriction.includes("tarifa es general"),
    ),
  );

  assert.equal(tradeIn.status, "CONDITIONAL");
  assert.equal(tradeIn.productId, "DP-16-PRO-MAX-256");
  assert.equal(tradeIn.model, "iPhone 16 Pro Max");
  assert.equal(tradeIn.priceCop, 749_000);
  assert.equal(tradeIn.priceType, "ESTIMATE");
  assert.ok(
    tradeIn.reasons.some(
      (reason) => reason.includes("2.450.000") && reason.includes("749.000"),
    ),
  );

  assert.equal(used.productId, "DP-16-PRO-MAX-256");
  assert.equal(newRoute.productId, "DP-18-PRO-256-NEW");
  assert.ok(
    [repair.route, tradeIn.route].every((route) =>
      result.comparisons.some((item) => item.route === route),
    ),
  );
});

test("iPhone 16 con batería compara reparación y retoma contra el presupuesto", () => {
  const lowBudget = generateRecommendation(
    {
      profile: profile({ objective: "UNSURE", budgetCop: 500_000 }),
      currentDevice: iPhone16BatteryDevice,
    },
    advisorCatalogs,
  );
  const sufficientBudget = generateRecommendation(
    {
      profile: profile({ objective: "UNSURE", budgetCop: 1_000_000 }),
      currentDevice: iPhone16BatteryDevice,
    },
    advisorCatalogs,
  );

  assert.equal(comparison(lowBudget, "REPAIR").priceCop, 280_000);
  assert.equal(comparison(lowBudget, "TRADE_IN").priceCop, 749_000);
  assert.equal(comparison(lowBudget, "TRADE_IN").status, "NOT_ELIGIBLE");
  assert.equal(comparison(lowBudget, "TRADE_IN").eligible, false);
  assert.ok(
    comparison(lowBudget, "TRADE_IN").reasons.some((item) =>
      item.includes("aporte adicional"),
    ),
  );
  assert.equal(
    comparison(lowBudget, "REPAIR").restrictions.some((item) =>
      item.toLocaleLowerCase("es-CO").includes("presupuesto"),
    ),
    false,
  );
  assert.equal(
    comparison(lowBudget, "TRADE_IN").restrictions.some((item) =>
      item.toLocaleLowerCase("es-CO").includes("presupuesto"),
    ),
    true,
  );
  assert.equal(
    comparison(sufficientBudget, "REPAIR").restrictions.some((item) =>
      item.toLocaleLowerCase("es-CO").includes("presupuesto"),
    ),
    false,
  );
  assert.equal(
    comparison(sufficientBudget, "TRADE_IN").restrictions.some((item) =>
      item.toLocaleLowerCase("es-CO").includes("presupuesto"),
    ),
    false,
  );
  assert.equal(comparison(sufficientBudget, "TRADE_IN").status, "CONDITIONAL");
});
