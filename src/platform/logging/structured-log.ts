import type { Request } from "express";

export type LogLevel = "debug" | "info" | "warn" | "error";

export type StructuredLogEvent = {
  level: LogLevel;
  event_code: string;
  message: string;
  service?: string;
  correlation_id?: string | null;
  tenant_id?: string | null;
  payload_redacted?: Record<string, unknown>;
};

const SERVICE = "automacao-saas-core";

export function structuredLog(event: StructuredLogEvent): void {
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

export function logFromRequest(
  req: Pick<Request, "correlationId">,
  event: Omit<StructuredLogEvent, "correlation_id">
): void {
  structuredLog({
    ...event,
    correlation_id: req.correlationId ?? null
  });
}
