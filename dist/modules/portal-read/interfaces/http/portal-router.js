"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createPortalRouter = createPortalRouter;
const express_1 = require("express");
const pg_1 = require("pg");
const async_handler_1 = require("../../../../platform/http/async-handler");
const auth_jwt_middleware_1 = require("../../../../platform/http/middleware/auth-jwt-middleware");
const portal_automacao_tenant_middleware_1 = require("../../../../platform/http/middleware/portal-automacao-tenant-middleware");
const portal_membership_middleware_1 = require("../../../../platform/http/middleware/portal-membership-middleware");
const jwt_service_1 = require("../../../identity-access/application/jwt-service");
const pool_1 = require("../../../../platform/persistence/pool");
const with_tenant_transaction_1 = require("../../../../platform/persistence/with-tenant-transaction");
const charge_repository_1 = require("../../../billing-core/infrastructure/charge-repository");
const billing_tenant_link_repository_1 = require("../../infrastructure/billing-tenant-link-repository");
const create_portal_charge_1 = require("../../application/create-portal-charge");
const patch_portal_charge_1 = require("../../application/patch-portal-charge");
const portal_list_cursor_1 = require("../../application/portal-list-cursor");
const portal_cliente_input_1 = require("../../application/portal-cliente-input");
const portal_cliente_repository_1 = require("../../infrastructure/portal-cliente-repository");
const notas_fiscais_repository_1 = require("../../infrastructure/notas-fiscais-repository");
const portal_password_1 = require("../../application/portal-password");
/**
 * Login portal com senha — mesma rota que `apps/portal-web` chama.
 * Deve ficar **antes** de `router.use(protectedRoutes)` para não cair em JWT/tenant sem header.
 */
async function portalLoginWithPassword(req, res) {
    const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
    const tenantId = typeof req.body?.tenant_id === "string" ? req.body.tenant_id.trim() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (!email || !tenantId || !password) {
        res.status(400).json({
            error: "invalid_body",
            message: "Informe email, tenant_id e password."
        });
        return;
    }
    const pool = (0, pool_1.getPool)();
    const q = await pool.query(`SELECT u.id::text AS app_user_id, m.tenant_id, u.password_hash
     FROM portal.app_user u
     INNER JOIN portal.membership m ON m.app_user_id = u.id
     WHERE lower(u.email) = lower($1) AND m.tenant_id = $2
     LIMIT 1`, [email, tenantId]);
    const row = q.rows[0];
    if (!row) {
        res.status(403).json({
            error: "portal_auth_forbidden",
            message: "Email, tenant ou senha invalidos."
        });
        return;
    }
    if (!row.password_hash) {
        res.status(422).json({
            error: "portal_password_not_set",
            message: "Usuario sem senha cadastrada. Rode migracao 011 e `npm run seed:portal` (ou defina password_hash no banco)."
        });
        return;
    }
    const ok = await (0, portal_password_1.verifyPortalPassword)(password, row.password_hash);
    if (!ok) {
        res.status(401).json({
            error: "invalid_credentials",
            message: "Email, tenant ou senha invalidos."
        });
        return;
    }
    const token = (0, jwt_service_1.signAccessToken)({
        sub: row.app_user_id,
        tid: row.tenant_id,
        roles: ["owner"]
    });
    res.json({
        access_token: token,
        token_type: "Bearer",
        expires_in: 900
    });
}
async function issuePortalMockToken(req, res) {
    if (process.env.NODE_ENV === "production") {
        res.status(404).json({ error: "not_found" });
        return;
    }
    const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
    const tenantId = typeof req.body?.tenant_id === "string" ? req.body.tenant_id.trim() : "";
    if (!email || !tenantId) {
        res.status(400).json({
            error: "invalid_body",
            message: "Informe email e tenant_id (texto como em portal.membership.tenant_id)."
        });
        return;
    }
    const pool = (0, pool_1.getPool)();
    const q = await pool.query(`SELECT u.id::text AS app_user_id, m.tenant_id
     FROM portal.app_user u
     INNER JOIN portal.membership m ON m.app_user_id = u.id
     WHERE u.email = $1 AND m.tenant_id = $2
     LIMIT 1`, [email, tenantId]);
    if (!q.rows[0]) {
        res.status(403).json({
            error: "portal_auth_forbidden",
            message: "Email ou tenant sem membership no portal."
        });
        return;
    }
    const row = q.rows[0];
    const token = (0, jwt_service_1.signAccessToken)({
        sub: row.app_user_id,
        tid: row.tenant_id,
        roles: ["owner"]
    });
    res.json({
        access_token: token,
        token_type: "Bearer",
        expires_in: 900
    });
}
async function listNotasFiscais(req, res) {
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
        res.status(500).json({ error: "internal_error", message: "Tenant portal ausente." });
        return;
    }
    const rows = await (0, notas_fiscais_repository_1.listNotasFiscaisResumoByTenant)(tenantId);
    res.json({
        data: rows,
        count: rows.length
    });
}
async function portalAuthMe(req, res) {
    const auth = req.authContext;
    const tenant = req.tenantContext;
    const membership = req.portalMembership;
    if (!auth || !tenant || !membership) {
        res.status(500).json({ error: "internal_error", message: "Contexto portal incompleto." });
        return;
    }
    const pool = (0, pool_1.getPool)();
    const u = await pool.query(`SELECT email, full_name FROM portal.app_user WHERE id = $1::uuid LIMIT 1`, [auth.userId]);
    const profile = u.rows[0];
    res.json({
        user: {
            id: auth.userId,
            email: profile?.email ?? null,
            full_name: profile?.full_name ?? null,
            membership_role: membership.role,
            jwt_roles: auth.roles.map((r) => String(r))
        },
        tenant: {
            id: tenant.tenantId,
            slug: tenant.tenantSlug ?? null
        }
    });
}
async function listCobrancas(req, res) {
    const automacaoTenantId = req.tenantContext?.tenantId;
    if (!automacaoTenantId) {
        res.status(500).json({ error: "internal_error", message: "Tenant portal ausente." });
        return;
    }
    const limit = (0, portal_list_cursor_1.parsePortalListLimit)(req.query.limit, 50);
    const curRaw = firstQueryString(req.query.cursor);
    const parsed = (0, portal_list_cursor_1.parseChargeListCursor)(curRaw);
    if (parsed === "invalid") {
        res.status(400).json({ error: "invalid_cursor", message: "Parametro cursor invalido." });
        return;
    }
    const keyset = parsed ? { createdAtIso: parsed.ca, id: parsed.id } : null;
    const publicTenantId = await (0, billing_tenant_link_repository_1.getPublicTenantIdForAutomacao)(automacaoTenantId);
    if (!publicTenantId) {
        res.json({
            data: [],
            count: 0,
            page_limit: limit,
            next_cursor: null,
            billing_link_status: "missing",
            message: "Sem vínculo em portal.billing_tenant_link para este escritório. Rode a migração 008 e insira automacao_tenant_id + public_tenant_id (UUID de public.tenants)."
        });
        return;
    }
    const { items, has_more } = await (0, with_tenant_transaction_1.withTenantTransaction)(publicTenantId, (client) => (0, charge_repository_1.listChargesPage)(client, { limit, cursor: keyset }));
    const last = items[items.length - 1];
    const next_cursor = has_more && last ? (0, portal_list_cursor_1.chargeCursorFromCharge)(last) : null;
    res.json({
        data: items,
        count: items.length,
        page_limit: limit,
        next_cursor,
        billing_link_status: "ok"
    });
}
function isEscritorioStaff(req) {
    const role = req.portalMembership?.role;
    return role === "admin_escritorio" || role === "operador";
}
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
function isUuid(value) {
    return UUID_RE.test(value.trim());
}
function firstQueryString(v) {
    if (typeof v === "string") {
        return v;
    }
    if (Array.isArray(v) && typeof v[0] === "string") {
        return v[0];
    }
    return undefined;
}
async function listClientes(req, res) {
    if (!isEscritorioStaff(req)) {
        res.status(403).json({
            error: "portal_forbidden",
            message: "Apenas admin_escritorio ou operador podem listar clientes."
        });
        return;
    }
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
        res.status(500).json({ error: "internal_error", message: "Tenant portal ausente." });
        return;
    }
    const limit = (0, portal_list_cursor_1.parsePortalListLimit)(req.query.limit, 50);
    const curRaw = firstQueryString(req.query.cursor);
    const parsed = (0, portal_list_cursor_1.parseClienteListCursor)(curRaw);
    if (parsed === "invalid") {
        res.status(400).json({ error: "invalid_cursor", message: "Parametro cursor invalido." });
        return;
    }
    const keyset = parsed ? { nome: parsed.nome, id: parsed.id } : null;
    const { items, has_more } = await (0, portal_cliente_repository_1.listClientesByTenantPage)(tenantId, { limit, cursor: keyset });
    const last = items[items.length - 1];
    const next_cursor = has_more && last ? (0, portal_list_cursor_1.clienteCursorFromRow)(last) : null;
    res.json({
        data: items,
        count: items.length,
        page_limit: limit,
        next_cursor
    });
}
async function createPortalChargeHttp(req, res) {
    if (!isEscritorioStaff(req)) {
        res.status(403).json({
            error: "portal_forbidden",
            message: "Apenas admin_escritorio ou operador podem emitir cobranca pelo portal."
        });
        return;
    }
    const automacaoTenantId = req.tenantContext?.tenantId;
    if (!automacaoTenantId) {
        res.status(500).json({ error: "internal_error", message: "Tenant portal ausente." });
        return;
    }
    const publicTenantId = await (0, billing_tenant_link_repository_1.getPublicTenantIdForAutomacao)(automacaoTenantId);
    if (!publicTenantId) {
        res.status(409).json({
            error: "billing_link_missing",
            message: "Configure portal.billing_tenant_link antes de emitir cobranca (migracao 008)."
        });
        return;
    }
    try {
        const result = await (0, with_tenant_transaction_1.withTenantTransaction)(publicTenantId, (client) => (0, create_portal_charge_1.createPortalChargeUseCase)(client, automacaoTenantId, req.body));
        res.status(result.inserted ? 201 : 200).json({
            charge: result.charge,
            idempotent: !result.inserted
        });
    }
    catch (error) {
        const err = error;
        if (err.message === "VALIDATION_ERROR") {
            res.status(422).json({ error: "validation_error", issues: err.issues });
            return;
        }
        if (err.message === "PORTAL_CLIENTE_NOT_FOUND") {
            res.status(404).json({
                error: "portal_cliente_not_found",
                message: "Cliente inexistente ou nao pertence a este escritorio."
            });
            return;
        }
        if (error instanceof pg_1.DatabaseError) {
            const pgErr = error;
            if (pgErr.code === "23505") {
                res.status(409).json({
                    error: "unique_violation",
                    message: "Referencia ou idempotency_key ja existente para este tenant."
                });
                return;
            }
        }
        throw error;
    }
}
async function listClienteCobrancasHttp(req, res) {
    if (!isEscritorioStaff(req)) {
        res.status(403).json({
            error: "portal_forbidden",
            message: "Apenas admin_escritorio ou operador podem listar cobrancas por cliente."
        });
        return;
    }
    const automacaoTenantId = req.tenantContext?.tenantId;
    const clienteId = typeof req.params.clienteId === "string" ? req.params.clienteId.trim() : "";
    if (!automacaoTenantId || !clienteId) {
        res.status(400).json({ error: "invalid_request", message: "tenant ou cliente_id invalido." });
        return;
    }
    const cliente = await (0, portal_cliente_repository_1.getClienteByIdForTenant)(clienteId, automacaoTenantId);
    if (!cliente) {
        res.status(404).json({ error: "portal_cliente_not_found", message: "Cliente nao encontrado." });
        return;
    }
    const limit = (0, portal_list_cursor_1.parsePortalListLimit)(req.query.limit, 50);
    const publicTenantId = await (0, billing_tenant_link_repository_1.getPublicTenantIdForAutomacao)(automacaoTenantId);
    if (!publicTenantId) {
        res.json({
            data: [],
            count: 0,
            page_limit: limit,
            next_cursor: null,
            billing_link_status: "missing",
            message: "Sem vínculo em portal.billing_tenant_link; nao e possivel ler cobrancas do tenant publico."
        });
        return;
    }
    const curRaw = firstQueryString(req.query.cursor);
    const parsed = (0, portal_list_cursor_1.parseChargeListCursor)(curRaw);
    if (parsed === "invalid") {
        res.status(400).json({ error: "invalid_cursor", message: "Parametro cursor invalido." });
        return;
    }
    const keyset = parsed ? { createdAtIso: parsed.ca, id: parsed.id } : null;
    const { items, has_more } = await (0, with_tenant_transaction_1.withTenantTransaction)(publicTenantId, (client) => (0, charge_repository_1.listChargesByPortalClienteIdPage)(client, cliente.id, { limit, cursor: keyset }));
    const last = items[items.length - 1];
    const next_cursor = has_more && last ? (0, portal_list_cursor_1.chargeCursorFromCharge)(last) : null;
    res.json({
        data: items,
        count: items.length,
        page_limit: limit,
        next_cursor,
        billing_link_status: "ok",
        cliente: { id: cliente.id, nome: cliente.nome, documento: cliente.documento }
    });
}
async function patchPortalClienteHttp(req, res) {
    if (!isEscritorioStaff(req)) {
        res.status(403).json({
            error: "portal_forbidden",
            message: "Apenas admin_escritorio ou operador podem atualizar clientes."
        });
        return;
    }
    const tenantId = req.tenantContext?.tenantId;
    const clienteId = typeof req.params.clienteId === "string" ? req.params.clienteId.trim() : "";
    if (!tenantId || !clienteId || !isUuid(clienteId)) {
        res.status(400).json({ error: "invalid_request", message: "tenant ou cliente_id invalido." });
        return;
    }
    const parsed = (0, portal_cliente_input_1.parsePortalClientePatchBody)(req.body);
    if (!parsed.ok) {
        res.status(422).json({ error: "validation_error", issues: parsed.issues });
        return;
    }
    const row = await (0, portal_cliente_repository_1.updateClienteForTenant)(clienteId, tenantId, parsed.value);
    if (!row) {
        res.status(404).json({ error: "portal_cliente_not_found", message: "Cliente nao encontrado." });
        return;
    }
    res.json({ cliente: row });
}
async function patchPortalCobrancaHttp(req, res) {
    if (!isEscritorioStaff(req)) {
        res.status(403).json({
            error: "portal_forbidden",
            message: "Apenas admin_escritorio ou operador podem atualizar cobrancas."
        });
        return;
    }
    const automacaoTenantId = req.tenantContext?.tenantId;
    const chargeId = typeof req.params.chargeId === "string" ? req.params.chargeId.trim() : "";
    if (!automacaoTenantId || !chargeId || !isUuid(chargeId)) {
        res.status(400).json({ error: "invalid_request", message: "tenant ou charge_id invalido." });
        return;
    }
    const publicTenantId = await (0, billing_tenant_link_repository_1.getPublicTenantIdForAutomacao)(automacaoTenantId);
    if (!publicTenantId) {
        res.status(409).json({
            error: "billing_link_missing",
            message: "Configure portal.billing_tenant_link antes de atualizar cobranca."
        });
        return;
    }
    const result = await (0, with_tenant_transaction_1.withTenantTransaction)(publicTenantId, (client) => (0, patch_portal_charge_1.patchPortalChargeUseCase)(client, chargeId, req.body));
    if (!result.ok) {
        if (result.kind === "validation") {
            res.status(422).json({ error: "validation_error", issues: result.issues });
            return;
        }
        if (result.kind === "not_found") {
            res.status(404).json({
                error: "charge_not_found",
                message: "Cobranca inexistente neste tenant de faturacao."
            });
            return;
        }
        res.status(409).json({
            error: "charge_not_editable",
            message: "Cobranca paga ou cancelada nao pode ser alterada pelo portal."
        });
        return;
    }
    res.json({ charge: result.charge });
}
async function createCliente(req, res) {
    if (!isEscritorioStaff(req)) {
        res.status(403).json({
            error: "portal_forbidden",
            message: "Apenas admin_escritorio ou operador podem cadastrar clientes."
        });
        return;
    }
    const tenantId = req.tenantContext?.tenantId;
    if (!tenantId) {
        res.status(500).json({ error: "internal_error", message: "Tenant portal ausente." });
        return;
    }
    const parsed = (0, portal_cliente_input_1.parsePortalClienteCreateBody)(req.body);
    if (!parsed.ok) {
        res.status(422).json({ error: "validation_error", issues: parsed.issues });
        return;
    }
    try {
        const row = await (0, portal_cliente_repository_1.insertCliente)(tenantId, parsed.value);
        res.status(201).json({ cliente: row });
    }
    catch (error) {
        if (error instanceof pg_1.DatabaseError && error.code === "23505") {
            res.status(409).json({
                error: "unique_violation",
                message: "Cliente com este documento ja cadastrado para o escritorio."
            });
            return;
        }
        throw error;
    }
}
function createPortalRouter() {
    const router = (0, express_1.Router)();
    router.post("/auth/login", (0, async_handler_1.asyncHandler)(portalLoginWithPassword));
    router.post("/auth/token/mock", (0, async_handler_1.asyncHandler)(issuePortalMockToken));
    const protectedRoutes = (0, express_1.Router)();
    protectedRoutes.use((0, async_handler_1.asyncHandler)(portal_automacao_tenant_middleware_1.portalAutomacaoTenantMiddleware));
    protectedRoutes.use(auth_jwt_middleware_1.authJwtMiddleware);
    protectedRoutes.use((0, async_handler_1.asyncHandler)(portal_membership_middleware_1.portalMembershipMiddleware));
    protectedRoutes.get("/auth/me", (0, async_handler_1.asyncHandler)(portalAuthMe));
    protectedRoutes.get("/notas-fiscais", (0, async_handler_1.asyncHandler)(listNotasFiscais));
    protectedRoutes.get("/cobrancas", (0, async_handler_1.asyncHandler)(listCobrancas));
    protectedRoutes.post("/cobrancas", (0, async_handler_1.asyncHandler)(createPortalChargeHttp));
    protectedRoutes.patch("/cobrancas/:chargeId", (0, async_handler_1.asyncHandler)(patchPortalCobrancaHttp));
    protectedRoutes.get("/clientes", (0, async_handler_1.asyncHandler)(listClientes));
    protectedRoutes.get("/clientes/:clienteId/cobrancas", (0, async_handler_1.asyncHandler)(listClienteCobrancasHttp));
    protectedRoutes.patch("/clientes/:clienteId", (0, async_handler_1.asyncHandler)(patchPortalClienteHttp));
    protectedRoutes.post("/clientes", (0, async_handler_1.asyncHandler)(createCliente));
    router.use(protectedRoutes);
    return router;
}
