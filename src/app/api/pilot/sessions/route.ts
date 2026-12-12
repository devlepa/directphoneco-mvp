import { handleApiError, jsonData, parseJsonBody } from "@/server/http/api";
import {
  createSessionRequestSchema,
  getPilotRepository,
} from "@/server/pilot";

export async function POST(request: Request): Promise<Response> {
  try {
    const input = await parseJsonBody(request, createSessionRequestSchema);
    const session = getPilotRepository().createOrResumeSession(input);
    return jsonData(session, session.resumed ? 200 : 201);
  } catch (error) {
    return handleApiError(error);
  }
}
