import { z } from "zod";
import { PILOT_NOTICE_VERSION } from "@/config/pilot-notice";
import { hasCommonContactOrIdentifierPattern } from "@/lib/privacy";

export const participantCodeSchema = z.enum([
  "SA-01",
  "SA-02",
  "SA-03",
  "EAN-01",
  "EAN-02",
  "EAN-03",
  "USTA-01",
  "USTA-02",
  "USTA-03",
]);

export const universitySchema = z.enum([
  "SERGIO_ARBOLEDA",
  "EAN",
  "SANTO_TOMAS",
]);

export const participantStatusSchema = z.enum([
  "available",
  "in_progress",
  "completed",
]);

export const sessionModalitySchema = z.enum(["pilot", "demo", "test"]);
export const sessionStateSchema = z.enum([
  "started",
  "in_progress",
  "completed",
  "error",
]);

export const requestedRouteSchema = z.enum([
  "BUY",
  "REPAIR",
  "TRADE_IN",
  "UNSURE",
]);

export const recommendationRouteSchema = z.enum([
  "BUY_NEW",
  "BUY_USED",
  "REPAIR",
  "TRADE_IN",
]);

export const purchaseSourceSchema = z.enum([
  "PRODUCT_DETAIL",
  "RECOMMENDATION_PRIMARY",
  "RECOMMENDATION_ALTERNATIVE",
]);

export const commerceAnalyticsSourceSchema = z.enum([
  "GLOBAL_CTA",
  ...purchaseSourceSchema.options,
]);

export const commerceEventTypeSchema = z.enum([
  "PAGE_VIEW",
  "PURCHASE_CTA_OPENED",
]);

export const priceTypeSchema = z.enum(["catalog", "estimated", "pending"]);

export const recommendationNarrativeSourceSchema = z.enum([
  "deterministic",
  "llm",
]);

export const recommendationLlmMetadataSchema = z
  .object({
    provider: z.enum(["ollama", "openai"]),
    model: z.string().trim().min(1).max(80),
    promptVersion: z.string().trim().min(1).max(64),
    mode: z.enum(["shadow", "assist"]),
    status: z.enum(["success", "fallback"]),
    latencyMs: z.number().int().nonnegative().max(120_000),
    inputTokens: z.number().int().nonnegative().max(1_000_000).optional(),
    outputTokens: z.number().int().nonnegative().max(1_000_000).optional(),
    fallbackReason: z.string().trim().min(1).max(80).optional(),
  })
  .strict();

export const progressResponsesSchema = z
  .object({
    routeRequested: requestedRouteSchema.optional(),
    devicePurpose: z
      .string()
      .trim()
      .min(1)
      .max(120)
      .refine((value) => !hasCommonContactOrIdentifierPattern(value), {
        message:
          "Describe la necesidad sin correo, teléfono, enlace, documento ni IMEI.",
      })
      .optional(),
    budgetCop: z
      .number()
      .int()
      .positive()
      .max(30_000_000, "El presupuesto máximo permitido es $30.000.000.")
      .optional(),
    primaryUse: z
      .enum(["BASIC", "STUDY", "WORK", "CAMERA", "GAMING", "OTHER"])
      .optional(),
    priority: z
      .enum(["PRICE", "WARRANTY", "PERFORMANCE", "CAMERA", "LONGEVITY"])
      .optional(),
    urgency: z
      .enum(["IMMEDIATE", "SOON", "FLEXIBLE", "EXPLORING"])
      .optional(),
    conditionPreference: z
      .enum(["NEW", "CERTIFIED_USED", "INDIFFERENT"])
      .optional(),
    hasCurrentIphone: z.boolean().nullable().optional(),
    currentModel: z.string().trim().min(1).max(80).nullable().optional(),
    currentStorageGb: z.number().int().positive().max(2048).nullable().optional(),
    physicalCondition: z
      .enum(["GOOD", "WORN", "DAMAGED", "UNKNOWN"])
      .nullable()
      .optional(),
    batteryDeclared: z.number().int().min(0).max(100).nullable().optional(),
    declaredProblems: z
      .array(z.enum(["BATTERY", "SCREEN", "CAMERA", "CHARGING", "OTHER"]))
      .max(5)
      .optional(),
    deviceOperation: z
      .enum(["WORKING", "PARTIAL", "NOT_WORKING", "UNKNOWN"])
      .nullable()
      .optional(),
    generalCondition: z
      .enum(["GOOD", "WORN", "DAMAGED", "UNKNOWN"])
      .nullable()
      .optional(),
    schemaVersion: z.string().trim().min(1).max(32).default("1.0.0"),
  })
  .strict();

export const completeResponsesSchema = progressResponsesSchema
  .required({
    routeRequested: true,
    budgetCop: true,
    primaryUse: true,
    priority: true,
    urgency: true,
    conditionPreference: true,
  })
  .superRefine((responses, context) => {
    if (
      (responses.routeRequested === "REPAIR" ||
        responses.routeRequested === "TRADE_IN") &&
      responses.hasCurrentIphone !== true
    ) {
      context.addIssue({
        code: "custom",
        path: ["hasCurrentIphone"],
        message: "Esta ruta requiere declarar un iPhone actual.",
      });
    }

    if (
      responses.hasCurrentIphone === true &&
      (!("currentModel" in responses) || !("currentStorageGb" in responses))
    ) {
      context.addIssue({
        code: "custom",
        path: ["currentModel"],
        message:
          "Declara el modelo y la capacidad del equipo actual, usando null cuando se desconozcan.",
      });
    }

    if (
      (responses.hasCurrentIphone === false ||
        responses.hasCurrentIphone === null) &&
      (responses.currentModel != null ||
        responses.currentStorageGb != null ||
        responses.physicalCondition != null ||
        responses.batteryDeclared != null ||
        (responses.declaredProblems?.length ?? 0) > 0 ||
        responses.deviceOperation != null ||
        responses.generalCondition != null)
    ) {
      context.addIssue({
        code: "custom",
        path: ["hasCurrentIphone"],
        message:
          "Una respuesta sin iPhone actual no puede conservar datos de un equipo anterior.",
      });
    }
  });

export const evaluatedAlternativeSchema = z
  .object({
    route: recommendationRouteSchema,
    priorityRank: z.number().int().min(1).max(4).optional(),
    status: z.enum([
      "recommendable",
      "conditioned",
      "not_evaluable",
      "not_eligible",
    ]),
    productId: z.string().trim().min(1).max(100).nullable().optional(),
    priceCop: z.number().int().nonnegative().nullable(),
    priceType: priceTypeSchema,
    reasons: z.array(z.string().trim().min(1).max(280)).min(1).max(12),
    restrictions: z.array(z.string().trim().min(1).max(280)).max(12),
    requiresHumanReview: z.boolean(),
  })
  .strict()
  .superRefine((alternative, context) => {
    if (alternative.priceType !== "pending" && alternative.priceCop === null) {
      context.addIssue({
        code: "custom",
        path: ["priceCop"],
        message: "Un precio de catálogo o estimado debe incluir un valor.",
      });
    }
  });

export const recommendationInputSchema = z
  .object({
    primaryRoute: recommendationRouteSchema,
    recommendedProductId: z.string().trim().min(1).max(100).nullable().optional(),
    alternativesEvaluated: z.array(evaluatedAlternativeSchema).length(4),
    reasons: z.array(z.string().trim().min(1).max(280)).min(1).max(12),
    restrictions: z.array(z.string().trim().min(1).max(280)).max(12),
    displayedPriceCop: z.number().int().nonnegative().nullable(),
    priceType: priceTypeSchema,
    requiresHumanReview: z.boolean(),
    ruleVersion: z.string().trim().min(1).max(64),
    catalogVersion: z.string().trim().min(1).max(128),
    narrativeSource: recommendationNarrativeSourceSchema.default("deterministic"),
    llmMetadata: recommendationLlmMetadataSchema.nullable().default(null),
  })
  .strict()
  .superRefine((recommendation, context) => {
    const routes = new Set(
      recommendation.alternativesEvaluated.map((alternative) => alternative.route),
    );

    for (const route of recommendationRouteSchema.options) {
      if (!routes.has(route)) {
        context.addIssue({
          code: "custom",
          path: ["alternativesEvaluated"],
          message: `Falta evaluar la ruta ${route}.`,
        });
      }
    }

    const rankedAlternatives = recommendation.alternativesEvaluated.filter(
      (alternative) => alternative.priorityRank !== undefined,
    );
    if (rankedAlternatives.length > 0) {
      const ranks = recommendation.alternativesEvaluated.map(
        (alternative) => alternative.priorityRank,
      );
      const validRanks =
        rankedAlternatives.length === 4 &&
        ranks.every((rank, index) => rank === index + 1);
      if (!validRanks) {
        context.addIssue({
          code: "custom",
          path: ["alternativesEvaluated"],
          message:
            "El orden de prioridad debe incluir las cuatro posiciones consecutivas.",
        });
      }
      if (
        recommendation.alternativesEvaluated[0]?.route !==
        recommendation.primaryRoute
      ) {
        context.addIssue({
          code: "custom",
          path: ["primaryRoute"],
          message: "La ruta principal debe ocupar la primera prioridad.",
        });
      }
    }

    if (
      recommendation.priceType !== "pending" &&
      recommendation.displayedPriceCop === null
    ) {
      context.addIssue({
        code: "custom",
        path: ["displayedPriceCop"],
        message: "Un precio de catálogo o estimado debe incluir un valor.",
      });
    }

    if (
      recommendation.narrativeSource === "llm" &&
      (!recommendation.llmMetadata ||
        recommendation.llmMetadata.mode !== "assist" ||
        recommendation.llmMetadata.status !== "success")
    ) {
      context.addIssue({
        code: "custom",
        path: ["llmMetadata"],
        message:
          "Una explicación LLM requiere metadata de ejecución asistida exitosa.",
      });
    }

    if (
      recommendation.llmMetadata?.mode === "shadow" &&
      recommendation.narrativeSource !== "deterministic"
    ) {
      context.addIssue({
        code: "custom",
        path: ["narrativeSource"],
        message: "El modo sombra no puede reemplazar la explicación determinista.",
      });
    }

    if (
      recommendation.llmMetadata?.status === "fallback" &&
      recommendation.narrativeSource !== "deterministic"
    ) {
      context.addIssue({
        code: "custom",
        path: ["narrativeSource"],
        message: "Un fallback debe conservar la explicación determinista.",
      });
    }

    const primary = recommendation.alternativesEvaluated.find(
      (alternative) => alternative.route === recommendation.primaryRoute,
    );
    if (primary) {
      const coherenceChecks = [
        {
          matches:
            (recommendation.recommendedProductId ?? null) ===
            (primary.productId ?? null),
          path: "recommendedProductId",
          message: "El producto recomendado no coincide con la alternativa principal.",
        },
        {
          matches: recommendation.displayedPriceCop === primary.priceCop,
          path: "displayedPriceCop",
          message: "El precio mostrado no coincide con la alternativa principal.",
        },
        {
          matches: recommendation.priceType === primary.priceType,
          path: "priceType",
          message: "El tipo de precio no coincide con la alternativa principal.",
        },
        {
          matches:
            recommendation.requiresHumanReview === primary.requiresHumanReview,
          path: "requiresHumanReview",
          message: "La revisión humana no coincide con la alternativa principal.",
        },
      ];
      for (const check of coherenceChecks) {
        if (!check.matches) {
          context.addIssue({
            code: "custom",
            path: [check.path],
            message: check.message,
          });
        }
      }
    }
  });

export const eventTypeSchema = z.enum([
  "SESSION_STARTED",
  "ROUTE_SELECTED",
  "INFORMATION_CONFIRMED",
  "RECOMMENDATION_GENERATED",
  "RESULT_VIEWED",
  "WHATSAPP_PREPARED",
  "WHATSAPP_OPENED",
  "SESSION_COMPLETED",
  "ERROR",
]);

export const publicEventTypeSchema = z.enum([
  "ROUTE_SELECTED",
  "INFORMATION_CONFIRMED",
  "RESULT_VIEWED",
  "WHATSAPP_PREPARED",
  "WHATSAPP_OPENED",
  "ERROR",
]);

export const eventStageSchema = z.enum([
  "START",
  "NEEDS",
  "BUDGET",
  "DEVICE",
  "CONFIRMATION",
  "RESULT",
  "WHATSAPP",
  "FINALIZATION",
  "SYSTEM",
]);

export const eventDataSchema = z
  .object({
    requestedRoute: requestedRouteSchema.optional(),
    primaryRoute: recommendationRouteSchema.optional(),
    route: recommendationRouteSchema.optional(),
    productId: z.string().trim().min(1).max(100).optional(),
    interaction: z.enum(["copy", "open"]).optional(),
    errorCode: z.string().trim().regex(/^[A-Z0-9_:-]+$/).max(80).optional(),
  })
  .strict();

export const createSessionRequestSchema = z
  .object({
    modality: sessionModalitySchema,
    participantCode: participantCodeSchema.optional(),
    clientRequestId: z.uuid(),
    appVersion: z.string().trim().min(1).max(64).default("0.1.0"),
    restartIncomplete: z.boolean().default(false),
    noticeAcknowledged: z.literal(true).optional(),
    noticeVersion: z.literal(PILOT_NOTICE_VERSION).optional(),
  })
  .strict()
  .superRefine((input, context) => {
    if (input.modality === "pilot" && !input.participantCode) {
      context.addIssue({
        code: "custom",
        path: ["participantCode"],
        message: "El código de participante es obligatorio en modalidad piloto.",
      });
    }

    if (
      input.modality === "pilot" &&
      (input.noticeAcknowledged !== true ||
        input.noticeVersion !== PILOT_NOTICE_VERSION)
    ) {
      context.addIssue({
        code: "custom",
        path: ["noticeAcknowledged"],
        message:
          "Confirma el aviso académico vigente antes de iniciar o reanudar el piloto.",
      });
    }

    if (input.modality !== "pilot" && input.participantCode) {
      context.addIssue({
        code: "custom",
        path: ["participantCode"],
        message: "Los códigos académicos solo se usan en modalidad piloto.",
      });
    }

    if (
      input.modality !== "pilot" &&
      (input.noticeAcknowledged !== undefined || input.noticeVersion !== undefined)
    ) {
      context.addIssue({
        code: "custom",
        path: ["noticeAcknowledged"],
        message: "El acuse del aviso académico solo corresponde a sesiones piloto.",
      });
    }
  });

export const saveProgressRequestSchema = z
  .object({
    responses: progressResponsesSchema.optional(),
    recommendation: recommendationInputSchema.optional(),
    idempotencyKey: z.uuid(),
  })
  .strict()
  .refine((value) => value.responses || value.recommendation, {
    message: "Incluye respuestas o recomendación para guardar.",
  });

export const saveResponsesRequestSchema = z
  .object({
    responses: progressResponsesSchema,
    idempotencyKey: z.uuid(),
  })
  .strict();

export const recordEventRequestSchema = z
  .object({
    type: publicEventTypeSchema,
    stage: eventStageSchema,
    data: eventDataSchema.default({}),
    idempotencyKey: z.uuid(),
  })
  .strict()
  .superRefine((event, context) => {
    if (event.type === "ROUTE_SELECTED" && !event.data.requestedRoute) {
      context.addIssue({
        code: "custom",
        path: ["data", "requestedRoute"],
        message: "El evento de selección debe indicar la ruta solicitada.",
      });
    }
    if (event.type === "ERROR" && !event.data.errorCode) {
      context.addIssue({
        code: "custom",
        path: ["data", "errorCode"],
        message: "El evento de error debe incluir un código no sensible.",
      });
    }
    if (
      event.type === "WHATSAPP_PREPARED" &&
      event.data.interaction !== "copy"
    ) {
      context.addIssue({
        code: "custom",
        path: ["data", "interaction"],
        message: "La preparación de WhatsApp debe registrarse como copia.",
      });
    }
    if (event.type === "WHATSAPP_OPENED" && event.data.interaction !== "open") {
      context.addIssue({
        code: "custom",
        path: ["data", "interaction"],
        message: "La apertura de WhatsApp debe registrarse como apertura.",
      });
    }
  });

export const finalizeSessionRequestSchema = z
  .object({
    resultViewed: z.literal(true),
    idempotencyKey: z.uuid(),
  })
  .strict();

const publicPathSchema = z
  .string()
  .trim()
  .min(1)
  .max(200)
  .regex(/^\/(?!\/)[^?#\u0000-\u001f\u007f]*$/u, {
    message: "La ruta pública no es válida.",
  })
  .refine(
    (path) =>
      path !== "/admin" &&
      !path.startsWith("/admin/") &&
      path !== "/api" &&
      !path.startsWith("/api/"),
    { message: "La ruta administrativa o de API no se puede medir." },
  );

export const recordCommerceEventRequestSchema = z
  .object({
    visitorId: z.uuid(),
    visitId: z.uuid(),
    type: commerceEventTypeSchema,
    path: publicPathSchema,
    productId: z.string().trim().min(1).max(100).optional(),
    source: commerceAnalyticsSourceSchema.optional(),
    idempotencyKey: z.uuid(),
  })
  .strict()
  .superRefine((event, context) => {
    if (event.type === "PAGE_VIEW") {
      if (event.productId !== undefined) {
        context.addIssue({
          code: "custom",
          path: ["productId"],
          message: "Una vista de página no debe indicar producto.",
        });
      }
      if (event.source !== undefined) {
        context.addIssue({
          code: "custom",
          path: ["source"],
          message: "Una vista de página no debe indicar origen comercial.",
        });
      }
      return;
    }

    if (!event.source) {
      context.addIssue({
        code: "custom",
        path: ["source"],
        message: "La apertura del botón debe indicar su origen.",
      });
      return;
    }

    if (event.source === "GLOBAL_CTA" && event.productId !== undefined) {
      context.addIssue({
        code: "custom",
        path: ["productId"],
        message: "El botón global no debe atribuirse a un producto.",
      });
    }
    if (event.source !== "GLOBAL_CTA" && event.productId === undefined) {
      context.addIssue({
        code: "custom",
        path: ["productId"],
        message: "El botón de producto debe indicar la referencia.",
      });
    }
  });

export const createSimulatedPurchaseRequestSchema = z
  .object({
    productId: z.string().trim().min(1).max(100),
    source: purchaseSourceSchema,
    sessionId: z.uuid().optional(),
    visitorId: z.uuid().optional(),
    budgetConfirmed: z.boolean().optional(),
    idempotencyKey: z.uuid(),
  })
  .strict()
  .superRefine((input, context) => {
    if (input.source === "PRODUCT_DETAIL" && input.sessionId) {
      context.addIssue({
        code: "custom",
        path: ["sessionId"],
        message:
          "Una compra originada en la ficha no debe atribuirse a una sesión.",
      });
    }
    if (input.source !== "PRODUCT_DETAIL" && !input.sessionId) {
      context.addIssue({
        code: "custom",
        path: ["sessionId"],
        message:
          "Una compra originada en la recomendación debe indicar la sesión.",
      });
    }
  });

export type ParticipantCode = z.infer<typeof participantCodeSchema>;
export type University = z.infer<typeof universitySchema>;
export type ParticipantStatus = z.infer<typeof participantStatusSchema>;
export type SessionModality = z.infer<typeof sessionModalitySchema>;
export type SessionState = z.infer<typeof sessionStateSchema>;
export type RequestedRoute = z.infer<typeof requestedRouteSchema>;
export type RecommendationRoute = z.infer<typeof recommendationRouteSchema>;
export type PurchaseSource = z.infer<typeof purchaseSourceSchema>;
export type CommerceAnalyticsSource = z.infer<
  typeof commerceAnalyticsSourceSchema
>;
export type CommerceEventType = z.infer<typeof commerceEventTypeSchema>;
export type RecommendationNarrativeSource = z.infer<
  typeof recommendationNarrativeSourceSchema
>;
export type RecommendationLlmMetadata = z.infer<
  typeof recommendationLlmMetadataSchema
>;
export type ProgressResponses = z.infer<typeof progressResponsesSchema>;
export type CompleteResponses = z.infer<typeof completeResponsesSchema>;
export type RecommendationInput = z.infer<typeof recommendationInputSchema>;
export type EventType = z.infer<typeof eventTypeSchema>;
export type EventStage = z.infer<typeof eventStageSchema>;
export type EventData = z.infer<typeof eventDataSchema>;
export type CreateSessionRequest = z.infer<typeof createSessionRequestSchema>;
export type SaveProgressRequest = z.infer<typeof saveProgressRequestSchema>;
export type SaveResponsesRequest = z.infer<typeof saveResponsesRequestSchema>;
export type RecordEventRequest = z.infer<typeof recordEventRequestSchema>;
export type FinalizeSessionRequest = z.infer<typeof finalizeSessionRequestSchema>;
export type RecordCommerceEventRequest = z.infer<
  typeof recordCommerceEventRequestSchema
>;
export type CreateSimulatedPurchaseRequest = z.infer<
  typeof createSimulatedPurchaseRequestSchema
>;
