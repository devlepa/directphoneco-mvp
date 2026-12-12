import {
  ApiHttpError,
  handleApiError,
  jsonData,
  parseJsonBody,
  parseSessionId,
} from "@/server/http/api";
import {
  generateRecommendationRequestSchema,
  generateServerRecommendationWithLlm,
} from "@/server/advisor/recommendation";
import { createOllamaRecommendationClient } from "@/server/ai/ollama-recommendation-client";
import { readRecommendationLlmConfig } from "@/server/ai/recommendation-enricher";
import { getPilotRepository } from "@/server/pilot";

type Context = { params: Promise<{ sessionId: string }> };

export async function POST(request: Request, context: Context): Promise<Response> {
  try {
    const { sessionId: rawSessionId } = await context.params;
    const sessionId = parseSessionId(rawSessionId);
    const requestData = await parseJsonBody(
      request,
      generateRecommendationRequestSchema,
    );

    if (requestData.input.profile.sessionId !== sessionId) {
      throw new ApiHttpError(
        "SESSION_ID_MISMATCH",
        "La sesión de las respuestas no coincide con la ruta solicitada.",
        400,
      );
    }

    const llmConfig = readRecommendationLlmConfig();
    const llmClient =
      llmConfig.mode === "off" ? null : createOllamaRecommendationClient();
    const { recommendation, persistedRecommendation } =
      await generateServerRecommendationWithLlm(
        requestData.input,
        requestData.responses,
        llmClient,
        llmConfig,
      );
    const progress = getPilotRepository().saveProgress(sessionId, {
      responses: requestData.responses,
      recommendation: persistedRecommendation,
      idempotencyKey: requestData.idempotencyKey,
    });

    return jsonData({ progress, recommendation });
  } catch (error) {
    return handleApiError(error);
  }
}
