import type { Request } from "express";
import rateLimit, { ipKeyGenerator } from "express-rate-limit";

function envBool(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (!raw) return fallback;
  const normalized = raw.trim().toLowerCase();
  return !["0", "false", "off", "no"].includes(normalized);
}

function envNum(name: string, fallback: number): number {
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

function keyGenerator(req: Request): string {
  const ip = ipKeyGenerator(req.ip || "unknown-ip");
  const tenant = req.tenantContext?.tenantId || String(req.headers["x-tenant-id"] ?? "no-tenant");
  return `${ip}|${tenant}`;
}

function buildLimiter(max: number) {
  if (!RATE_LIMIT_ENABLED) {
    return (_req: Request, _res: unknown, next: () => void) => next();
  }
  return rateLimit({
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

export const internalRateLimiter = buildLimiter(MAX_INTERNAL);
export const authRateLimiter = buildLimiter(MAX_AUTH);
export const webhookRateLimiter = buildLimiter(MAX_WEBHOOK);
export const invoicesRateLimiter = buildLimiter(MAX_INVOICES);
export const defaultRateLimiter = buildLimiter(MAX_DEFAULT);

