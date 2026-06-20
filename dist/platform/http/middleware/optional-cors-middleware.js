"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.optionalPortalCorsMiddleware = optionalPortalCorsMiddleware;
/**
 * CORS para `/v1/portal/*` (ex.: Lovable + túnel HTTPS).
 *
 * - Se `CORS_ORIGIN` estiver definido no `.env`, usa esse valor (`*` ou URLs separadas por vírgula).
 * - Se **não** estiver definido e `NODE_ENV !== "production"`, assume `*` só em rotas portal (facilita dev + trycloudflare).
 * - Em produção, sem `CORS_ORIGIN`, não envia headers CORS (comportamento fechado).
 */
function optionalPortalCorsMiddleware(req, res, next) {
    if (!req.path.startsWith("/v1/portal")) {
        next();
        return;
    }
    const explicit = process.env.CORS_ORIGIN?.trim();
    const effective = explicit || (process.env.NODE_ENV !== "production" ? "*" : "");
    if (!effective) {
        next();
        return;
    }
    const allowed = effective.split(",").map((s) => s.trim()).filter(Boolean);
    const requestOrigin = req.header("origin");
    let allow;
    if (allowed.includes("*")) {
        allow = "*";
    }
    else if (requestOrigin && allowed.includes(requestOrigin)) {
        allow = requestOrigin;
    }
    if (allow) {
        res.setHeader("Access-Control-Allow-Origin", allow);
        res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, OPTIONS");
        res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization, x-tenant-id, x-correlation-id");
        res.setHeader("Access-Control-Max-Age", "86400");
    }
    if (req.method === "OPTIONS") {
        res.sendStatus(204);
        return;
    }
    next();
}
