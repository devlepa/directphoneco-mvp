import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { ApiHttpError } from "./api";

const ADMIN_HEADER = "x-directphone-admin-key";

export function requireAdmin(request: Request): void {
  const expected = process.env.DIRECTPHONE_ADMIN_KEY?.trim();
  if (!expected) {
    throw new ApiHttpError(
      "ADMIN_NOT_CONFIGURED",
      "El acceso administrativo no está configurado.",
      503,
    );
  }

  const supplied = request.headers.get(ADMIN_HEADER) ?? "";
  const expectedDigest = createHash("sha256").update(expected, "utf8").digest();
  const suppliedDigest = createHash("sha256").update(supplied, "utf8").digest();
  const valid = timingSafeEqual(expectedDigest, suppliedDigest);

  if (!valid) {
    throw new ApiHttpError(
      "ADMIN_UNAUTHORIZED",
      "No tienes autorización para consultar esta información.",
      401,
    );
  }
}
