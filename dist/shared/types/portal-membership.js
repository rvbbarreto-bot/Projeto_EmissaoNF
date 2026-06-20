"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parsePortalMembershipRole = parsePortalMembershipRole;
function parsePortalMembershipRole(value) {
    if (value === "admin_escritorio" || value === "operador" || value === "cliente_cnpj") {
        return value;
    }
    return null;
}
