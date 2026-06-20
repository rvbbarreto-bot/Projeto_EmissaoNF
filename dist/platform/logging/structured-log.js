"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.structuredLog = structuredLog;
exports.logFromRequest = logFromRequest;
const SERVICE = "automacao-saas-core";
function structuredLog(event) {
    const line = {
        ts: new Date().toISOString(),
        service: event.service ?? SERVICE,
        level: event.level,
        event_code: event.event_code,
        message: event.message,
        correlation_id: event.correlation_id ?? null,
        tenant_id: event.tenant_id ?? null,
        ...(event.payload_redacted ? { payload_redacted: event.payload_redacted } : {})
    };
    const serialized = JSON.stringify(line);
    if (event.level === "error") {
        // eslint-disable-next-line no-console
        console.error(serialized);
        return;
    }
    if (event.level === "warn") {
        // eslint-disable-next-line no-console
        console.warn(serialized);
        return;
    }
    // eslint-disable-next-line no-console
    console.log(serialized);
}
function logFromRequest(req, event) {
    structuredLog({
        ...event,
        correlation_id: req.correlationId ?? null
    });
}
