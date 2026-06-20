import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { assertFocusGatewayBootConfig } from "../../src/platform/boot/validate-production-env";
import {
  isMockFocusGateway,
  MockFocusGateway,
  resolveFiscalProviderGateway
} from "../../src/modules/invoices/infrastructure/focus-nfe-gateway";

describe("Focus gateway — produção e mock", () => {
  beforeEach(() => {
    vi.unstubAllEnvs();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("produção sem FOCUS_GATEWAY_MODE falha no boot (assertFocusGatewayBootConfig)", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FOCUS_GATEWAY_MODE", "");
    expect(() => assertFocusGatewayBootConfig()).toThrow(/FOCUS_GATEWAY_MODE/);
  });

  it("produção live sem FOCUS_API_TOKEN falha no boot", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FOCUS_GATEWAY_MODE", "live");
    vi.stubEnv("FOCUS_API_BASE_URL", "https://api.focus.example");
    vi.stubEnv("FOCUS_API_TOKEN", "");
    expect(() => assertFocusGatewayBootConfig()).toThrow(/FOCUS_API_TOKEN/);
  });

  it("produção live sem FOCUS_API_BASE_URL falha no boot", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FOCUS_GATEWAY_MODE", "live");
    vi.stubEnv("FOCUS_API_BASE_URL", "");
    vi.stubEnv("FOCUS_API_TOKEN", "token");
    expect(() => assertFocusGatewayBootConfig()).toThrow(/FOCUS_API_BASE_URL/);
  });

  it("desenvolvimento pode usar mock quando modo não é live", () => {
    vi.stubEnv("NODE_ENV", "development");
    vi.stubEnv("FOCUS_GATEWAY_MODE", "");
    const g = resolveFiscalProviderGateway();
    expect(isMockFocusGateway(g)).toBe(true);
    expect(g).toBeInstanceOf(MockFocusGateway);
  });

  it("homologação / staging explícito pode usar mock", () => {
    vi.stubEnv("NODE_ENV", "staging");
    vi.stubEnv("FOCUS_GATEWAY_MODE", "mock");
    const g = resolveFiscalProviderGateway();
    expect(isMockFocusGateway(g)).toBe(true);
  });

  it("produção explicitamente mock resolve para MockFocusGateway (send ainda bloqueia em /invoices)", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FOCUS_GATEWAY_MODE", "mock");
    const g = resolveFiscalProviderGateway();
    expect(isMockFocusGateway(g)).toBe(true);
  });

  it("produção live sem credenciais: resolveFiscalProviderGateway lança (sem fallback silencioso)", () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("FOCUS_GATEWAY_MODE", "live");
    vi.stubEnv("FOCUS_API_BASE_URL", "");
    vi.stubEnv("FOCUS_API_TOKEN", "");
    expect(() => resolveFiscalProviderGateway()).toThrow(/focus_live_credentials_missing_production/);
  });
});
