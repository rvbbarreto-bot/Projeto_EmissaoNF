"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.insertCharge = insertCharge;
exports.listCharges = listCharges;
exports.listChargesPage = listChargesPage;
exports.getChargeById = getChargeById;
exports.patchChargeEditableFields = patchChargeEditableFields;
exports.listChargesByPortalClienteId = listChargesByPortalClienteId;
exports.listChargesByPortalClienteIdPage = listChargesByPortalClienteIdPage;
exports.updateChargeCanonicalStatus = updateChargeCanonicalStatus;
const charge_status_transition_1 = require("../application/charge-status-transition");
const NON_EDITABLE_STATUSES = new Set(["paga", "cancelada"]);
function mapRow(row) {
    return {
        id: String(row.id),
        tenantId: String(row.tenant_id),
        reference: String(row.reference),
        idempotencyKey: String(row.idempotency_key),
        amount: String(row.amount),
        dueDate: row.due_date instanceof Date
            ? row.due_date.toISOString().slice(0, 10)
            : String(row.due_date).slice(0, 10),
        canonicalStatus: row.canonical_status,
        provider: row.provider ? String(row.provider) : null,
        providerChargeId: row.provider_charge_id ? String(row.provider_charge_id) : null,
        metadata: row.metadata || {},
        createdAt: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
        updatedAt: row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at)
    };
}
async function insertCharge(client, input) {
    const insertResult = await client.query(`INSERT INTO charges (
      tenant_id,
      reference,
      idempotency_key,
      amount,
      due_date,
      canonical_status,
      provider,
      provider_charge_id,
      metadata
    )
    VALUES (
      current_setting('app.tenant_id', true)::uuid,
      $1,
      $2,
      $3,
      $4::date,
      'emitida',
      $5,
      $6,
      $7::jsonb
    )
    ON CONFLICT (tenant_id, idempotency_key) DO NOTHING
    RETURNING *`, [
        input.reference,
        input.idempotencyKey,
        input.amount,
        input.dueDate,
        input.provider ?? null,
        input.providerChargeId ?? null,
        JSON.stringify(input.metadata ?? {})
    ]);
    if (insertResult.rows[0]) {
        return { charge: mapRow(insertResult.rows[0]), inserted: true };
    }
    const again = await client.query(`SELECT * FROM charges WHERE tenant_id = current_setting('app.tenant_id', true)::uuid AND idempotency_key = $1`, [input.idempotencyKey]);
    const row = again.rows[0];
    if (!row) {
        throw new Error("Falha de idempotencia: registro nao encontrado apos conflito.");
    }
    return { charge: mapRow(row), inserted: false };
}
async function listCharges(client, limit = 50) {
    const r = await client.query(`SELECT * FROM charges
     WHERE tenant_id = current_setting('app.tenant_id', true)::uuid
     ORDER BY created_at DESC
     LIMIT $1`, [limit]);
    return r.rows.map(mapRow);
}
async function listChargesPage(client, options) {
    const lim = Math.min(Math.max(Math.floor(options.limit), 1), 200);
    const fetchN = lim + 1;
    const params = [];
    let p = 1;
    let where = `WHERE tenant_id = current_setting('app.tenant_id', true)::uuid`;
    if (options.cursor) {
        where += ` AND (created_at, id) < ($${p}::timestamptz, $${p + 1}::uuid)`;
        params.push(options.cursor.createdAtIso, options.cursor.id);
        p += 2;
    }
    params.push(fetchN);
    const r = await client.query(`SELECT * FROM charges
     ${where}
     ORDER BY created_at DESC, id DESC
     LIMIT $${p}`, params);
    const mapped = r.rows.map(mapRow);
    const has_more = mapped.length > lim;
    const items = has_more ? mapped.slice(0, lim) : mapped;
    return { items, has_more };
}
async function getChargeById(client, chargeId) {
    const r = await client.query(`SELECT * FROM charges
     WHERE id = $1::uuid
       AND tenant_id = current_setting('app.tenant_id', true)::uuid
     LIMIT 1`, [chargeId]);
    const row = r.rows[0];
    return row ? mapRow(row) : null;
}
async function patchChargeEditableFields(client, chargeId, patch) {
    const current = await getChargeById(client, chargeId);
    if (!current) {
        return { ok: false, reason: "not_found" };
    }
    if (NON_EDITABLE_STATUSES.has(current.canonicalStatus)) {
        return { ok: false, reason: "not_editable" };
    }
    const amount = patch.amount !== undefined ? patch.amount : Number(current.amount);
    const dueDate = patch.dueDate !== undefined ? patch.dueDate : current.dueDate;
    const meta = patch.metadata !== undefined ? { ...current.metadata, ...patch.metadata } : current.metadata;
    const upd = await client.query(`UPDATE charges
     SET amount = $2::numeric,
         due_date = $3::date,
         metadata = $4::jsonb,
         updated_at = now()
     WHERE id = $1::uuid
       AND tenant_id = current_setting('app.tenant_id', true)::uuid
     RETURNING *`, [chargeId, amount, dueDate, JSON.stringify(meta)]);
    const row = upd.rows[0];
    if (!row) {
        return { ok: false, reason: "not_found" };
    }
    return { ok: true, charge: mapRow(row) };
}
async function listChargesByPortalClienteId(client, portalClienteId, limit) {
    const r = await client.query(`SELECT * FROM charges
     WHERE tenant_id = current_setting('app.tenant_id', true)::uuid
       AND metadata->>'portal_cliente_id' = $1
     ORDER BY created_at DESC
     LIMIT $2`, [portalClienteId, limit]);
    return r.rows.map(mapRow);
}
async function listChargesByPortalClienteIdPage(client, portalClienteId, options) {
    const lim = Math.min(Math.max(Math.floor(options.limit), 1), 200);
    const fetchN = lim + 1;
    const params = [portalClienteId];
    let p = 2;
    let where = `WHERE tenant_id = current_setting('app.tenant_id', true)::uuid
     AND metadata->>'portal_cliente_id' = $1`;
    if (options.cursor) {
        where += ` AND (created_at, id) < ($${p}::timestamptz, $${p + 1}::uuid)`;
        params.push(options.cursor.createdAtIso, options.cursor.id);
        p += 2;
    }
    params.push(fetchN);
    const r = await client.query(`SELECT * FROM charges
     ${where}
     ORDER BY created_at DESC, id DESC
     LIMIT $${p}`, params);
    const mapped = r.rows.map(mapRow);
    const has_more = mapped.length > lim;
    const items = has_more ? mapped.slice(0, lim) : mapped;
    return { items, has_more };
}
async function updateChargeCanonicalStatus(client, input) {
    const ref = input.reference?.trim() || null;
    const pid = input.providerChargeId?.trim() || null;
    if (!ref && !pid) {
        return { ok: false, reason: "not_found" };
    }
    const sel = await client.query(`SELECT * FROM charges
     WHERE tenant_id = current_setting('app.tenant_id', true)::uuid
       AND (
         ($1::text IS NOT NULL AND reference = $1)
         OR ($2::text IS NOT NULL AND provider_charge_id = $2)
       )
     LIMIT 1`, [ref, pid]);
    const currentRow = sel.rows[0];
    if (!currentRow) {
        return { ok: false, reason: "not_found" };
    }
    const current = mapRow(currentRow);
    const decision = (0, charge_status_transition_1.evaluateChargeStatusTransition)(current.canonicalStatus, input.canonicalStatus);
    if (decision === "deny") {
        return {
            ok: false,
            reason: "illegal_transition",
            from: current.canonicalStatus,
            to: input.canonicalStatus
        };
    }
    if (decision === "noop") {
        return { ok: true, charge: current };
    }
    const upd = await client.query(`UPDATE charges
     SET canonical_status = $1::text, updated_at = now()
     WHERE id = $2::uuid
       AND tenant_id = current_setting('app.tenant_id', true)::uuid
     RETURNING *`, [input.canonicalStatus, current.id]);
    const row = upd.rows[0];
    if (!row) {
        return { ok: false, reason: "not_found" };
    }
    return { ok: true, charge: mapRow(row) };
}
