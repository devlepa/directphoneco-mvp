import { BUSINESS_RULES } from "@/config/business-rules";
import type { CustomerProfile } from "@/domain/customer-profile";
import type { CurrentDevice, DeviceFailure } from "@/domain/device";
import {
  describeIPhoneUpgrade,
  isStrictIPhoneUpgrade,
  parseIPhonePosition,
} from "@/domain/iphone-model";
import type { Product } from "@/domain/product";
import {
  RECOMMENDATION_ROUTES,
  type Recommendation,
  type RecommendationComparisons,
  type RecommendationRoute,
  type RecommendationStatus,
  type RouteComparison,
} from "@/domain/recommendation";
import type { RepairOption, TradeInValue } from "@/domain/valuation";
import { formatCop } from "@/lib/currency";
import type { AdvisorCatalogs, AdvisorInput } from "./advisor.types";

type ProductRoute = "BUY_NEW" | "BUY_USED";

type RankedProduct = {
  product: Product;
  score: number;
  withinBudget: boolean;
  advantages: string[];
  disadvantages: string[];
  reasons: string[];
};

const statusRank: Record<RecommendationStatus, number> = {
  RECOMMENDED: 3,
  CONDITIONAL: 2,
  NOT_EVALUABLE: 1,
  NOT_ELIGIBLE: 0,
};

const routeLabel: Record<RecommendationRoute, string> = {
  BUY_NEW: "comprar un equipo nuevo",
  BUY_USED: "comprar un equipo usado",
  REPAIR: "reparar el equipo actual",
  TRADE_IN: "entregar el equipo como parte de pago",
};

function requestedRoute(profile: CustomerProfile): RecommendationRoute | null {
  if (profile.objective === "REPAIR") return "REPAIR";
  if (profile.objective === "TRADE_IN") return "TRADE_IN";
  if (profile.objective !== "BUY") return null;

  const preference = profile.conditionPreference;
  if (preference === "NEW") return "BUY_NEW";
  if (preference === "USED") return "BUY_USED";
  return null;
}

function intentScore(route: RecommendationRoute, profile: CustomerProfile) {
  const requested = requestedRoute(profile);
  if (requested === route) return BUSINESS_RULES.scoring.exactRequestedRoute;
  if (
    profile.objective === "BUY" &&
    (route === "BUY_NEW" || route === "BUY_USED")
  ) {
    return BUSINESS_RULES.scoring.buyIntent;
  }
  if (profile.objective === "UNSURE") return BUSINESS_RULES.scoring.unsureIntent;
  return 0;
}

function pendingComparison<Route extends RecommendationRoute>(
  route: Route,
  profile: CustomerProfile,
  reasons: string[],
  restrictions: string[],
  pendingData: string[],
): RouteComparison<Route> {
  return {
    route,
    status: "NOT_EVALUABLE",
    eligible: null,
    score: intentScore(route, profile),
    priceCop: null,
    priceType: "PENDING",
    advantages: [],
    disadvantages: ["No hay evidencia suficiente para comparar esta ruta."],
    reasons,
    restrictions,
    risks: ["Una conclusión sin la información pendiente sería especulativa."],
    pendingData,
    requiresHumanReview: true,
  };
}

function unavailableComparison<Route extends RecommendationRoute>(
  route: Route,
  profile: CustomerProfile,
  reasons: string[],
  restrictions: string[],
): RouteComparison<Route> {
  return {
    route,
    status: "NOT_ELIGIBLE",
    eligible: false,
    score: intentScore(route, profile),
    priceCop: null,
    priceType: "PENDING",
    advantages: [],
    disadvantages: restrictions,
    reasons,
    restrictions,
    risks: [],
    pendingData: [],
    requiresHumanReview: false,
  };
}

function matchesPriority(product: Product, profile: CustomerProfile) {
  if (profile.priority === "PRICE") return product.priceCop !== null;
  if (profile.priority === "WARRANTY") return (product.warrantyMonths ?? 0) > 0;
  if (profile.priority === "PERFORMANCE") {
    return (
      product.range === "MEDIUM" ||
      product.range === "HIGH" ||
      (product.displayRefreshHz ?? 0) >= 120
    );
  }
  if (profile.priority === "CAMERA") {
    return (product.cameraMegapixels ?? 0) >= 48 || product.range === "HIGH";
  }
  return (product.generation ?? 0) >= 15 || (product.warrantyMonths ?? 0) >= 12;
}

function matchesPrimaryUse(product: Product, profile: CustomerProfile) {
  if (profile.primaryUse === "CAMERA") {
    return (product.cameraMegapixels ?? 0) >= 48 || product.range !== "LOW";
  }
  if (profile.primaryUse === "GAMING") {
    return (
      (product.displayRefreshHz ?? 0) >= 120 ||
      product.range === "MEDIUM" ||
      product.range === "HIGH"
    );
  }
  if (profile.primaryUse === "WORK") return product.storageGb >= 128;
  return true;
}

function rankProduct(
  route: ProductRoute,
  product: Product,
  profile: CustomerProfile,
  currentDevice?: CurrentDevice,
): RankedProduct {
  const priceCop = product.priceCop!;
  const withinBudget = priceCop <= profile.budgetCop;
  const preference = profile.conditionPreference;
  const preferredCondition =
    preference === "EITHER" ||
    (preference === "NEW" && route === "BUY_NEW") ||
    (preference === "USED" && route === "BUY_USED");
  const priorityMatch = matchesPriority(product, profile);
  const useMatch = matchesPrimaryUse(product, profile);
  const preferredProduct = profile.preferredProductId === product.id;
  const isUrgent = profile.urgency === "TODAY" || profile.urgency === "THIS_WEEK";
  const meetsUrgency = !isUrgent || product.availability === "AVAILABLE";
  const upgradeReason = currentDevice
    ? describeIPhoneUpgrade(currentDevice.model, product)
    : null;
  let score =
    intentScore(route, profile) +
    BUSINESS_RULES.scoring.validatedSource +
    (withinBudget
      ? BUSINESS_RULES.scoring.withinBudget
      : BUSINESS_RULES.scoring.overBudget);

  if (preferredCondition) score += BUSINESS_RULES.scoring.conditionPreference;
  if (preferredProduct) score += BUSINESS_RULES.scoring.preferredProduct;
  if (priorityMatch) score += BUSINESS_RULES.scoring.matchesPriority;
  if (useMatch) score += BUSINESS_RULES.scoring.matchesPrimaryUse;
  if (isUrgent) {
    score += meetsUrgency
      ? BUSINESS_RULES.scoring.meetsUrgency
      : BUSINESS_RULES.scoring.urgentAvailabilityPending;
  }
  if (
    (product.warrantyMonths ?? 0) > 0 &&
    product.warrantyStatus === "CONFIRMED"
  ) {
    score += BUSINESS_RULES.scoring.validatedWarranty;
  }

  const advantages = [
    ...(withinBudget ? ["El precio cabe en el presupuesto declarado."] : []),
    ...(preferredCondition ? ["Coincide con la condición preferida."] : []),
    ...(priorityMatch ? ["Responde a la prioridad principal indicada."] : []),
    ...(useMatch ? ["Es compatible con el uso principal declarado."] : []),
    ...(preferredProduct ? ["Coincide con la referencia consultada en el catálogo."] : []),
    ...(upgradeReason ? ["Representa una mejora frente al iPhone actual."] : []),
    ...(isUrgent && meetsUrgency
      ? ["La disponibilidad declarada es compatible con la urgencia indicada."]
      : []),
  ];
  const disadvantages = [
    ...(!withinBudget ? ["El precio supera el presupuesto declarado."] : []),
    ...(!preferredCondition ? ["No coincide con la condición preferida."] : []),
    ...(!priorityMatch ? ["No demuestra una coincidencia clara con la prioridad principal."] : []),
    ...(isUrgent && !meetsUrgency
      ? ["La disponibilidad no está confirmada para el plazo urgente indicado."]
      : []),
  ];
  const reasons = [
    `La referencia ${product.model} ${product.storageGb} GB tiene precio trazable en el catálogo.`,
    withinBudget
      ? "El precio se encuentra dentro del presupuesto."
      : "El precio está por encima del presupuesto y no se trata como compatible.",
    ...(preferredProduct
      ? ["La referencia fue seleccionada previamente, por lo que recibió una preferencia suave."]
      : []),
    ...(upgradeReason ? [upgradeReason] : []),
  ];

  return { product, score, withinBudget, advantages, disadvantages, reasons };
}

function evaluateProductRoute<Route extends ProductRoute>(
  route: Route,
  products: Product[],
  input: AdvisorInput,
): RouteComparison<Route> {
  const { profile, currentDevice } = input;
  const expectedCondition = route === "BUY_NEW" ? "NEW" : "USED";
  const conditionProducts = products.filter(
    (product) => product.condition === expectedCondition,
  );
  const pricedApproved = conditionProducts.filter(
    (product) =>
      product.catalogApproved &&
      product.priceValidated &&
      product.priceCop !== null &&
      product.priceCop > 0,
  );

  if (pricedApproved.length === 0) {
    return pendingComparison(
      route,
      profile,
      [
        route === "BUY_NEW"
          ? "No existe una oferta validada de equipos nuevos."
          : "No existe una referencia usada aprobada con precio validado.",
      ],
      ["No se puede recomendar una compra sin una referencia y un precio trazables."],
      ["Oferta aprobada", "Precio validado", "Disponibilidad para comparación"],
    );
  }

  const currentPosition = currentDevice
    ? parseIPhonePosition(currentDevice.model)
    : null;
  if (currentDevice && !currentPosition) {
    return pendingComparison(
      route,
      profile,
      ["No fue posible ubicar el modelo actual dentro de la jerarquía de iPhone."],
      ["No se recomienda una compra sin comprobar que el reemplazo sea superior."],
      ["Modelo exacto del iPhone actual"],
    );
  }
  const superiorProducts = currentPosition
    ? pricedApproved.filter(
        (product) => isStrictIPhoneUpgrade(currentDevice!.model, product) === true,
      )
    : pricedApproved;

  if (currentPosition && superiorProducts.length === 0) {
    return unavailableComparison(
      route,
      profile,
      [
        `Ninguna referencia de esta ruta es superior al ${currentDevice!.model} declarado.`,
      ],
      [
        "Una compra no se recomienda si baja de generación o si no sube de categoría dentro de la misma generación.",
      ],
    );
  }

  const comparable = superiorProducts.filter(
    (product) => product.availability !== "UNAVAILABLE",
  );
  if (comparable.length === 0) {
    return unavailableComparison(
      route,
      profile,
      ["Las referencias validadas de esta ruta figuran como no disponibles."],
      ["No hay una referencia habilitada para comparar en esta ruta."],
    );
  }

  const withinBudget = comparable.filter(
    (product) => product.priceCop! <= profile.budgetCop,
  );
  if (withinBudget.length === 0) {
    const product = [...comparable].sort(
      (first, second) =>
        first.priceCop! - second.priceCop! || first.id.localeCompare(second.id),
    )[0];
    const missingCop = product.priceCop! - profile.budgetCop;
    const upgradeReason = currentDevice
      ? describeIPhoneUpgrade(currentDevice.model, product)
      : null;

    return {
      route,
      status: "NOT_ELIGIBLE",
      eligible: false,
      score:
        intentScore(route, profile) +
        BUSINESS_RULES.scoring.validatedSource +
        BUSINESS_RULES.scoring.overBudget,
      productId: product.id,
      model: product.model,
      priceCop: product.priceCop,
      priceType: "CATALOG",
      advantages: [...(upgradeReason ? [upgradeReason] : [])],
      disadvantages: [
        "El precio supera el presupuesto máximo declarado.",
        `Para tomar esta referencia habría que aportar ${formatCop(product.priceCop!)} en total, ${formatCop(missingCop)} por encima del presupuesto.`,
      ],
      reasons: [
        `La referencia más económica de esta ruta es ${product.model} ${product.storageGb} GB y cuesta ${formatCop(product.priceCop!)}.`,
        `La referencia supera el presupuesto declarado por ${formatCop(missingCop)}.`,
        ...(upgradeReason ? [upgradeReason] : []),
      ],
      restrictions: [
        `La recomendación canónica no considera esta referencia económicamente elegible; para explorarla se necesitarían ${formatCop(missingCop)} adicionales.`,
        "Puedes registrar una intención de compra si confirmas expresamente ese aporte.",
      ],
      risks: [
        "El precio de catálogo es referencial y no constituye una oferta definitiva.",
      ],
      pendingData: [],
      requiresHumanReview: false,
    };
  }

  const ranked = withinBudget
    .map((product) => rankProduct(route, product, profile, currentDevice))
    .sort(
      (first, second) =>
        Number(second.withinBudget) - Number(first.withinBudget) ||
        second.score - first.score ||
        first.product.priceCop! - second.product.priceCop! ||
        first.product.id.localeCompare(second.product.id),
    );
  const selected = ranked[0];
  const { product } = selected;
  const isUsed = route === "BUY_USED";
  const illustrative = product.availability !== "AVAILABLE";
  const technicalPending =
    isUsed &&
    (product.technicalStatus !== "VERIFIED" ||
      product.imeiStatus !== "VERIFIED" ||
      product.componentsStatus !== "VERIFIED");
  const warrantyPending = product.warrantyStatus === "PROJECTED";
  const restrictions: string[] = [];
  const pendingData = [
    ...(illustrative ? ["Confirmación de disponibilidad comercial"] : []),
    ...(technicalPending
      ? ["Inspección técnica individual", "Estado de IMEI", "Componentes revisados"]
      : []),
    ...(warrantyPending ? ["Confirmación de la garantía comercial proyectada"] : []),
    ...(isUsed && product.batteryHealth == null
      ? ["Salud de batería de la unidad final"]
      : []),
  ];
  const requiresHumanReview =
    (isUsed && BUSINESS_RULES.requireInspectionForUsed) || illustrative;
  const conditional = pendingData.length > 0 || requiresHumanReview;

  return {
    route,
    status: conditional ? "CONDITIONAL" : "RECOMMENDED",
    eligible: true,
    score:
      selected.score +
      (requiresHumanReview ? BUSINESS_RULES.scoring.humanReview : 0) +
      (pendingData.length > 0 ? BUSINESS_RULES.scoring.unknownEvidence : 0),
    productId: product.id,
    model: product.model,
    priceCop: product.priceCop,
    priceType: "CATALOG",
    advantages: selected.advantages,
    disadvantages: [
      ...selected.disadvantages,
      ...(illustrative
        ? ["La cantidad informada es ilustrativa y no representa inventario físico."]
        : []),
      ...(technicalPending
        ? ["La referencia no equivale a una unidad inspeccionada o certificada."]
        : []),
    ],
    reasons: selected.reasons,
    restrictions,
    risks: [
      "El precio de catálogo es referencial y no constituye una oferta definitiva.",
      ...(technicalPending
        ? ["El estado final puede cambiar después de la inspección individual."]
        : []),
    ],
    pendingData,
    requiresHumanReview,
  };
}

function approvedRepairOption(
  failure: DeviceFailure,
  options: RepairOption[],
) {
  return options
    .filter(
      (option) =>
        option.failureCategory === failure &&
        option.catalogApproved &&
        option.priceValidated &&
        option.estimatedCostCop !== null &&
        option.estimatedCostCop > 0,
    )
    .sort(
      (first, second) =>
        first.estimatedCostCop! - second.estimatedCostCop! ||
        first.id.localeCompare(second.id),
    )[0];
}

function evaluateRepair(
  input: AdvisorInput,
  catalogs: AdvisorCatalogs,
): RouteComparison<"REPAIR"> {
  const { profile, currentDevice } = input;
  if (!currentDevice) {
    return pendingComparison(
      "REPAIR",
      profile,
      ["No se registró un equipo actual para diagnosticar."],
      ["La reparación requiere identificar el equipo y la falla declarada."],
      ["Equipo actual", "Falla declarada", "Diagnóstico técnico"],
    );
  }

  const failures = [...new Set(currentDevice.knownFailures)];
  if (failures.length === 0) {
    return pendingComparison(
      "REPAIR",
      profile,
      ["No se registró una falla concreta que permita consultar una tarifa."],
      ["No se asigna un costo genérico sin una falla y una fuente legítima."],
      ["Falla del equipo", "Diagnóstico técnico", "Cotización de reparación"],
    );
  }

  const options = catalogs.repairOptions ?? [];
  const selectedOptions = failures.map((failure) => ({
    failure,
    option: approvedRepairOption(failure, options),
  }));
  const missingFailures = selectedOptions
    .filter((item) => !item.option)
    .map((item) => item.failure);

  if (missingFailures.length > 0) {
    return pendingComparison(
      "REPAIR",
      profile,
      ["La tabla aprobada no cubre todas las fallas declaradas."],
      ["No se suma una cotización parcial como si fuera el costo total."],
      [
        `Cotización para: ${missingFailures.join(", ")}`,
        "Diagnóstico técnico presencial",
      ],
    );
  }

  const costCop = selectedOptions.reduce(
    (total, item) => total + item.option!.estimatedCostCop!,
    0,
  );
  const withinBudget = costCop <= profile.budgetCop;
  const urgent = profile.urgency === "TODAY" || profile.urgency === "THIS_WEEK";
  const singleBatteryFailure =
    failures.length === 1 &&
    failures[0] === "BATTERY" &&
    currentDevice.functionality !== "NOT_FUNCTIONAL";
  const score =
    intentScore("REPAIR", profile) +
    BUSINESS_RULES.scoring.validatedSource +
    (withinBudget
      ? BUSINESS_RULES.scoring.withinBudget
      : BUSINESS_RULES.scoring.overBudget) +
    BUSINESS_RULES.scoring.humanReview +
    (singleBatteryFailure
      ? BUSINESS_RULES.scoring.repairableSingleFailure
      : 0) +
    (urgent ? BUSINESS_RULES.scoring.urgentAvailabilityPending : 0);

  return {
    route: "REPAIR",
    status: "CONDITIONAL",
    eligible: true,
    score,
    model: currentDevice.model,
    priceCop: costCop,
    priceType: "ESTIMATE",
    advantages: [
      "Permite conservar el equipo actual si el diagnóstico confirma la reparación.",
      ...(singleBatteryFailure
        ? ["La única falla declarada es la batería; conservar el equipo es una alternativa razonable para validar."]
        : []),
      ...(withinBudget ? ["El estimado cabe en el presupuesto declarado."] : []),
    ],
    disadvantages: [
      "El costo es preliminar y depende del diagnóstico técnico.",
      ...(urgent ? ["No se puede confirmar el plazo sin diagnóstico y agenda técnica."] : []),
      ...(!withinBudget ? ["El estimado supera el presupuesto declarado."] : []),
    ],
    reasons: [
      `El estimado usa ${selectedOptions.length} referencia(s) académica(s) para las fallas declaradas.`,
      "El presupuesto se compara con el costo de referencia sin convertirlo en una cotización final.",
      ...(singleBatteryFailure
        ? ["La regla prioriza evaluar reparación cuando la única falla declarada es la batería."]
        : []),
    ],
    restrictions: [
      ...(!withinBudget ? ["El estimado supera el presupuesto máximo declarado."] : []),
      "La reparación solo puede confirmarse después de un diagnóstico.",
      "La tarifa es general por categoría de falla y no un precio confirmado para este modelo.",
    ],
    risks: [
      "El diagnóstico puede identificar daños adicionales y cambiar la cotización.",
      ...(currentDevice.overallCondition === "POOR"
        ? ["El estado general declarado puede reducir la conveniencia de reparar."]
        : []),
    ],
    pendingData: [
      "Diagnóstico técnico presencial",
      ...(currentDevice.previousRepairs === null
        ? ["Confirmación de reparaciones anteriores"]
        : []),
    ],
    requiresHumanReview: BUSINESS_RULES.requireHumanReviewForRepair,
  };
}

function matchesTradeInDevice(value: TradeInValue, device: CurrentDevice) {
  return (
    value.model.trim().toLocaleLowerCase("es-CO") ===
      device.model.trim().toLocaleLowerCase("es-CO") &&
    value.storageGb === device.storageGb
  );
}

function evaluateTradeIn(
  input: AdvisorInput,
  catalogs: AdvisorCatalogs,
): RouteComparison<"TRADE_IN"> {
  const { profile, currentDevice } = input;
  if (!currentDevice) {
    return pendingComparison(
      "TRADE_IN",
      profile,
      ["No se registró un equipo actual para valorar."],
      ["La retoma requiere identificar el equipo entregado."],
      ["Modelo", "Capacidad", "Funcionamiento", "Estado general"],
    );
  }

  const values = (catalogs.tradeInValues ?? [])
    .filter(
      (value) =>
        matchesTradeInDevice(value, currentDevice) &&
        value.catalogApproved &&
        value.priceValidated &&
        value.estimatedValueCop !== null &&
        value.estimatedValueCop > 0,
    )
    .sort(
      (first, second) =>
        second.estimatedValueCop! - first.estimatedValueCop! ||
        first.id.localeCompare(second.id),
    );

  if (values.length === 0) {
    return pendingComparison(
      "TRADE_IN",
      profile,
      ["No existe una valoración aprobada para el modelo y capacidad declarados."],
      ["No se calcula un bono ni una retoma a partir de porcentajes inventados."],
      ["Valoración de retoma", "Inspección física", "Estado de IMEI y propiedad"],
    );
  }

  const selected = values[0];
  const functionality = currentDevice.functionality ?? "UNKNOWN";
  const overallCondition = currentDevice.overallCondition ?? "UNKNOWN";
  const functionalityRejected =
    functionality !== "UNKNOWN" &&
    selected.eligibleFunctionalities !== undefined &&
    !selected.eligibleFunctionalities.includes(functionality);
  const conditionRejected =
    overallCondition !== "UNKNOWN" &&
    selected.eligibleOverallConditions !== undefined &&
    !selected.eligibleOverallConditions.includes(overallCondition);

  if (functionalityRejected || conditionRejected) {
    return {
      ...unavailableComparison(
        "TRADE_IN",
        profile,
        ["El estado declarado no cumple las condiciones de la tabla de retoma."],
        [
          ...(functionalityRejected ? ["Funcionamiento no admitido por la referencia."] : []),
          ...(conditionRejected ? ["Estado general no admitido por la referencia."] : []),
        ],
      ),
      model: currentDevice.model,
    };
  }

  const pendingData = [
    "Inspección física presencial",
    "Verificación de propiedad e IMEI",
    ...(functionality === "UNKNOWN" ? ["Funcionamiento del equipo"] : []),
    ...(overallCondition === "UNKNOWN" ? ["Estado general del equipo"] : []),
  ];

  const purchaseCandidates = [
    ...(catalogs.newProducts ?? []),
    ...catalogs.usedProducts,
  ]
    .filter(
      (product) =>
        product.catalogApproved &&
        product.priceValidated &&
        product.priceCop !== null &&
        product.priceCop > 0 &&
        product.availability !== "UNAVAILABLE" &&
        isStrictIPhoneUpgrade(currentDevice.model, product) === true,
    )
    .map((product) => {
      const rawDifferenceCop = product.priceCop! - selected.estimatedValueCop!;
      const requiresCashBack = rawDifferenceCop < 0;
      const cashBackCop = Math.max(0, -rawDifferenceCop);
      const differenceCop = Math.max(0, rawDifferenceCop);
      const withinBudget =
        !requiresCashBack && differenceCop <= profile.budgetCop;
      const preferredCondition =
        profile.conditionPreference === "EITHER" ||
        (profile.conditionPreference === "NEW" && product.condition === "NEW") ||
        (profile.conditionPreference === "USED" && product.condition === "USED");
      return {
        product,
        differenceCop,
        cashBackCop,
        requiresCashBack,
        withinBudget,
        preferredCondition,
      };
    })
    .sort(
      (first, second) =>
        Number(second.withinBudget) - Number(first.withinBudget) ||
        Number(second.preferredCondition) - Number(first.preferredCondition) ||
        first.differenceCop - second.differenceCop ||
        first.product.priceCop! - second.product.priceCop! ||
        first.product.id.localeCompare(second.product.id),
    );

  if (purchaseCandidates.length === 0) {
    return pendingComparison(
      "TRADE_IN",
      profile,
      [
        `Existe una referencia de retoma para ${currentDevice.model}, pero el catálogo no ofrece un reemplazo superior comparable.`,
      ],
      ["La retoma como parte de pago requiere un equipo de reemplazo superior."],
      ["Oferta superior disponible", ...pendingData],
    );
  }

  const target = purchaseCandidates[0];
  const tradeInValueCop = selected.estimatedValueCop!;
  const upgradeReason = describeIPhoneUpgrade(
    currentDevice.model,
    target.product,
  );

  if (target.requiresCashBack) {
    return {
      route: "TRADE_IN",
      status: "NOT_ELIGIBLE",
      eligible: false,
      score:
        intentScore("TRADE_IN", profile) +
        BUSINESS_RULES.scoring.validatedSource +
        BUSINESS_RULES.scoring.overBudget,
      productId: target.product.id,
      model: target.product.model,
      priceCop: 0,
      priceType: "ESTIMATE",
      advantages: [
        `Existe una referencia académica de retoma por ${formatCop(tradeInValueCop)}.`,
        ...(upgradeReason ? [upgradeReason] : []),
      ],
      disadvantages: [
        "El valor de retoma y el precio del reemplazo son estimaciones, no una oferta comercial.",
        `La retoma supera el precio de ${target.product.model} por ${formatCop(target.cashBackCop)}; DirectPhone tendría que devolver dinero a la persona.`,
      ],
      reasons: [
        "La referencia coincide exactamente con el modelo y la capacidad declarados.",
        `El valor estimado de retoma es ${formatCop(tradeInValueCop)} y supera el precio del reemplazo por ${formatCop(target.cashBackCop)}.`,
        "Esta modalidad solo admite la retoma como parte de pago y no genera devoluciones de dinero ni saldos a favor.",
      ],
      restrictions: [
        "No se puede tomar este reemplazo mediante retoma porque la operación produciría un saldo a favor de la persona.",
        "Debe elegirse un reemplazo de mayor valor o solicitar una operación comercial distinta fuera de este piloto.",
      ],
      risks: ["La inspección puede modificar o rechazar el valor preliminar."],
      pendingData,
      requiresHumanReview: false,
    };
  }

  if (!target.withinBudget) {
    const missingCop = target.differenceCop - profile.budgetCop;
    return {
      route: "TRADE_IN",
      status: "NOT_ELIGIBLE",
      eligible: false,
      score:
        intentScore("TRADE_IN", profile) +
        BUSINESS_RULES.scoring.validatedSource +
        BUSINESS_RULES.scoring.overBudget,
      productId: target.product.id,
      model: target.product.model,
      priceCop: target.differenceCop,
      priceType: "ESTIMATE",
      advantages: [
        `Existe una referencia académica de retoma por ${formatCop(tradeInValueCop)}.`,
        ...(upgradeReason ? [upgradeReason] : []),
      ],
      disadvantages: [
        "El valor y la diferencia son estimaciones, no una oferta comercial.",
        `Para recibir ${target.product.model} habría que aportar ${formatCop(target.differenceCop)}, es decir ${formatCop(missingCop)} más que el presupuesto declarado.`,
      ],
      reasons: [
        "La referencia coincide exactamente con el modelo y la capacidad declarados.",
        `Después de restar la retoma, la diferencia estimada es ${formatCop(target.differenceCop)} y supera el presupuesto por ${formatCop(missingCop)}.`,
        "La retoma no es viable con el presupuesto actual porque exige un aporte adicional superior al límite declarado.",
      ],
      restrictions: [
        `No se puede tomar el reemplazo con el presupuesto declarado; se necesitarían ${formatCop(missingCop)} adicionales.`,
        "La aceptación de la retoma también dependería de propiedad, IMEI, funcionamiento y estado físico.",
      ],
      risks: ["La inspección puede modificar o rechazar el valor preliminar."],
      pendingData,
      requiresHumanReview: false,
    };
  }

  return {
    route: "TRADE_IN",
    status: "CONDITIONAL",
    eligible: true,
    score:
      intentScore("TRADE_IN", profile) +
      BUSINESS_RULES.scoring.validatedSource +
      BUSINESS_RULES.scoring.withinBudget +
      BUSINESS_RULES.scoring.humanReview +
      (profile.urgency === "TODAY" || profile.urgency === "THIS_WEEK"
        ? BUSINESS_RULES.scoring.urgentAvailabilityPending
        : 0),
    productId: target.product.id,
    model: target.product.model,
    priceCop: target.differenceCop,
    priceType: "ESTIMATE",
    advantages: [
      `Existe una referencia de retoma por ${formatCop(tradeInValueCop)}.`,
      "La diferencia estimada para el reemplazo cabe en el presupuesto declarado.",
      ...(upgradeReason ? [upgradeReason] : []),
    ],
    disadvantages: [
      "El valor y la diferencia son estimaciones, no una oferta comercial.",
    ],
    reasons: [
      "La referencia coincide exactamente con el modelo y la capacidad declarados.",
      "El valor de retoma es un supuesto académico configurable del MVP; no proviene del Excel comercial ni constituye un avalúo u oferta.",
      `Para ${target.product.model}, el motor resta ${formatCop(tradeInValueCop)} al precio de catálogo y obtiene una diferencia estimada de ${formatCop(target.differenceCop)}.`,
      ...(upgradeReason ? [upgradeReason] : []),
    ],
    restrictions: [
      "La aceptación depende de propiedad, IMEI, funcionamiento y estado físico.",
    ],
    risks: ["La inspección puede modificar o rechazar el valor preliminar."],
    pendingData,
    requiresHumanReview: BUSINESS_RULES.requireInspectionForTradeIn,
  };
}

function rankComparisons(comparisons: RecommendationComparisons) {
  return [...comparisons].sort(
    (first, second) =>
      statusRank[second.status] - statusRank[first.status] ||
      Number(
        first.restrictions.some((restriction) =>
          restriction.toLocaleLowerCase("es-CO").includes("presupuesto"),
        ),
      ) -
        Number(
          second.restrictions.some((restriction) =>
            restriction.toLocaleLowerCase("es-CO").includes("presupuesto"),
          ),
        ) ||
      second.score - first.score ||
      RECOMMENDATION_ROUTES.indexOf(first.route) -
        RECOMMENDATION_ROUTES.indexOf(second.route),
  );
}

function buildExplanation(primary: RouteComparison) {
  if (primary.status === "RECOMMENDED") {
    return `La ruta principal es ${routeLabel[primary.route]} porque tiene evidencia suficiente y la mejor evaluación compatible.`;
  }
  if (primary.status === "CONDITIONAL") {
    const condition = primary.pendingData[0] ?? primary.restrictions[0];
    return `La orientación principal es ${routeLabel[primary.route]}, condicionada a ${condition?.toLocaleLowerCase("es-CO") ?? "revisión humana"}.`;
  }
  if (primary.status === "NOT_ELIGIBLE") {
    return `${routeLabel[primary.route]} no es viable con las condiciones declaradas. ${primary.restrictions[0] ?? "La alternativa queda descartada por una restricción verificable."}`;
  }
  return `No hay evidencia suficiente para cerrar una recomendación. ${routeLabel[primary.route]} es la ruta que conviene validar primero con un asesor.`;
}

export function generateRecommendation(
  input: AdvisorInput,
  catalogs: AdvisorCatalogs,
): Recommendation {
  const { profile } = input;
  const comparisons: RecommendationComparisons = [
    evaluateProductRoute("BUY_NEW", catalogs.newProducts ?? [], input),
    evaluateProductRoute("BUY_USED", catalogs.usedProducts, input),
    evaluateRepair(input, catalogs),
    evaluateTradeIn(input, catalogs),
  ];
  const rankedComparisons = rankComparisons(comparisons);
  const primary = rankedComparisons[0];
  const requested = requestedRoute(profile);

  return {
    requestedRoute: requested,
    primaryRoute: primary.route,
    priorityOrder: rankedComparisons.map((comparison) => comparison.route),
    explanation: buildExplanation(primary),
    factors: [
      `Presupuesto declarado: ${profile.budgetCop} COP.`,
      `Uso principal: ${profile.primaryUse}.`,
      `Prioridad: ${profile.priority}.`,
      `Urgencia: ${profile.urgency}.`,
      `Preferencia de condición: ${profile.conditionPreference}.`,
      ...(requested ? [`Ruta solicitada: ${requested}.`] : ["No se solicitó una ruta exacta."]),
      ...primary.reasons.slice(0, 2),
    ],
    comparisons,
    rulesVersion: BUSINESS_RULES.version,
    catalogVersion: catalogs.catalogVersion,
  };
}
