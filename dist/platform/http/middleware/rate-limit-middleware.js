"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.defaultRateLimiter = exports.invoicesRateLimiter = exports.webhookRateLimiter = exports.authRateLimiter = exports.internalRateLimiter = void 0;
const express_rate_limit_1 = __importDefault(require("express-rate-limit"));
function envBool(name, fallback) {
    const raw = process.env[name];
    if (!raw)
        return fallback;
    const normalized = raw.trim().toLowerCase();
    return !["0", "false", "off", "no"].includes(normalized);
}
function envNum(name, fallback) {
    const raw = Number(process.env[name] ?? NaN);
    return Number.isFinite(raw) && raw > 0 ? raw : fallback;
}
const RATE_LIMIT_ENABLED = envBool("RATE_LIMIT_ENABLED", process.env.NODE_ENV !== "test");
const WINDOW_MS = envNum("RATE_LIMIT_WINDOW_MS", 60_000);
const MAX_DEFAULT = envNum("RATE_LIMIT_MAX_DEFAULT", 100);
const MAX_AUTH = envNum("RATE_LIMIT_MAX_AUTH", 10);
const MAX_WEBHOOK = envNum("RATE_LIMIT_MAX_WEBHOOK", 60);
const MAX_INTERNAL = envNum("RATE_LIMIT_MAX_INTERNAL", 120);
const MAX_INVOICES = envNum("RATE_LIMIT_MAX_INVOICES", 80);
function keyGenerator(req) {
    const ip = req.ip || "unknown-ip";
    const tenant = req.tenantContext?.tenantId || String(req.headers["x-tenant-id"] ?? "no-tenant");
    return `${ip}|${tenant}`;
}
function buildLimiter(max) {
    if (!RATE_LIMIT_ENABLED) {
        return (_req, _res, next) => next();
    }
    return (0, express_rate_limit_1.default)({
        windowMs: WINDOW_MS,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        keyGenerator,
        handler: (req, res) => {
            res.status(429).json({
                error: "rate_limit_exceeded",
                message: "Limite de requisições excedido para esta rota.",
                route: req.path
            });
        }
    });
}
exports.internalRateLimiter = buildLimiter(MAX_INTERNAL);
exports.authRateLimiter = buildLimiter(MAX_AUTH);
exports.webhookRateLimiter = buildLimiter(MAX_WEBHOOK);
exports.invoicesRateLimiter = buildLimiter(MAX_INVOICES);
exports.defaultRateLimiter = buildLimiter(MAX_DEFAULT);
