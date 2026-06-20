import "dotenv/config";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

type MigrationStatus = "success" | "failed";

type AppliedMigrationRow = {
  migration_name: string;
  checksum: string;
  status: MigrationStatus;
};

function checksum(sql: string): string {
  return crypto.createHash("sha256").update(sql).digest("hex");
}

async function ensureMigrationsTable(client: pg.Client): Promise<void> {
  await client.query(`
    CREATE TABLE IF NOT EXISTS public.schema_migrations (
      id BIGSERIAL PRIMARY KEY,
      migration_name TEXT NOT NULL UNIQUE,
      checksum TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT now(),
      execution_time_ms INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL CHECK (status IN ('success', 'failed')),
      error_message TEXT NULL
    )
  `);
}

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error("Defina DATABASE_URL para executar migrations.");
    process.exit(1);
  }

  const dir = path.join(__dirname, "..", "db", "migrations");
  const files = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith(".sql"))
    .sort();

  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await ensureMigrationsTable(client);
    await client.query("SELECT pg_advisory_lock(hashtext('schema_migrations_lock'))");

    const applied = await client.query<AppliedMigrationRow>(
      "SELECT migration_name, checksum, status FROM public.schema_migrations"
    );
    const appliedMap = new Map(applied.rows.map((row) => [row.migration_name, row]));

    for (const file of files) {
      const migrationFile = path.join(dir, file);
      const sql = fs.readFileSync(migrationFile, "utf8");
      const digest = checksum(sql);
      const existing = appliedMap.get(file);

      if (existing?.status === "success") {
        if (existing.checksum !== digest) {
          throw new Error(
            `[migrate] checksum divergente para ${file}. Esperado ${existing.checksum}, atual ${digest}.`
          );
        }
        console.log("[migrate] SKIP:", migrationFile);
        continue;
      }

      const startedAt = Date.now();
      try {
        await client.query("BEGIN");
        await client.query(sql);
        await client.query(
          `INSERT INTO public.schema_migrations
            (migration_name, checksum, applied_at, execution_time_ms, status, error_message)
           VALUES ($1, $2, now(), $3, 'success', NULL)
           ON CONFLICT (migration_name)
           DO UPDATE SET
             checksum = EXCLUDED.checksum,
             applied_at = EXCLUDED.applied_at,
             execution_time_ms = EXCLUDED.execution_time_ms,
             status = EXCLUDED.status,
             error_message = NULL`,
          [file, digest, Date.now() - startedAt]
        );
        await client.query("COMMIT");
        console.log("[migrate] OK:", migrationFile);
      } catch (error) {
        await client.query("ROLLBACK");
        const message = error instanceof Error ? error.message : String(error);
        await client.query(
          `INSERT INTO public.schema_migrations
            (migration_name, checksum, applied_at, execution_time_ms, status, error_message)
           VALUES ($1, $2, now(), $3, 'failed', $4)
           ON CONFLICT (migration_name)
           DO UPDATE SET
             checksum = EXCLUDED.checksum,
             applied_at = EXCLUDED.applied_at,
             execution_time_ms = EXCLUDED.execution_time_ms,
             status = EXCLUDED.status,
             error_message = EXCLUDED.error_message`,
          [file, digest, Date.now() - startedAt, message.slice(0, 3000)]
        );
        throw error;
      }
    }
    await client.query("SELECT pg_advisory_unlock(hashtext('schema_migrations_lock'))");
  } finally {
    await client.end();
  }
}

main().catch((err) => {
  console.error("[migrate] falhou:", err);
  process.exit(1);
});
