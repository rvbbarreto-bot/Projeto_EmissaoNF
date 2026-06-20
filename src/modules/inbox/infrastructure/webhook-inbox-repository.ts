import type { PoolClient } from "pg";
import { createHash } from "crypto";

export type WebhookInboxRow = {
  id: string;
  tenantId: string;
  source: string;
  externalEventId: string | null;
  createdAt: string;
};

function mapRow(row: Record<string, unknown>): WebhookInboxRow {
  return {
    id: String(row.id),
    tenantId: String(row.tenant_id),
    source: String(row.source),
    externalEventId: row.external_event_id ? String(row.external_event_id) : null,
    createdAt:
      row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at)
  };
}

function buildPayloadHash(payload: unknown): string {
  return createHash("sha256").update(JSON.stringify(payload ?? {}), "utf8").digest("hex");
}

export async function insertWebhookInbox(
  client: PoolClient,
  input: {
    source: string;
    externalEventId: string | null;
    payload: unknown;
    correlationId: string | null;
  }
): Promise<{ inserted: boolean; row: WebhookInboxRow | null }> {
  const payloadHash = buildPayloadHash(input.payload);

  if (!input.externalEventId) {
    const ins = await client.query<Record<string, unknown>>(
      `INSERT INTO webhook_inbox (tenant_id, source, external_event_id, payload, payload_hash, correlation_id)
       VALUES (
         current_setting('app.tenant_id', true)::uuid,
         $1,
         NULL,
         $2::jsonb,
         $3,
         $4
       )
       ON CONFLICT (tenant_id, source, payload_hash)
       WHERE external_event_id IS NULL AND payload_hash IS NOT NULL
       DO NOTHING
       RETURNING *`,
      [input.source, JSON.stringify(input.payload ?? {}), payloadHash, input.correlationId]
    );
    if (ins.rows[0]) {
      return { inserted: true, row: mapRow(ins.rows[0]) };
    }
    const existingByHash = await client.query<Record<string, unknown>>(
      `SELECT * FROM webhook_inbox
       WHERE tenant_id = current_setting('app.tenant_id', true)::uuid
         AND source = $1
         AND payload_hash = $2
         AND external_event_id IS NULL
       LIMIT 1`,
      [input.source, payloadHash]
    );
    const row = existingByHash.rows[0];
    return { inserted: false, row: row ? mapRow(row) : null };
  }

  const insertResult = await client.query<Record<string, unknown>>(
    `INSERT INTO webhook_inbox (tenant_id, source, external_event_id, payload, payload_hash, correlation_id)
     VALUES (
       current_setting('app.tenant_id', true)::uuid,
       $1,
       $2,
       $3::jsonb,
       $4,
       $5
     )
     ON CONFLICT (tenant_id, external_event_id) DO NOTHING
     RETURNING *`,
    [input.source, input.externalEventId, JSON.stringify(input.payload ?? {}), payloadHash, input.correlationId]
  );

  if (insertResult.rows[0]) {
    return { inserted: true, row: mapRow(insertResult.rows[0]) };
  }

  const existing = await client.query<Record<string, unknown>>(
    `SELECT * FROM webhook_inbox
     WHERE tenant_id = current_setting('app.tenant_id', true)::uuid
       AND external_event_id = $1`,
    [input.externalEventId]
  );
  const row = existing.rows[0];
  return { inserted: false, row: row ? mapRow(row) : null };
}

export type WebhookInboxWorkRow = {
  id: string;
  payload: unknown;
};

export async function listPendingWebhookInbox(client: PoolClient, limit: number): Promise<WebhookInboxWorkRow[]> {
  const r = await client.query<{ id: string; payload: unknown }>(
    `SELECT id, payload
     FROM webhook_inbox
     WHERE processed_at IS NULL
     ORDER BY created_at ASC
     LIMIT $1`,
    [limit]
  );
  return r.rows.map((row) => ({
    id: String(row.id),
    payload: row.payload
  }));
}

export async function markWebhookInboxProcessed(client: PoolClient, id: string): Promise<void> {
  await client.query(
    `UPDATE webhook_inbox
     SET processed_at = now(), last_error = NULL
     WHERE id = $1::uuid`,
    [id]
  );
}

export async function markWebhookInboxDead(client: PoolClient, id: string, error: string): Promise<void> {
  await client.query(
    `UPDATE webhook_inbox
     SET processed_at = now(),
         last_error = $2,
         processing_attempts = processing_attempts + 1
     WHERE id = $1::uuid`,
    [id, error.slice(0, 4000)]
  );
}
