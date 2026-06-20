"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.parsePortalListLimit = parsePortalListLimit;
exports.encodePortalCursor = encodePortalCursor;
exports.decodePortalCursor = decodePortalCursor;
exports.parseChargeListCursor = parseChargeListCursor;
exports.parseClienteListCursor = parseClienteListCursor;
exports.chargeCursorFromCharge = chargeCursorFromCharge;
exports.clienteCursorFromRow = clienteCursorFromRow;
const zod_1 = require("zod");
const chargeCursorSchema = zod_1.z.object({
    k: zod_1.z.literal("chg"),
    v: zod_1.z.literal(1),
    ca: zod_1.z.string().min(1),
    id: zod_1.z.string().uuid()
});
const clienteCursorSchema = zod_1.z.object({
    k: zod_1.z.literal("cli"),
    v: zod_1.z.literal(1),
    nome: zod_1.z.string(),
    id: zod_1.z.string().uuid()
});
function parsePortalListLimit(raw, defaultLimit = 50) {
    const n = Math.floor(Number(raw));
    if (!Number.isFinite(n) || n < 1) {
        return defaultLimit;
    }
    return Math.min(n, 200);
}
function encodePortalCursor(payload) {
    return Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
}
function decodePortalCursor(raw) {
    if (!raw || typeof raw !== "string" || !raw.trim()) {
        return null;
    }
    try {
        const json = Buffer.from(raw.trim(), "base64url").toString("utf8");
        const data = JSON.parse(json);
        return data ?? null;
    }
    catch {
        return null;
    }
}
function parseChargeListCursor(raw) {
    if (!raw || typeof raw !== "string" || !raw.trim()) {
        return null;
    }
    const d = decodePortalCursor(raw);
    if (d === null) {
        return "invalid";
    }
    const p = chargeCursorSchema.safeParse(d);
    return p.success ? p.data : "invalid";
}
function parseClienteListCursor(raw) {
    if (!raw || typeof raw !== "string" || !raw.trim()) {
        return null;
    }
    const d = decodePortalCursor(raw);
    if (d === null) {
        return "invalid";
    }
    const p = clienteCursorSchema.safeParse(d);
    return p.success ? p.data : "invalid";
}
function chargeCursorFromCharge(row) {
    return encodePortalCursor({
        k: "chg",
        v: 1,
        ca: row.createdAt,
        id: row.id
    });
}
function clienteCursorFromRow(row) {
    return encodePortalCursor({
        k: "cli",
        v: 1,
        nome: row.nome,
        id: row.id
    });
}
