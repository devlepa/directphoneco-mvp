import type { DatabaseSync } from "node:sqlite";

type Migration = {
  version: number;
  name: string;
  sql: string;
};

const migrations: Migration[] = [
  {
    version: 1,
    name: "pilot_core",
    sql: `
      CREATE TABLE IF NOT EXISTS pilot_participants (
        id INTEGER PRIMARY KEY,
        code TEXT NOT NULL UNIQUE,
        university TEXT NOT NULL CHECK (university IN ('SERGIO_ARBOLEDA', 'EAN', 'SANTO_TOMAS')),
        status TEXT NOT NULL DEFAULT 'available' CHECK (status IN ('available', 'in_progress', 'completed')),
        created_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS sessions (
        id TEXT PRIMARY KEY,
        participant_id INTEGER REFERENCES pilot_participants(id) ON UPDATE RESTRICT ON DELETE RESTRICT,
        modality TEXT NOT NULL CHECK (modality IN ('pilot', 'demo', 'test')),
        started_at TEXT NOT NULL,
        finished_at TEXT,
        updated_at TEXT NOT NULL,
        state TEXT NOT NULL CHECK (state IN ('started', 'in_progress', 'completed', 'error')),
        app_version TEXT NOT NULL,
        client_request_id TEXT NOT NULL UNIQUE,
        closed_reason TEXT,
        CHECK (
          (modality = 'pilot' AND participant_id IS NOT NULL) OR
          (modality IN ('demo', 'test') AND participant_id IS NULL)
        )
      ) STRICT;

      CREATE UNIQUE INDEX IF NOT EXISTS sessions_one_completed_pilot
        ON sessions(participant_id)
        WHERE modality = 'pilot' AND state = 'completed';

      CREATE UNIQUE INDEX IF NOT EXISTS sessions_one_active_pilot
        ON sessions(participant_id)
        WHERE modality = 'pilot' AND state IN ('started', 'in_progress');

      CREATE INDEX IF NOT EXISTS sessions_modality_state
        ON sessions(modality, state);

      CREATE TABLE IF NOT EXISTS responses (
        session_id TEXT PRIMARY KEY REFERENCES sessions(id) ON UPDATE RESTRICT ON DELETE CASCADE,
        requested_route TEXT CHECK (requested_route IN ('BUY', 'REPAIR', 'TRADE_IN', 'UNSURE')),
        device_purpose TEXT,
        budget_cop INTEGER CHECK (budget_cop IS NULL OR budget_cop > 0),
        primary_use TEXT CHECK (primary_use IS NULL OR primary_use IN ('BASIC', 'STUDY', 'WORK', 'CAMERA', 'GAMING', 'OTHER')),
        priority TEXT CHECK (priority IS NULL OR priority IN ('PRICE', 'WARRANTY', 'PERFORMANCE', 'CAMERA', 'LONGEVITY')),
        urgency TEXT CHECK (urgency IS NULL OR urgency IN ('IMMEDIATE', 'SOON', 'FLEXIBLE', 'EXPLORING')),
        condition_preference TEXT CHECK (condition_preference IS NULL OR condition_preference IN ('NEW', 'CERTIFIED_USED', 'INDIFFERENT')),
        has_current_iphone INTEGER CHECK (has_current_iphone IS NULL OR has_current_iphone IN (0, 1)),
        current_model TEXT,
        current_storage_gb INTEGER CHECK (current_storage_gb IS NULL OR current_storage_gb > 0),
        physical_condition TEXT CHECK (physical_condition IS NULL OR physical_condition IN ('GOOD', 'WORN', 'DAMAGED', 'UNKNOWN')),
        battery_declared INTEGER CHECK (battery_declared IS NULL OR battery_declared BETWEEN 0 AND 100),
        declared_problems_json TEXT NOT NULL DEFAULT '[]' CHECK (json_valid(declared_problems_json)),
        device_operation TEXT CHECK (device_operation IS NULL OR device_operation IN ('WORKING', 'PARTIAL', 'NOT_WORKING', 'UNKNOWN')),
        general_condition TEXT CHECK (general_condition IS NULL OR general_condition IN ('GOOD', 'WORN', 'DAMAGED', 'UNKNOWN')),
        schema_version TEXT NOT NULL,
        updated_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS recommendations (
        session_id TEXT PRIMARY KEY REFERENCES sessions(id) ON UPDATE RESTRICT ON DELETE CASCADE,
        primary_route TEXT NOT NULL CHECK (primary_route IN ('BUY_NEW', 'BUY_USED', 'REPAIR', 'TRADE_IN')),
        recommended_product_id TEXT,
        alternatives_evaluated_json TEXT NOT NULL CHECK (json_valid(alternatives_evaluated_json)),
        reasons_json TEXT NOT NULL CHECK (json_valid(reasons_json)),
        restrictions_json TEXT NOT NULL CHECK (json_valid(restrictions_json)),
        displayed_price_cop INTEGER CHECK (displayed_price_cop IS NULL OR displayed_price_cop >= 0),
        price_type TEXT NOT NULL CHECK (price_type IN ('catalog', 'estimated', 'pending')),
        requires_human_review INTEGER NOT NULL CHECK (requires_human_review IN (0, 1)),
        rule_version TEXT NOT NULL,
        catalog_version TEXT NOT NULL,
        generated_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS session_events (
        id INTEGER PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES sessions(id) ON UPDATE RESTRICT ON DELETE CASCADE,
        event_type TEXT NOT NULL CHECK (event_type IN (
          'SESSION_STARTED', 'ROUTE_SELECTED', 'INFORMATION_CONFIRMED',
          'RECOMMENDATION_GENERATED', 'RESULT_VIEWED', 'WHATSAPP_PREPARED',
          'WHATSAPP_OPENED', 'SESSION_COMPLETED', 'ERROR'
        )),
        stage TEXT NOT NULL CHECK (stage IN (
          'START', 'NEEDS', 'BUDGET', 'DEVICE', 'CONFIRMATION',
          'RESULT', 'WHATSAPP', 'FINALIZATION', 'SYSTEM'
        )),
        occurred_at TEXT NOT NULL,
        data_json TEXT NOT NULL DEFAULT '{}' CHECK (json_valid(data_json)),
        idempotency_key TEXT NOT NULL,
        UNIQUE (session_id, idempotency_key)
      ) STRICT;

      CREATE INDEX IF NOT EXISTS session_events_session_type
        ON session_events(session_id, event_type);
    `,
  },
  {
    version: 2,
    name: "session_request_idempotency_keys",
    sql: `
      CREATE TABLE IF NOT EXISTS session_request_keys (
        request_id TEXT PRIMARY KEY,
        session_id TEXT NOT NULL REFERENCES sessions(id) ON UPDATE RESTRICT ON DELETE CASCADE,
        created_at TEXT NOT NULL
      ) STRICT;

      INSERT OR IGNORE INTO session_request_keys (request_id, session_id, created_at)
      SELECT client_request_id, id, started_at
      FROM sessions;

      CREATE INDEX IF NOT EXISTS session_request_keys_session
        ON session_request_keys(session_id);
    `,
  },
  {
    version: 3,
    name: "recommendation_llm_audit",
    sql: `
      ALTER TABLE recommendations
        ADD COLUMN narrative_source TEXT NOT NULL DEFAULT 'deterministic'
        CHECK (narrative_source IN ('deterministic', 'llm'));

      ALTER TABLE recommendations
        ADD COLUMN llm_metadata_json TEXT
        CHECK (llm_metadata_json IS NULL OR json_valid(llm_metadata_json));
    `,
  },
  {
    version: 4,
    name: "pilot_notice_acknowledgement",
    sql: `
      ALTER TABLE sessions
        ADD COLUMN notice_acknowledged INTEGER NOT NULL DEFAULT 0
        CHECK (notice_acknowledged IN (0, 1));

      ALTER TABLE sessions
        ADD COLUMN notice_acknowledged_at TEXT;

      ALTER TABLE sessions
        ADD COLUMN notice_version TEXT
        CHECK (notice_version IS NULL OR length(trim(notice_version)) BETWEEN 1 AND 64);

      ALTER TABLE sessions
        ADD COLUMN notice_content_hash TEXT
        CHECK (
          notice_content_hash IS NULL OR
          (
            length(notice_content_hash) = 64 AND
            notice_content_hash NOT GLOB '*[^0-9a-f]*'
          )
        );
    `,
  },
  {
    version: 5,
    name: "request_idempotency_hardening",
    sql: `
      ALTER TABLE session_request_keys
        ADD COLUMN payload_hash TEXT
        CHECK (
          payload_hash IS NULL OR
          (
            length(payload_hash) = 64 AND
            payload_hash NOT GLOB '*[^0-9a-f]*'
          )
        );

      CREATE TABLE IF NOT EXISTS progress_request_keys (
        session_id TEXT NOT NULL REFERENCES sessions(id) ON UPDATE RESTRICT ON DELETE CASCADE,
        idempotency_key TEXT NOT NULL,
        payload_hash TEXT NOT NULL CHECK (
          length(payload_hash) = 64 AND
          payload_hash NOT GLOB '*[^0-9a-f]*'
        ),
        created_at TEXT NOT NULL,
        PRIMARY KEY (session_id, idempotency_key)
      ) STRICT;
    `,
  },
  {
    version: 6,
    name: "simulated_purchases",
    sql: `
      CREATE TABLE IF NOT EXISTS simulated_purchases (
        id TEXT PRIMARY KEY,
        session_id TEXT REFERENCES sessions(id) ON UPDATE RESTRICT ON DELETE SET NULL,
        product_id TEXT NOT NULL,
        product_name_snapshot TEXT NOT NULL,
        storage_gb_snapshot INTEGER NOT NULL CHECK (storage_gb_snapshot > 0),
        condition_snapshot TEXT NOT NULL CHECK (condition_snapshot IN ('NEW', 'USED')),
        price_cop_snapshot INTEGER NOT NULL CHECK (price_cop_snapshot > 0),
        catalog_version TEXT NOT NULL,
        source TEXT NOT NULL CHECK (source IN (
          'PRODUCT_DETAIL',
          'RECOMMENDATION_PRIMARY',
          'RECOMMENDATION_ALTERNATIVE'
        )),
        status TEXT NOT NULL DEFAULT 'confirmed' CHECK (status = 'confirmed'),
        client_request_id TEXT NOT NULL UNIQUE,
        payload_hash TEXT NOT NULL CHECK (
          length(payload_hash) = 64 AND
          payload_hash NOT GLOB '*[^0-9a-f]*'
        ),
        created_at TEXT NOT NULL
      ) STRICT;

      CREATE INDEX IF NOT EXISTS simulated_purchases_session
        ON simulated_purchases(session_id);

      CREATE INDEX IF NOT EXISTS simulated_purchases_product
        ON simulated_purchases(product_id);

      CREATE INDEX IF NOT EXISTS simulated_purchases_created
        ON simulated_purchases(created_at);
    `,
  },
  {
    version: 7,
    name: "commerce_analytics",
    sql: `
      CREATE TABLE IF NOT EXISTS analytics_visitors (
        id TEXT PRIMARY KEY,
        first_seen_at TEXT NOT NULL,
        last_seen_at TEXT NOT NULL
      ) STRICT;

      CREATE TABLE IF NOT EXISTS analytics_visits (
        id TEXT PRIMARY KEY,
        visitor_id TEXT NOT NULL REFERENCES analytics_visitors(id) ON UPDATE RESTRICT ON DELETE CASCADE,
        started_at TEXT NOT NULL,
        last_seen_at TEXT NOT NULL,
        landing_path TEXT NOT NULL
      ) STRICT;

      CREATE INDEX IF NOT EXISTS analytics_visits_visitor
        ON analytics_visits(visitor_id);

      CREATE TABLE IF NOT EXISTS analytics_events (
        id INTEGER PRIMARY KEY,
        visitor_id TEXT NOT NULL REFERENCES analytics_visitors(id) ON UPDATE RESTRICT ON DELETE CASCADE,
        visit_id TEXT NOT NULL REFERENCES analytics_visits(id) ON UPDATE RESTRICT ON DELETE CASCADE,
        event_type TEXT NOT NULL CHECK (event_type IN ('PAGE_VIEW', 'PURCHASE_CTA_OPENED')),
        path TEXT NOT NULL,
        product_id TEXT,
        source TEXT CHECK (source IS NULL OR source IN (
          'GLOBAL_CTA',
          'PRODUCT_DETAIL',
          'RECOMMENDATION_PRIMARY',
          'RECOMMENDATION_ALTERNATIVE'
        )),
        occurred_at TEXT NOT NULL,
        idempotency_key TEXT NOT NULL,
        payload_hash TEXT NOT NULL CHECK (
          length(payload_hash) = 64 AND
          payload_hash NOT GLOB '*[^0-9a-f]*'
        ),
        UNIQUE (visitor_id, idempotency_key),
        CHECK (
          (
            event_type = 'PAGE_VIEW' AND
            product_id IS NULL AND
            source IS NULL
          ) OR
          (
            event_type = 'PURCHASE_CTA_OPENED' AND
            source IS NOT NULL AND
            (
              (source = 'GLOBAL_CTA' AND product_id IS NULL) OR
              (source <> 'GLOBAL_CTA' AND product_id IS NOT NULL)
            )
          )
        )
      ) STRICT;

      CREATE INDEX IF NOT EXISTS analytics_events_type_visitor
        ON analytics_events(event_type, visitor_id);

      CREATE INDEX IF NOT EXISTS analytics_events_visit
        ON analytics_events(visit_id);

      ALTER TABLE simulated_purchases
        ADD COLUMN visitor_id TEXT
        REFERENCES analytics_visitors(id) ON UPDATE RESTRICT ON DELETE SET NULL;

      CREATE INDEX IF NOT EXISTS simulated_purchases_visitor
        ON simulated_purchases(visitor_id);
    `,
  },
];

export function runMigrations(db: DatabaseSync): number {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL UNIQUE,
      applied_at TEXT NOT NULL
    ) STRICT;
  `);

  const applied = db.prepare("SELECT version FROM schema_migrations").all() as Array<{
    version: number;
  }>;
  const versions = new Set(applied.map((row) => Number(row.version)));

  for (const migration of migrations) {
    if (versions.has(migration.version)) continue;

    db.exec("BEGIN IMMEDIATE");
    try {
      db.exec(migration.sql);
      db.prepare(
        "INSERT INTO schema_migrations (version, name, applied_at) VALUES (?, ?, ?)",
      ).run(migration.version, migration.name, new Date().toISOString());
      db.exec("COMMIT");
    } catch (error) {
      db.exec("ROLLBACK");
      throw error;
    }
  }

  const latest = db
    .prepare("SELECT COALESCE(MAX(version), 0) AS version FROM schema_migrations")
    .get() as { version: number };
  return Number(latest.version);
}
