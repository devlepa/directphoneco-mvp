import "server-only";
import type { RecommendationLlmClient } from "./recommendation-enricher";
import {
  createOllamaRecommendationClientCore,
  resolveOllamaUrl,
} from "./ollama-recommendation-client-core";

export function createOllamaRecommendationClient(
  environment: Record<string, string | undefined> = process.env,
): RecommendationLlmClient | null {
  const baseUrl = resolveOllamaUrl(environment.DIRECTPHONE_OLLAMA_URL);
  return baseUrl ? createOllamaRecommendationClientCore(baseUrl) : null;
}
