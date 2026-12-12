import {
  handleApiError,
  jsonData,
  parseJsonBody,
  parseSessionId,
} from "@/server/http/api";
import {
  getPilotRepository,
  saveResponsesRequestSchema,
} from "@/server/pilot";

type Context = { params: Promise<{ sessionId: string }> };

export async function PATCH(request: Request, context: Context): Promise<Response> {
  try {
    const { sessionId: rawSessionId } = await context.params;
    const sessionId = parseSessionId(rawSessionId);
    const input = await parseJsonBody(request, saveResponsesRequestSchema);
    const progress = getPilotRepository().saveProgress(sessionId, input);
    return jsonData(progress);
  } catch (error) {
    return handleApiError(error);
  }
}
