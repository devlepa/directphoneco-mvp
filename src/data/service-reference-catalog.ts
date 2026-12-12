import type { RepairOption, TradeInValue } from "@/domain/valuation";

export const serviceReferenceVersion = "academic-services-v1";

const academicSource = {
  label: "Supuesto académico configurable del MVP",
  reference:
    "No proviene del Excel comercial y no constituye cotización, avalúo ni oferta.",
} as const;

const repairReferences: ReadonlyArray<
  readonly [RepairOption["failureCategory"], string, number]
> = [
  ["BATTERY", "Revisión y posible cambio de batería", 280_000],
  ["SCREEN", "Revisión y posible reparación de pantalla", 520_000],
  ["CAMERA", "Diagnóstico del sistema de cámaras", 430_000],
  ["CHARGING", "Diagnóstico del sistema de carga", 250_000],
];

export const repairReferenceOptions: RepairOption[] = repairReferences.map(
  ([failureCategory, label, estimatedCostCop]) => ({
    id: `academic-repair-${failureCategory.toLocaleLowerCase("en-US")}`,
    label,
    failureCategory,
    estimatedCostCop,
    priceValidated: true,
    catalogApproved: true,
    requiresDiagnosis: true,
    source: academicSource,
  }),
);

const tradeInReferences: ReadonlyArray<readonly [string, number, number]> = [
  ["iPhone 11", 64, 650_000],
  ["iPhone 12", 128, 950_000],
  ["iPhone 13 mini", 128, 1_050_000],
  ["iPhone 13", 128, 1_250_000],
  ["iPhone 13 Pro", 128, 1_650_000],
  ["iPhone 14", 128, 1_550_000],
  ["iPhone 14 Pro", 128, 2_100_000],
  ["iPhone 15", 128, 1_950_000],
  ["iPhone 15 Pro", 128, 2_650_000],
  ["iPhone 15 Pro Max", 256, 3_200_000],
  ["iPhone 16", 128, 2_450_000],
  ["iPhone 16 Pro Max", 256, 3_650_000],
  ["iPhone 18 Pro", 256, 4_350_000],
  ["iPhone 18 Pro Max", 256, 4_750_000],
];

const eligibleFunctionalities: NonNullable<
  TradeInValue["eligibleFunctionalities"]
> = ["FUNCTIONAL", "PARTIAL"];
const eligibleOverallConditions: NonNullable<
  TradeInValue["eligibleOverallConditions"]
> = ["GOOD", "FAIR"];

export const tradeInReferenceValues: TradeInValue[] = tradeInReferences.map(
  ([model, storageGb, estimatedValueCop]) => ({
    id: `academic-trade-${model.toLocaleLowerCase("es-CO").replaceAll(" ", "-")}-${storageGb}`,
    model,
    storageGb,
    estimatedValueCop,
    priceValidated: true,
    catalogApproved: true,
    requiresInspection: true,
    eligibleFunctionalities: [...eligibleFunctionalities],
    eligibleOverallConditions: [...eligibleOverallConditions],
    source: academicSource,
  }),
);
