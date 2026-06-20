"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.insertNfIssue = insertNfIssue;
exports.getNfIssue = getNfIssue;
exports.patchNfIssuePayload = patchNfIssuePayload;
exports.requestClientConfirmation = requestClientConfirmation;
exports.clientConfirmNf = clientConfirmNf;
exports.submitFiscalReview = submitFiscalReview;
exports.fiscalApproveNf = fiscalApproveNf;
exports.enqueueNf = enqueueNf;
exports.processNfQueueMockSuccess = processNfQueueMockSuccess;
exports.processNfQueueProviderResult = processNfQueueProviderResult;
const crypto_1 = require("crypto");
const critical_payload_hash_1 = require("../application/critical-payload-hash");
const nf_issue_state_machine_1 = require("../application/nf-issue-state-machine");
const validate_nf_payload_v1_1 = require("../application/validate-nf-payload-v1");
function sha256Json(p) {
    return (0, crypto_1.createHash)("sha256").update(JSON.stringify(p), "utf8").digest("hex");
}
function rowToIssue(r) {
    return {
        id: String(r.id),
        tenant_id: String(r.tenant_id),
        cnpj_emitente: String(r.cnpj_emitente),
        operation_type: String(r.operation_type ?? "EMIT"),
        idempotency_key: String(r.idempotency_key),
        status: r.status,
        payload: r.payload,
        content_version: Number(r.content_version),
        last_confirmed_hash: r.last_confirmed_hash == null ? null : String(r.last_confirmed_hash),
        last_confirmed_at: r.last_confirmed_at == null ? null : String(r.last_confirmed_at),
        created_at: String(r.created_at),
        updated_at: String(r.updated_at)
    };
}
async function selectIssue(c, tenantId, issueId) {
    const r = await c.query(`SELECT * FROM automacao.nf_issue WHERE id = $1::uuid AND tenant_id = $2::uuid LIMIT 1`, [issueId, tenantId]);
    if (!r.rows[0]) {
        return null;
    }
    return rowToIssue(r.rows[0]);
}
async function insertAudit(c, args) {
    await c.query(`INSERT INTO automacao.nf_lifecycle_audit (
        tenant_id, entity_type, entity_id, action, actor_user_id, before_data, after_data
      ) VALUES ($1, 'NF_ISSUE', $2, $3, $4, $5::jsonb, $6::jsonb)`, [
        args.tenantId,
        args.entityId,
        args.action,
        args.actorUserId,
        JSON.stringify(args.before),
        JSON.stringify(args.after)
    ]);
}
async function insertNfIssue(pool, args) {
    const v = (0, validate_nf_payload_v1_1.validateNfPayloadV1)(args.rawPayload);
    if (!v.ok) {
        throw new Error("nf_lifecycle_structural_error");
    }
    const p = v.payload;
    if (p.cnpj_prestador !== args.cnpjEmitente) {
        throw new Error("nf_lifecycle_cnpj_mismatch");
    }
    const ins = await pool.query(`INSERT INTO automacao.nf_issue (tenant_id, cnpj_emitente, operation_type, idempotency_key, status, payload, content_version)
     VALUES ($1, $2, $3, $4, 'DRAFT', $5::jsonb, 1)
     ON CONFLICT (tenant_id, operation_type, idempotency_key) DO NOTHING
     RETURNING *`, [args.tenantId, args.cnpjEmitente, args.operationType, args.idempotencyKey, JSON.stringify(p)]);
    if (ins.rows[0]) {
        const row = rowToIssue(ins.rows[0]);
        await insertAudit(pool, {
            tenantId: args.tenantId,
            entityId: row.id,
            action: "CREATE",
            actorUserId: null,
            before: null,
            after: { status: row.status, id: row.id }
        });
        return { row, created: true };
    }
    const ex = await pool.query(`SELECT * FROM automacao.nf_issue
      WHERE tenant_id = $1::uuid
        AND operation_type = $2
        AND idempotency_key = $3
      LIMIT 1`, [args.tenantId, args.operationType, args.idempotencyKey]);
    if (!ex.rows[0]) {
        throw new Error("nf_lifecycle_upsert_failed");
    }
    return { row: rowToIssue(ex.rows[0]), created: false };
}
async function getNfIssue(pool, tenantId, issueId) {
    return selectIssue(pool, tenantId, issueId);
}
function resolveNextStatusAfterValidPatch(before, p) {
    if (["ISSUED", "PROCESSING", "QUEUED_FOR_ISSUE", "CANCELLED", "PENDING_FISCAL_REVIEW", "APPROVED_FOR_ISSUE"].includes(before.status)) {
        throw new Error("nf_lifecycle_patch_forbidden");
    }
    if (["REJECTED", "FAILED"].includes(before.status)) {
        (0, nf_issue_state_machine_1.assertNfTransition)(before.status, "DRAFT");
        return { nextStatus: "DRAFT", reconfirm: false };
    }
    const newHash = (0, critical_payload_hash_1.hashCriticalPayload)(p);
    if (before.status === "CLIENT_CONFIRMED" && before.last_confirmed_hash && newHash !== before.last_confirmed_hash) {
        (0, nf_issue_state_machine_1.assertNfTransition)("CLIENT_CONFIRMED", "PENDING_CLIENT_CONFIRMATION");
        return { nextStatus: "PENDING_CLIENT_CONFIRMATION", reconfirm: true };
    }
    if (before.status === "VALIDATION_ERROR") {
        (0, nf_issue_state_machine_1.assertNfTransition)("VALIDATION_ERROR", "DRAFT");
        return { nextStatus: "DRAFT", reconfirm: false };
    }
    if (before.status === "DRAFT" || before.status === "PENDING_CLIENT_CONFIRMATION" || before.status === "CLIENT_CONFIRMED") {
        return { nextStatus: before.status, reconfirm: false };
    }
    return { nextStatus: before.status, reconfirm: false };
}
async function patchNfIssuePayload(pool, args) {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const cur = await client.query(`SELECT * FROM automacao.nf_issue WHERE id = $1::uuid AND tenant_id = $2::uuid FOR UPDATE`, [args.issueId, args.tenantId]);
        if (!cur.rows[0]) {
            throw new Error("not_found");
        }
        const before = rowToIssue(cur.rows[0]);
        const v = (0, validate_nf_payload_v1_1.validateNfPayloadV1)(args.rawPayload);
        if (!v.ok) {
            if (before.status === "VALIDATION_ERROR") {
                await client.query("ROLLBACK");
                return before;
            }
            try {
                (0, nf_issue_state_machine_1.assertNfTransition)(before.status, "VALIDATION_ERROR");
            }
            catch {
                throw new Error("nf_lifecycle_patch_forbidden");
            }
            await client.query(`UPDATE automacao.nf_issue SET status = 'VALIDATION_ERROR', updated_at = now() WHERE id = $1::uuid`, [args.issueId]);
            await insertAudit(client, {
                tenantId: args.tenantId,
                entityId: args.issueId,
                action: "VALIDATION_ERROR",
                actorUserId: args.actorUserId,
                before: before,
                after: { status: "VALIDATION_ERROR" }
            });
            await client.query("COMMIT");
            return (await selectIssue(pool, args.tenantId, args.issueId));
        }
        const p = v.payload;
        if (p.cnpj_prestador !== before.cnpj_emitente) {
            throw new Error("nf_lifecycle_cnpj_mismatch");
        }
        const { nextStatus, reconfirm } = resolveNextStatusAfterValidPatch(before, p);
        const nextVer = before.content_version + 1;
        await client.query(`UPDATE automacao.nf_issue
         SET payload = $1::jsonb,
             status = $2,
             content_version = $3,
             last_confirmed_hash = CASE WHEN $4 THEN NULL ELSE last_confirmed_hash END,
             last_confirmed_at = CASE WHEN $4 THEN NULL ELSE last_confirmed_at END,
             updated_at = now()
       WHERE id = $5::uuid`, [JSON.stringify(p), nextStatus, nextVer, reconfirm, args.issueId]);
        const after = await selectIssue(client, args.tenantId, args.issueId);
        if (!after) {
            throw new Error("not_found");
        }
        await insertAudit(client, {
            tenantId: args.tenantId,
            entityId: args.issueId,
            action: "PATCH",
            actorUserId: args.actorUserId,
            before: before,
            after: after
        });
        await client.query("COMMIT");
        return after;
    }
    catch (e) {
        try {
            await client.query("ROLLBACK");
        }
        catch {
            /* */
        }
        throw e;
    }
    finally {
        client.release();
    }
}
async function requestClientConfirmation(pool, args) {
    const row = await getNfIssue(pool, args.tenantId, args.issueId);
    if (!row) {
        throw new Error("not_found");
    }
    if (row.status === "PENDING_CLIENT_CONFIRMATION") {
        return row;
    }
    const v = (0, validate_nf_payload_v1_1.validateNfPayloadV1)(row.payload);
    if (!v.ok) {
        if (row.status === "VALIDATION_ERROR") {
            return row;
        }
        try {
            (0, nf_issue_state_machine_1.assertNfTransition)(row.status, "VALIDATION_ERROR");
        }
        catch {
            throw new Error("nf_lifecycle_request_invalid");
        }
        const before = row;
        await pool.query(`UPDATE automacao.nf_issue SET status = 'VALIDATION_ERROR', updated_at = now() WHERE id = $1::uuid`, [args.issueId]);
        const o = (await getNfIssue(pool, args.tenantId, args.issueId));
        await insertAudit(pool, {
            tenantId: args.tenantId,
            entityId: args.issueId,
            action: "REQUEST_CLIENT_CONFIRMATION_FAILED",
            actorUserId: args.actorUserId,
            before: before,
            after: o
        });
        return o;
    }
    (0, nf_issue_state_machine_1.assertNfTransition)(row.status, "PENDING_CLIENT_CONFIRMATION");
    const before = row;
    await pool.query(`UPDATE automacao.nf_issue SET status = 'PENDING_CLIENT_CONFIRMATION', updated_at = now() WHERE id = $1::uuid`, [args.issueId]);
    const after = (await getNfIssue(pool, args.tenantId, args.issueId));
    await insertAudit(pool, {
        tenantId: args.tenantId,
        entityId: args.issueId,
        action: "REQUEST_CLIENT_CONFIRMATION",
        actorUserId: args.actorUserId,
        before: before,
        after: after
    });
    return after;
}
async function clientConfirmNf(pool, args) {
    const row = await getNfIssue(pool, args.tenantId, args.issueId);
    if (!row) {
        throw new Error("not_found");
    }
    if (row.status !== "PENDING_CLIENT_CONFIRMATION") {
        throw new Error("nf_lifecycle_confirm_status");
    }
    const critical = (0, critical_payload_hash_1.hashCriticalPayload)(row.payload);
    const proof = (0, critical_payload_hash_1.hashClientConfirmation)(row.payload, args.confirmationText);
    (0, nf_issue_state_machine_1.assertNfTransition)("PENDING_CLIENT_CONFIRMATION", "CLIENT_CONFIRMED");
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        await client.query(`INSERT INTO automacao.nf_client_confirmation (
          nf_issue_id, tenant_id, user_id, ip_address, user_agent, payload_snapshot, confirmation_text, confirmation_hash
        ) VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6::jsonb, $7, $8)`, [
            args.issueId,
            args.tenantId,
            args.userId,
            args.ip,
            args.userAgent,
            JSON.stringify(row.payload),
            args.confirmationText,
            proof
        ]);
        await client.query(`UPDATE automacao.nf_issue
         SET status = 'CLIENT_CONFIRMED', last_confirmed_hash = $1, last_confirmed_at = now(), updated_at = now()
       WHERE id = $2::uuid AND tenant_id = $3::uuid`, [critical, args.issueId, args.tenantId]);
        const out = await selectIssue(client, args.tenantId, args.issueId);
        if (!out) {
            throw new Error("not_found");
        }
        await insertAudit(client, {
            tenantId: args.tenantId,
            entityId: args.issueId,
            action: "CLIENT_CONFIRM",
            actorUserId: args.userId,
            before: row,
            after: out
        });
        await client.query("COMMIT");
        return out;
    }
    catch (e) {
        try {
            await client.query("ROLLBACK");
        }
        catch {
            /* */
        }
        throw e;
    }
    finally {
        client.release();
    }
}
async function submitFiscalReview(pool, args) {
    const row = await getNfIssue(pool, args.tenantId, args.issueId);
    if (!row) {
        throw new Error("not_found");
    }
    if (row.status === "PENDING_FISCAL_REVIEW") {
        return row;
    }
    (0, nf_issue_state_machine_1.assertNfTransition)(row.status, "PENDING_FISCAL_REVIEW");
    const before = row;
    await pool.query(`UPDATE automacao.nf_issue SET status = 'PENDING_FISCAL_REVIEW', updated_at = now() WHERE id = $1::uuid AND tenant_id = $2::uuid`, [args.issueId, args.tenantId]);
    const after = (await getNfIssue(pool, args.tenantId, args.issueId));
    await insertAudit(pool, {
        tenantId: args.tenantId,
        entityId: args.issueId,
        action: "SUBMIT_FISCAL_REVIEW",
        actorUserId: args.actorUserId,
        before: before,
        after: after
    });
    return after;
}
async function fiscalApproveNf(pool, args) {
    const row = await getNfIssue(pool, args.tenantId, args.issueId);
    if (!row) {
        throw new Error("not_found");
    }
    if (row.status === "APPROVED_FOR_ISSUE") {
        return row;
    }
    (0, nf_issue_state_machine_1.assertNfTransition)(row.status, "APPROVED_FOR_ISSUE");
    const before = row;
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        await client.query(`INSERT INTO automacao.nf_fiscal_approval (
          nf_issue_id, tenant_id, approved_by, approval_type, fiscal_rule_version, comments, payload_snapshot
        ) VALUES ($1::uuid, $2::uuid, $3, 'MANUAL', $4, $5, $6::jsonb)`, [
            args.issueId,
            args.tenantId,
            args.approvedBy,
            args.fiscalRuleVersion,
            args.comments,
            JSON.stringify(row.payload)
        ]);
        await client.query(`UPDATE automacao.nf_issue SET status = 'APPROVED_FOR_ISSUE', updated_at = now() WHERE id = $1::uuid AND tenant_id = $2::uuid`, [args.issueId, args.tenantId]);
        const after = (await selectIssue(client, args.tenantId, args.issueId));
        await insertAudit(client, {
            tenantId: args.tenantId,
            entityId: args.issueId,
            action: "FISCAL_APPROVE",
            actorUserId: args.approvedBy,
            before: before,
            after: after
        });
        await client.query("COMMIT");
        return after;
    }
    catch (e) {
        try {
            await client.query("ROLLBACK");
        }
        catch {
            /* */
        }
        throw e;
    }
    finally {
        client.release();
    }
}
const QUEUE_IDEM = (issueId, operationType) => `${operationType.toLowerCase()}:${issueId}`;
async function enqueueNf(pool, args) {
    const row = await getNfIssue(pool, args.tenantId, args.issueId);
    if (!row) {
        throw new Error("not_found");
    }
    if (row.status === "QUEUED_FOR_ISSUE") {
        return row;
    }
    (0, nf_issue_state_machine_1.assertNfTransition)(row.status, "QUEUED_FOR_ISSUE");
    const before = row;
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const insQ = await client.query(`INSERT INTO automacao.nf_issue_queue (nf_issue_id, tenant_id, operation_type, status, idempotency_key)
       VALUES ($1::uuid, $2::uuid, $3, 'PENDING', $4)
       ON CONFLICT (tenant_id, operation_type, idempotency_key) DO NOTHING
       RETURNING id::text`, [args.issueId, args.tenantId, row.operation_type, QUEUE_IDEM(args.issueId, row.operation_type)]);
        if (insQ.rows.length === 0) {
            const cur = await selectIssue(client, args.tenantId, args.issueId);
            if (cur?.status === "QUEUED_FOR_ISSUE") {
                await client.query("COMMIT");
                return cur;
            }
            await client.query("ROLLBACK");
            throw new Error("nf_lifecycle_queue_conflict");
        }
        await client.query(`UPDATE automacao.nf_issue SET status = 'QUEUED_FOR_ISSUE', updated_at = now() WHERE id = $1::uuid AND tenant_id = $2::uuid`, [args.issueId, args.tenantId]);
        const after = (await selectIssue(client, args.tenantId, args.issueId));
        await insertAudit(client, {
            tenantId: args.tenantId,
            entityId: args.issueId,
            action: "ENQUEUE",
            actorUserId: args.actorUserId,
            before: before,
            after: after
        });
        await client.query("COMMIT");
        return after;
    }
    catch (e) {
        try {
            await client.query("ROLLBACK");
        }
        catch {
            /* */
        }
        throw e;
    }
    finally {
        client.release();
    }
}
/** Simula o worker: PROCESSING + snapshot + resposta de provedor + ISSUED. */
async function processNfQueueMockSuccess(pool, args) {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const issue = await selectIssue(client, args.tenantId, args.issueId);
        if (!issue) {
            try {
                await client.query("ROLLBACK");
            }
            catch {
                /* */
            }
            throw new Error("not_found");
        }
        if (issue.status === "ISSUED") {
            await client.query("COMMIT");
            return issue;
        }
        if (issue.status !== "QUEUED_FOR_ISSUE") {
            throw new Error("nf_lifecycle_process_status");
        }
        const qRes = await client.query(`SELECT * FROM automacao.nf_issue_queue
        WHERE tenant_id = $1::uuid AND idempotency_key = $2 AND status = 'PENDING' LIMIT 1
        FOR UPDATE`, [args.tenantId, QUEUE_IDEM(args.issueId, issue.operation_type)]);
        if (!qRes.rows[0]) {
            throw new Error("nf_lifecycle_no_queue");
        }
        const queueRow = qRes.rows[0];
        const qid = queueRow.id;
        (0, nf_issue_state_machine_1.assertNfTransition)(issue.status, "PROCESSING");
        (0, nf_issue_state_machine_1.assertQueueTransition)("PENDING", "PROCESSING");
        const before = issue;
        const payloadHash = sha256Json(issue.payload);
        await client.query(`UPDATE automacao.nf_issue_queue
         SET status = 'PROCESSING', locked_at = now(), updated_at = now(), attempt_count = attempt_count + 1, locked_by = 'worker:mock'
       WHERE id = $1::uuid`, [qid]);
        await client.query(`UPDATE automacao.nf_issue SET status = 'PROCESSING', updated_at = now() WHERE id = $1::uuid`, [args.issueId]);
        await client.query(`INSERT INTO automacao.nf_payload_snapshot (nf_issue_id, tenant_id, queue_id, payload, payload_hash)
       VALUES ($1::uuid, $2::uuid, $3::uuid, $4::jsonb, $5)`, [args.issueId, args.tenantId, qid, JSON.stringify(issue.payload), payloadHash]);
        const httpOk = 201;
        await client.query(`INSERT INTO automacao.nf_provider_response (
          nf_issue_id, tenant_id, queue_id, provider, status_code, error_class, response_body, error_message
        ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, NULL, $6::jsonb, NULL)`, [
            args.issueId,
            args.tenantId,
            qid,
            args.provider,
            httpOk,
            JSON.stringify({ ok: true, num: "E2E-MOCK" })
        ]);
        (0, nf_issue_state_machine_1.assertQueueTransition)("PROCESSING", "DONE");
        await client.query(`UPDATE automacao.nf_issue_queue
         SET status = 'DONE', last_error = NULL, updated_at = now(), locked_by = NULL
       WHERE id = $1::uuid`, [qid]);
        await client.query(`UPDATE automacao.nf_issue SET status = 'ISSUED', updated_at = now() WHERE id = $1::uuid AND tenant_id = $2::uuid`, [args.issueId, args.tenantId]);
        const out = (await selectIssue(client, args.tenantId, args.issueId));
        await insertAudit(client, {
            tenantId: args.tenantId,
            entityId: args.issueId,
            action: "PROVIDER_SUCCESS",
            actorUserId: args.actorUserId,
            before: before,
            after: out
        });
        await client.query("COMMIT");
        return out;
    }
    catch (e) {
        try {
            await client.query("ROLLBACK");
        }
        catch {
            /* */
        }
        throw e;
    }
    finally {
        client.release();
    }
}
async function processNfQueueProviderResult(pool, args) {
    const client = await pool.connect();
    try {
        await client.query("BEGIN");
        const issue = await selectIssue(client, args.tenantId, args.issueId);
        if (!issue) {
            throw new Error("not_found");
        }
        if (issue.status === "ISSUED") {
            await client.query("COMMIT");
            return issue;
        }
        if (issue.status !== "QUEUED_FOR_ISSUE") {
            throw new Error("nf_lifecycle_process_status");
        }
        const qRes = await client.query(`SELECT * FROM automacao.nf_issue_queue
        WHERE tenant_id = $1::uuid AND idempotency_key = $2 AND status = 'PENDING' LIMIT 1
        FOR UPDATE`, [args.tenantId, QUEUE_IDEM(args.issueId, issue.operation_type)]);
        if (!qRes.rows[0]) {
            throw new Error("nf_lifecycle_no_queue");
        }
        const queueRow = qRes.rows[0];
        const qid = queueRow.id;
        const payloadHash = sha256Json(issue.payload);
        await client.query(`UPDATE automacao.nf_issue_queue
         SET status = 'PROCESSING', locked_at = now(), updated_at = now(), attempt_count = attempt_count + 1, locked_by = 'worker:provider'
       WHERE id = $1::uuid`, [qid]);
        await client.query(`UPDATE automacao.nf_issue SET status = 'PROCESSING', updated_at = now() WHERE id = $1::uuid`, [args.issueId]);
        await client.query(`INSERT INTO automacao.nf_payload_snapshot (nf_issue_id, tenant_id, queue_id, payload, payload_hash)
       VALUES ($1::uuid, $2::uuid, $3::uuid, $4::jsonb, $5)`, [args.issueId, args.tenantId, qid, JSON.stringify(issue.payload), payloadHash]);
        await client.query(`INSERT INTO automacao.nf_provider_response (
          nf_issue_id, tenant_id, queue_id, provider, status_code, error_class, response_body, error_message
        ) VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, NULL, $6::jsonb, NULL)`, [
            args.issueId,
            args.tenantId,
            qid,
            args.provider,
            args.providerStatusCode,
            JSON.stringify(args.providerResponseBody ?? {})
        ]);
        const success = args.providerStatusCode >= 200 && args.providerStatusCode < 300;
        await client.query(`UPDATE automacao.nf_issue_queue
         SET status = $2, last_error = CASE WHEN $2 = 'DONE' THEN NULL ELSE COALESCE(last_error, 'provider_error') END, updated_at = now(), locked_by = NULL
       WHERE id = $1::uuid`, [qid, success ? "DONE" : "FAILED"]);
        await client.query(`UPDATE automacao.nf_issue SET status = $2, updated_at = now() WHERE id = $1::uuid AND tenant_id = $3::uuid`, [args.issueId, success ? "ISSUED" : "FAILED", args.tenantId]);
        const out = (await selectIssue(client, args.tenantId, args.issueId));
        await insertAudit(client, {
            tenantId: args.tenantId,
            entityId: args.issueId,
            action: success ? "PROVIDER_SUCCESS" : "PROVIDER_FAILURE",
            actorUserId: args.actorUserId,
            before: issue,
            after: out
        });
        await client.query("COMMIT");
        return out;
    }
    catch (e) {
        try {
            await client.query("ROLLBACK");
        }
        catch {
            /* */
        }
        throw e;
    }
    finally {
        client.release();
    }
}
