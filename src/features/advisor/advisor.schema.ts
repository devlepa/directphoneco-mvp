import { z } from "zod";
import { IPHONE_TIERS } from "@/domain/iphone-model";

export const customerProfileSchema = z.object({
  sessionId: z.string().min(8, "No fue posible crear la sesión."),
  objective: z.enum(["BUY", "REPAIR", "TRADE_IN", "UNSURE"]),
  budgetCop: z
    .number()
    .int()
    .positive("El presupuesto debe ser mayor que cero.")
    .max(30_000_000, "El presupuesto máximo permitido es $30.000.000."),
  primaryUse: z.enum(["BASIC", "STUDY", "WORK", "CAMERA", "GAMING", "OTHER"]),
  conditionPreference: z.enum(["NEW", "USED", "EITHER"]),
  preferredProductId: z.string().trim().min(1).optional(),
  priority: z.enum(["PRICE", "WARRANTY", "PERFORMANCE", "CAMERA", "LONGEVITY"]),
  urgency: z.enum(["TODAY", "THIS_WEEK", "THIS_MONTH", "EXPLORING"]),
});

export const currentDeviceSchema = z.object({
  model: z.string().trim().min(2, "Indica el modelo del equipo."),
  storageGb: z
    .number()
    .int()
    .positive("Indica una capacidad válida.")
    .nullable(),
  batteryHealth: z.number().int().min(0).max(100).optional(),
  screenCondition: z.enum(["GOOD", "DAMAGED", "UNKNOWN"]),
  cameraCondition: z.enum(["GOOD", "DAMAGED", "UNKNOWN"]),
  bodyCondition: z.enum(["GOOD", "WORN", "DAMAGED", "UNKNOWN"]),
  knownFailures: z.array(z.enum(["BATTERY", "SCREEN", "CAMERA", "CHARGING", "OTHER"])),
  previousRepairs: z.boolean().nullable(),
  functionality: z
    .enum(["FUNCTIONAL", "PARTIAL", "NOT_FUNCTIONAL", "UNKNOWN"])
    .default("UNKNOWN"),
  overallCondition: z.enum(["GOOD", "FAIR", "POOR", "UNKNOWN"]).default("UNKNOWN"),
  requiresTechnicalInspection: z.boolean().default(true),
});

export const advisorInputSchema = z
  .object({
    profile: customerProfileSchema,
    currentDevice: currentDeviceSchema.optional(),
  })
  .superRefine((input, context) => {
    const needsDevice =
      input.profile.objective === "REPAIR" || input.profile.objective === "TRADE_IN";

    if (needsDevice && !input.currentDevice) {
      context.addIssue({
        code: "custom",
        message: "Necesitamos los datos básicos de tu equipo para evaluar esta alternativa.",
        path: ["currentDevice"],
      });
    }
  });

export const productSchema = z.object({
  id: z.string().min(1),
  sku: z.string().min(1).optional(),
  model: z.string().min(1),
  generation: z.number().int().positive().optional(),
  tier: z.enum(IPHONE_TIERS).optional(),
  storageGb: z.number().int().positive(),
  condition: z.enum(["NEW", "USED"]),
  range: z.enum(["LOW", "MEDIUM", "HIGH"]).optional(),
  priceCop: z.number().int().positive().nullable(),
  priceValidated: z.boolean(),
  catalogApproved: z.boolean(),
  availability: z.enum(["AVAILABLE", "ILLUSTRATIVE", "UNAVAILABLE", "UNKNOWN"]),
  comparisonUnits: z.number().int().nonnegative().optional(),
  warrantyMonths: z.number().int().nonnegative().nullable().optional(),
  warrantyStatus: z.enum(["CONFIRMED", "PROJECTED", "NOT_AVAILABLE"]).optional(),
  grade: z.string().nullable().optional(),
  batteryHealth: z.number().int().min(0).max(100).nullable().optional(),
  batteryStatus: z.enum(["VERIFIED", "PENDING", "NOT_AVAILABLE"]).optional(),
  technicalStatus: z.enum(["VERIFIED", "PENDING", "NOT_AVAILABLE"]).optional(),
  imeiStatus: z.enum(["VERIFIED", "PENDING", "NOT_AVAILABLE"]).optional(),
  componentsStatus: z.enum(["VERIFIED", "PENDING", "NOT_AVAILABLE"]).optional(),
  displayRefreshHz: z.number().positive().optional(),
  cameraMegapixels: z.number().positive().optional(),
  source: z
    .object({
      label: z.string().min(1),
      reference: z.string().optional(),
      checkedAt: z.string().optional(),
    })
    .optional(),
});

export const repairOptionSchema = z.object({
  id: z.string(),
  label: z.string(),
  failureCategory: z.enum(["BATTERY", "SCREEN", "CAMERA", "CHARGING", "OTHER"]),
  estimatedCostCop: z.number().int().positive().nullable(),
  priceValidated: z.boolean(),
  catalogApproved: z.boolean(),
  requiresDiagnosis: z.boolean(),
  source: z
    .object({
      label: z.string().min(1),
      reference: z.string().optional(),
      checkedAt: z.string().optional(),
    })
    .optional(),
});

export const tradeInValueSchema = z.object({
  id: z.string().min(1),
  model: z.string(),
  storageGb: z.number().int().positive(),
  estimatedValueCop: z.number().int().positive().nullable(),
  priceValidated: z.boolean(),
  catalogApproved: z.boolean(),
  requiresInspection: z.boolean(),
  eligibleFunctionalities: z
    .array(z.enum(["FUNCTIONAL", "PARTIAL", "NOT_FUNCTIONAL", "UNKNOWN"]))
    .optional(),
  eligibleOverallConditions: z
    .array(z.enum(["GOOD", "FAIR", "POOR", "UNKNOWN"]))
    .optional(),
  source: z
    .object({
      label: z.string().min(1),
      reference: z.string().optional(),
      checkedAt: z.string().optional(),
    })
    .optional(),
});
