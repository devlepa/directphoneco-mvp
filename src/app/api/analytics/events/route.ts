import { handleApiError, jsonData, parseJsonBody } from "@/server/http/api";
import {
  getPilotRepository,
  recordCommerceEventRequestSchema,
} from "@/server/pilot";

export async function POST(request: Request): Promise<Response> {
  try {
    const input = await parseJsonBody(
      request,
      recordCommerceEventRequestSchema,
    );
    const result = getPilotRepository().recordCommerceEvent(input);
    return jsonData(result, result.created ? 201 : 200);
  } catch (error) {
    return handleApiError(error);
  }
}
