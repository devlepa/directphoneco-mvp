import "server-only";
import { z } from "zod";
import { isPilotDomainError } from "../pilot/errors";

const MAX_JSON_BYTES = 64 * 1024;

export class ApiHttpError extends Error {
  constructor(
    public readonly code: string,
    message: string,
    public readonly status: number,
    public readonly fields?: Record<string, string[]>,
  ) {
    super(message);
    this.name = "ApiHttpError";
  }
}

export async function parseJsonBody<T>(
  request: Request,
  schema: z.ZodType<T>,
): Promise<T> {
  const contentType = request.headers.get("content-type")?.toLowerCase() ?? "";
  if (!contentType.includes("application/json")) {
    throw new ApiHttpError(
      "UNSUPPORTED_MEDIA_TYPE",
      "La solicitud debe usar Content-Type application/json.",
      415,
    );
  }

  const text = await request.text();
  if (Buffer.byteLength(text, "utf8") > MAX_JSON_BYTES) {
    throw new ApiHttpError(
      "PAYLOAD_TOO_LARGE",
      "La solicitud supera el tamaño permitido.",
      413,
    );
  }

  let value: unknown;
  try {
    value = JSON.parse(text);
  } catch {
    throw new ApiHttpError("INVALID_JSON", "El cuerpo JSON no es válido.", 400);
  }
  return schema.parse(value);
}

export function jsonData<T>(data: T, status = 200): Response {
  return Response.json(
    { data },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}

export function handleApiError(error: unknown): Response {
  if (error instanceof ApiHttpError) {
    return errorResponse(error.code, error.message, error.status, error.fields);
  }

  if (isPilotDomainError(error)) {
    return errorResponse(error.code, error.message, error.status);
  }

  if (error instanceof z.ZodError) {
    const fields: Record<string, string[]> = {};
    for (const issue of error.issues) {
      const path = issue.path.length > 0 ? issue.path.join(".") : "request";
      fields[path] ??= [];
      fields[path].push(issue.message);
    }
    return errorResponse(
      "VALIDATION_ERROR",
      "Revisa los datos enviados.",
      400,
      fields,
    );
  }

  console.error(
    "[pilot-api] error inesperado:",
    error instanceof Error ? error.name : typeof error,
  );
  return errorResponse(
    "INTERNAL_ERROR",
    "No fue posible completar la solicitud.",
    500,
  );
}

export function parseSessionId(value: string): string {
  const parsed = z.uuid().safeParse(value);
  if (!parsed.success) {
    throw new ApiHttpError(
      "INVALID_SESSION_ID",
      "El identificador de sesión no es válido.",
      400,
    );
  }
  return parsed.data;
}

function errorResponse(
  code: string,
  message: string,
  status: number,
  fields?: Record<string, string[]>,
): Response {
  return Response.json(
    { error: { code, message, ...(fields ? { fields } : {}) } },
    {
      status,
      headers: {
        "Cache-Control": "no-store",
        "X-Content-Type-Options": "nosniff",
      },
    },
  );
}
