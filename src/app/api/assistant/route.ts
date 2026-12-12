import {
  handleApiError,
  jsonData,
  parseJsonBody,
} from "@/server/http/api";
import {
  answerCatalogAssistant,
  catalogAssistantRequestSchema,
} from "@/server/ai/catalog-assistant";

export async function POST(request: Request): Promise<Response> {
  try {
    const input = await parseJsonBody(request, catalogAssistantRequestSchema);
    const response = await answerCatalogAssistant(input);
    return jsonData(response);
  } catch (error) {
    return handleApiError(error);
  }
}
