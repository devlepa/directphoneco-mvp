import {
  handleApiError,
  jsonData,
  parseJsonBody,
  parseSessionId,
} from "@/server/http/api";
import {
  getPilotRepository,
  recordEventRequestSchema,
} from "@/server/pilot";

type Context = { params: Promise<{ sessionId: string }> };

export async function POST(request: Request, context: Context): Promise<Response> {
  try {
    const { sessionId: rawSessionId } = await context.params;
    const sessionId = parseSessionId(rawSessionId);
    const input = await parseJsonBody(request, recordEventRequestSchema);
    const result = getPilotRepository().recordEvent(sessionId, input);
    return jsonData(result, result.created ? 201 : 200);
  } catch (error) {
    return handleApiError(error);
  }
}
