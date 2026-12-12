import { mkdirSync } from "node:fs";
import { dirname, isAbsolute, join, resolve } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { runMigrations } from "./migrations";

export type PilotDatabase = {
  db: DatabaseSync;
  path: string;
  schemaVersion: number;
};

type OpenPilotDatabaseOptions = {
  readOnly?: boolean;
};

export function resolvePilotDatabasePath(configuredPath?: string): string {
  const value = configuredPath?.trim() || process.env.DIRECTPHONE_DB_PATH?.trim();
  if (!value) return join(process.cwd(), "data", "directphone-co.sqlite3");
  if (value === ":memory:") return value;
  return isAbsolute(value) ? value : resolve(process.cwd(), value);
}

export function openPilotDatabase(
  configuredPath?: string,
  options: OpenPilotDatabaseOptions = {},
): PilotDatabase {
  const path = resolvePilotDatabasePath(configuredPath);
  if (options.readOnly && path === ":memory:") {
    throw new Error("Una verificación de solo lectura requiere un archivo SQLite.");
  }
  if (!options.readOnly && path !== ":memory:") {
    mkdirSync(dirname(path), { recursive: true });
  }

  const db = new DatabaseSync(path, {
    timeout: 5_000,
    readOnly: options.readOnly ?? false,
  });
  db.exec("PRAGMA foreign_keys = ON");
  db.exec("PRAGMA busy_timeout = 5000");
  if (!options.readOnly && path !== ":memory:") db.exec("PRAGMA journal_mode = WAL");

  if (options.readOnly) {
    const latest = db
      .prepare("SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations")
      .get() as { version: number };
    return { db, path, schemaVersion: Number(latest.version) };
  }

  return {
    db,
    path,
    schemaVersion: runMigrations(db),
  };
}

export function inTransaction<T>(db: DatabaseSync, operation: () => T): T {
  db.exec("BEGIN IMMEDIATE");
  try {
    const result = operation();
    db.exec("COMMIT");
    return result;
  } catch (error) {
    db.exec("ROLLBACK");
    throw error;
  }
}
