"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.correlationIdMiddleware = correlationIdMiddleware;
const node_crypto_1 = __importDefault(require("node:crypto"));
function correlationIdMiddleware(req, res, next) {
    const incoming = req.header("x-correlation-id");
    const correlationId = incoming?.trim() || node_crypto_1.default.randomUUID();
    req.correlationId = correlationId;
    res.setHeader("x-correlation-id", correlationId);
    next();
}
