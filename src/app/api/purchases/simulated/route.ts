import { handleApiError, jsonData, parseJsonBody } from "@/server/http/api";
import {
  createSimulatedPurchaseRequestSchema,
  getPilotRepository,
} from "@/server/pilot";

export async function POST(request: Request): Promise<Response> {
  try {
    const input = await parseJsonBody(
      request,
      createSimulatedPurchaseRequestSchema,
    );
    const result = getPilotRepository().createSimulatedPurchase(input);
    return jsonData(result, result.created ? 201 : 200);
  } catch (error) {
    return handleApiError(error);
  }
}
