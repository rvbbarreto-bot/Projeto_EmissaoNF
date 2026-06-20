"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.signAccessToken = signAccessToken;
exports.verifyAccessToken = verifyAccessToken;
const jsonwebtoken_1 = __importDefault(require("jsonwebtoken"));
const DEFAULT_EXPIRATION = "15m";
function getJwtSecret() {
    const secret = process.env.JWT_SECRET?.trim();
    if (!secret) {
        throw new Error("JWT_SECRET nao configurado");
    }
    return secret;
}
function signAccessToken(claims) {
    return jsonwebtoken_1.default.sign(claims, getJwtSecret(), {
        expiresIn: DEFAULT_EXPIRATION
    });
}
function verifyAccessToken(token) {
    const decoded = jsonwebtoken_1.default.verify(token, getJwtSecret());
    if (!decoded || typeof decoded !== "object") {
        throw new Error("Token JWT invalido");
    }
    const sub = typeof decoded.sub === "string" ? decoded.sub : "";
    const tid = typeof decoded.tid === "string" ? decoded.tid : "";
    const roles = Array.isArray(decoded.roles) ? decoded.roles.filter((r) => typeof r === "string") : [];
    if (!sub || !tid) {
        throw new Error("Claims obrigatorias ausentes no JWT");
    }
    return {
        sub,
        tid,
        roles: roles
    };
}
