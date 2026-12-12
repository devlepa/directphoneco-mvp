import { connection } from "next/server";
import { requireAdmin } from "@/server/http/admin-auth";
import { ApiHttpError, handleApiError } from "@/server/http/api";
import { getPilotRepository } from "@/server/pilot";

export async function GET(request: Request): Promise<Response> {
  // Keep Next's request-time control flow outside the application error boundary.
  await connection();

  try {
    requireAdmin(request);
    const format = new URL(request.url).searchParams.get("format") ?? "json";
    const repository = getPilotRepository();

    if (format === "csv") {
      return new Response(repository.exportPilotCsv(), {
        headers: {
          "Cache-Control": "no-store",
          "Content-Disposition": 'attachment; filename="directphone-piloto.csv"',
          "Content-Type": "text/csv; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    if (format === "xlsx") {
      const workbook = new Uint8Array(repository.exportPilotXlsx());
      return new Response(workbook, {
        headers: {
          "Cache-Control": "no-store",
          "Content-Disposition": 'attachment; filename="directphone-piloto.xlsx"',
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    if (format === "json") {
      return new Response(repository.exportPilotJson(), {
        headers: {
          "Cache-Control": "no-store",
          "Content-Disposition": 'attachment; filename="directphone-piloto.json"',
          "Content-Type": "application/json; charset=utf-8",
          "X-Content-Type-Options": "nosniff",
        },
      });
    }

    throw new ApiHttpError(
      "INVALID_EXPORT_FORMAT",
      "El formato de exportación debe ser json, csv o xlsx.",
      400,
    );
  } catch (error) {
    return handleApiError(error);
  }
}
