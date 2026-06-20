import { randomUUID } from "crypto";
import type {
  FiscalProviderGateway,
  ProviderIssueInvoiceInput,
  ProviderIssueInvoiceResult
} from "./fiscal-provider-gateway";

function withTimeout(ms: number): AbortSignal {
  const ctrl = new AbortController();
  setTimeout(() => ctrl.abort(), ms).unref?.();
  return ctrl.signal;
}

export class FocusNfeGateway implements FiscalProviderGateway {
  constructor(
    private readonly apiBaseUrl: string,
    private readonly token: string,
    private readonly timeoutMs = 10000
  ) {}

  async issueInvoice(input: ProviderIssueInvoiceInput): Promise<ProviderIssueInvoiceResult> {
    const ref = input.ref || randomUUID();
    const url = `${this.apiBaseUrl.replace(/\/+$/u, "")}/v2/nfse?ref=${encodeURIComponent(ref)}`;
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${this.token}`,
        "x-environment": input.environment
      },
      body: JSON.stringify(input.payload ?? {}),
      signal: withTimeout(this.timeoutMs)
    });
    const body = await response.json().catch(() => ({}));
    return {
      providerRef: ref,
      statusCode: response.status,
      responseBody: body
    };
  }

  async getInvoiceStatus(providerRef: string): Promise<unknown> {
    const url = `${this.apiBaseUrl.replace(/\/+$/u, "")}/v2/nfse/${encodeURIComponent(providerRef)}`;
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${this.token}` },
      signal: withTimeout(this.timeoutMs)
    });
    return response.json().catch(() => ({}));
  }

  async cancelInvoice(providerRef: string): Promise<unknown> {
    const url = `${this.apiBaseUrl.replace(/\/+$/u, "")}/v2/nfse/${encodeURIComponent(providerRef)}/cancel`;
    const response = await fetch(url, {
      method: "POST",
      headers: { authorization: `Bearer ${this.token}` },
      signal: withTimeout(this.timeoutMs)
    });
    return response.json().catch(() => ({}));
  }

  async downloadXml(providerRef: string): Promise<string> {
    const url = `${this.apiBaseUrl.replace(/\/+$/u, "")}/v2/nfse/${encodeURIComponent(providerRef)}/xml`;
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${this.token}` },
      signal: withTimeout(this.timeoutMs)
    });
    return response.text();
  }

  async downloadPdf(providerRef: string): Promise<string> {
    const url = `${this.apiBaseUrl.replace(/\/+$/u, "")}/v2/nfse/${encodeURIComponent(providerRef)}/pdf`;
    const response = await fetch(url, {
      headers: { authorization: `Bearer ${this.token}` },
      signal: withTimeout(this.timeoutMs)
    });
    return response.text();
  }
}

export class MockFocusGateway implements FiscalProviderGateway {
  async issueInvoice(input: ProviderIssueInvoiceInput): Promise<ProviderIssueInvoiceResult> {
    return {
      providerRef: input.ref || randomUUID(),
      statusCode: 202,
      responseBody: { ok: true, mode: "mock_focus", accepted: true }
    };
  }
  async getInvoiceStatus(): Promise<unknown> {
    return { status: "processing" };
  }
  async cancelInvoice(): Promise<unknown> {
    return { ok: true };
  }
  async downloadXml(): Promise<string> {
    return "<xml></xml>";
  }
  async downloadPdf(): Promise<string> {
    return "mock-pdf";
  }
}

export function isMockFocusGateway(g: FiscalProviderGateway): g is MockFocusGateway {
  return g instanceof MockFocusGateway;
}

function resolveMode(): string {
  return (process.env.FOCUS_GATEWAY_MODE ?? "").trim().toLowerCase();
}

/**
 * Resolve o gateway Focus. Em `NODE_ENV=production` não há fallback silencioso para mock:
 * exige `FOCUS_GATEWAY_MODE` explícito (`live` ou `mock`) e credenciais completas em modo live.
 */
export function resolveFiscalProviderGateway(): FiscalProviderGateway {
  const isProd = process.env.NODE_ENV === "production";
  const mode = resolveMode();

  if (isProd) {
    if (mode !== "live" && mode !== "mock") {
      throw new Error("focus_gateway_mode_required_production");
    }
    if (mode === "mock") {
      return new MockFocusGateway();
    }
    const apiBaseUrl = process.env.FOCUS_API_BASE_URL?.trim();
    const token = process.env.FOCUS_API_TOKEN?.trim();
    if (!apiBaseUrl || !token) {
      throw new Error("focus_live_credentials_missing_production");
    }
    return new FocusNfeGateway(apiBaseUrl, token, Number(process.env.FOCUS_TIMEOUT_MS ?? 10000));
  }

  const live = mode === "live";
  if (!live) {
    return new MockFocusGateway();
  }
  const apiBaseUrl = process.env.FOCUS_API_BASE_URL?.trim();
  const token = process.env.FOCUS_API_TOKEN?.trim();
  if (!apiBaseUrl || !token) {
    return new MockFocusGateway();
  }
  return new FocusNfeGateway(apiBaseUrl, token, Number(process.env.FOCUS_TIMEOUT_MS ?? 10000));
}
