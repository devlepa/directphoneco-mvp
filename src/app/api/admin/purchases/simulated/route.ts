import { connection } from "next/server";
import { requireAdmin } from "@/server/http/admin-auth";
import { handleApiError, jsonData } from "@/server/http/api";
import { getPilotRepository } from "@/server/pilot";

export async function GET(request: Request): Promise<Response> {
  // Keep Next's request-time control flow outside the application error boundary.
  await connection();

  try {
    requireAdmin(request);
    return jsonData(getPilotRepository().getSimulatedPurchaseReport());
  } catch (error) {
    return handleApiError(error);
  }
}
