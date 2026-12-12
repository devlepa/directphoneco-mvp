import { connection } from "next/server";
import { handleApiError, jsonData } from "@/server/http/api";
import { getPilotRepository } from "@/server/pilot";

export async function GET(): Promise<Response> {
  // Keep Next's prerender bail-out outside the application error boundary.
  // `connection()` uses framework control flow during the production build.
  await connection();

  try {
    const participants = getPilotRepository().listParticipants();
    return jsonData({ participants });
  } catch (error) {
    return handleApiError(error);
  }
}
