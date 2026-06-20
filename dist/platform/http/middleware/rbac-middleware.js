"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.requireRoles = requireRoles;
function requireRoles(...allowedRoles) {
    return (req, res, next) => {
        const auth = req.authContext;
        if (!auth) {
            res.status(401).json({
                error: "unauthorized",
                message: "Contexto de autenticacao nao encontrado."
            });
            return;
        }
        const granted = auth.roles.some((role) => allowedRoles.includes(role));
        if (!granted) {
            res.status(403).json({
                error: "forbidden",
                message: "Perfil sem permissao para este recurso."
            });
            return;
        }
        next();
    };
}
