"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.insertWebhookInbox = insertWebhookInbox;
exports.listPendingWebhookInbox = listPendingWebhookInbox;
exports.markWebhookInboxProcessed = markWebhookInboxProcessed;
exports.markWebhookInboxDead = markWebhookInboxDead;
const crypto_1 = require("crypto");
function mapRow(row) {
    return {
        id: String(row.id),
        tenantId: String(row.tenant_id),
        source: String(row.source),
        externalEventId: row.external_event_id ? String(row.external_event_id) : null,
        createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at)
    };
}
function buildPayloadHash(payload) {
    return (0, crypto_1.createHash)("sha256").update(JSON.stringify(payload ?? {}), "utf8").digest("hex");
}
async function insertWebhookInbox(client, input) {
    const payloadHash = buildPayloadHash(input.payload);
    if (!input.externalEventId) {
        const ins = await client.query(`INSERT INTO webhook_inbox (tenant_id, source, external_event_id, payload, payload_hash, correlation_id)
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
       RETURNING *`, [input.source, JSON.stringify(input.payload ?? {}), payloadHash, input.correlationId]);
        if (ins.rows[0]) {
            return { inserted: true, row: mapRow(ins.rows[0]) };
        }
        const existingByHash = await client.query(`SELECT * FROM webhook_inbox
       WHERE tenant_id = current_setting('app.tenant_id', true)::uuid
         AND source = $1
         AND payload_hash = $2
         AND external_event_id IS NULL
       LIMIT 1`, [input.source, payloadHash]);
        const row = existingByHash.rows[0];
        return { inserted: false, row: row ? mapRow(row) : null };
    }
    const insertResult = await client.query(`INSERT INTO webhook_inbox (tenant_id, source, external_event_id, payload, payload_hash, correlation_id)
     VALUES (
       current_setting('app.tenant_id', true)::uuid,
       $1,
       $2,
       $3::jsonb,
       $4,
       $5
     )
     ON CONFLICT (tenant_id, external_event_id) DO NOTHING
     RETURNING *`, [input.source, input.externalEventId, JSON.stringify(input.payload ?? {}), payloadHash, input.correlationId]);
    if (insertResult.rows[0]) {
        return { inserted: true, row: mapRow(insertResult.rows[0]) };
    }
    const existing = await client.query(`SELECT * FROM webhook_inbox
     WHERE tenant_id = current_setting('app.tenant_id', true)::uuid
       AND external_event_id = $1`, [input.externalEventId]);
    const row = existing.rows[0];
    return { inserted: false, row: row ? mapRow(row) : null };
}
async function listPendingWebhookInbox(client, limit) {
    const r = await client.query(`SELECT id, payload
     FROM webhook_inbox
     WHERE processed_at IS NULL
     ORDER BY created_at ASC
     LIMIT $1`, [limit]);
    return r.rows.map((row) => ({
        id: String(row.id),
        payload: row.payload
    }));
}
async function markWebhookInboxProcessed(client, id) {
    await client.query(`UPDATE webhook_inbox
     SET processed_at = now(), last_error = NULL
     WHERE id = $1::uuid`, [id]);
}
async function markWebhookInboxDead(client, id, error) {
    await client.query(`UPDATE webhook_inbox
     SET processed_at = now(),
         last_error = $2,
         processing_attempts = processing_attempts + 1
     WHERE id = $1::uuid`, [id, error.slice(0, 4000)]);
}
