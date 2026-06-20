"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getTenantRawCandidate = getTenantRawCandidate;
const zod_1 = require("zod");
const tenantHeaderSchema = zod_1.z.string().min(2).max(128);
function parseTenantFromSubdomain(host) {
    if (!host)
        return undefined;
    const cleanHost = host.split(":")[0];
    const parts = cleanHost.split(".");
    if (parts.length < 3)
        return undefined;
    const subdomain = parts[0]?.trim();
    return subdomain || undefined;
}
/**
 * Extrai identificador bruto (UUID ou slug) de header ou subdominio.
 */
function getTenantRawCandidate(req) {
    const headerTenant = req.header("x-tenant-id");
    const subdomainTenant = parseTenantFromSubdomain(req.header("host"));
    const candidate = headerTenant ?? subdomainTenant;
    if (!candidate)
        return null;
    const parsed = tenantHeaderSchema.safeParse(candidate.trim());
    return parsed.success ? parsed.data : null;
}
