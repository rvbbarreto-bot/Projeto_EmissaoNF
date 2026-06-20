"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.createFiscalInternalRouter = createFiscalInternalRouter;
const express_1 = __importStar(require("express"));
const tenant_fiscal_policy_1 = require("../../domain/tenant-fiscal-policy");
const safe_fiscal_engine_1 = require("../../safe-fiscal-engine");
const safeEngine = new safe_fiscal_engine_1.SafeFiscalEngine();
function createFiscalInternalRouter() {
    const r = (0, express_1.Router)();
    r.use(express_1.default.json({ limit: "512kb" }));
    r.post("/calculate-safe", (req, res) => {
        const expected = process.env.FISCAL_INTERNAL_KEY?.trim();
        if (!expected) {
            res.status(503).json({
                error: "fiscal_internal_disabled",
                message: "Defina FISCAL_INTERNAL_KEY para habilitar este endpoint."
            });
            return;
        }
        const sent = String(req.headers["x-internal-key"] ?? "").trim();
        if (sent !== expected) {
            res.status(401).json({ error: "unauthorized" });
            return;
        }
        let body;
        try {
            body = req.body;
            if (!body?.input || !body?.policy) {
                res.status(400).json({ error: "invalid_body", message: "input e policy são obrigatórios." });
                return;
            }
            (0, tenant_fiscal_policy_1.parseTenantFiscalPolicy)(body.policy);
        }
        catch (e) {
            const message = e instanceof Error ? e.message : "payload inválido";
            res.status(400).json({ error: "validation_error", message });
            return;
        }
        try {
            const result = safeEngine.calculateSafe(body.input, body.policy);
            res.json(result);
        }
        catch (e) {
            const message = e instanceof Error ? e.message : "erro";
            if (message === "TENANT_MISMATCH") {
                res.status(400).json({ error: "tenant_mismatch", message });
                return;
            }
            res.status(500).json({ error: "fiscal_calculation_failed", message });
        }
    });
    return r;
}
