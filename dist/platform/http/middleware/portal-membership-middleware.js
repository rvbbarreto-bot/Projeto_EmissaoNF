"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.portalMembershipMiddleware = portalMembershipMiddleware;
const portal_membership_1 = require("../../../shared/types/portal-membership");
const pool_1 = require("../../persistence/pool");
/**
 * Garante que o usuario JWT (`sub` = portal.app_user.id) possui membership no tenant corrente
 * e anexa papel (`portalMembership`) para RBAC do portal.
 */
async function portalMembershipMiddleware(req, res, next) {
    const auth = req.authContext;
    const tenant = req.tenantContext;
    if (!auth || !tenant) {
        res.status(500).json({
            error: "internal_error",
            message: "Contexto portal incompleto."
        });
        return;
    }
    try {
        const pool = (0, pool_1.getPool)();
        const r = await pool.query(`SELECT role, cpf_cnpj_cliente
       FROM portal.membership
       WHERE app_user_id = $1::uuid
         AND tenant_id = $2
       LIMIT 1`, [auth.userId, tenant.tenantId]);
        const row = r.rows[0];
        if (!row) {
            res.status(403).json({
                error: "portal_membership_forbidden",
                message: "Usuario sem vinculo portal para este tenant."
            });
            return;
        }
        const role = (0, portal_membership_1.parsePortalMembershipRole)(row.role);
        if (!role) {
            res.status(500).json({
                error: "portal_membership_invalid_role",
                message: "Papel de membership desconhecido no banco."
            });
            return;
        }
        req.portalMembership = {
            role,
            cpfCnpjCliente: row.cpf_cnpj_cliente
        };
        next();
    }
    catch (error) {
        next(error);
    }
}
