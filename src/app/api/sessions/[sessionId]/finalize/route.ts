import {
  handleApiError,
  jsonData,
  parseJsonBody,
  parseSessionId,
} from "@/server/http/api";
import {
  finalizeSessionRequestSchema,
  getPilotRepository,
} from "@/server/pilot";

type Context = { params: Promise<{ sessionId: string }> };

export async function POST(request: Request, context: Context): Promise<Response> {
  try {
    const { sessionId: rawSessionId } = await context.params;
    const sessionId = parseSessionId(rawSessionId);
    const input = await parseJsonBody(request, finalizeSessionRequestSchema);
    const progress = getPilotRepository().finalizeSession(sessionId, input);
    return jsonData(progress);
  } catch (error) {
    return handleApiError(error);
  }
}
