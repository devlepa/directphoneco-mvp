import { connection } from "next/server";
import { handleApiError, jsonData, parseSessionId } from "@/server/http/api";
import { getPilotRepository } from "@/server/pilot";

type Context = { params: Promise<{ sessionId: string }> };

export async function GET(_request: Request, context: Context): Promise<Response> {
  // Keep Next's request-time control flow outside the application error boundary.
  await connection();

  try {
    const { sessionId: rawSessionId } = await context.params;
    const sessionId = parseSessionId(rawSessionId);
    const progress = getPilotRepository().requireSessionProgress(sessionId);
    return jsonData(progress);
  } catch (error) {
    return handleApiError(error);
  }
}
