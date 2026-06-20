import { defineConfig } from "vitest/config";

/**
 * Cobertura de piloto: código de domínio/aplicação e plataforma testável em unitário.
 * Exclui HTTP handlers (supertest em integração), repositórios SQL e ficheiros só de tipos.
 */
const coverageExclude = [
  "src/**/*.d.ts",
  "src/dev/**",
  "src/server.ts",
  "src/**/infrastructure/**",
  "src/modules/billing-core/interfaces/http/billing-router.ts",
  "src/modules/identity-access/interfaces/http/auth-router.ts",
  "src/modules/inbox/interfaces/http/inbox-router.ts",
  "src/modules/invoices/interfaces/http/invoices-router.ts",
  "src/modules/invoices/application/invoice-status.ts",
  "src/modules/invoices/infrastructure/focus-nfe-gateway.ts",
  "src/modules/tenant-provisioning/interfaces/http/tenant-router.ts",
  "src/modules/portal-read/interfaces/http/portal-router.ts",
  "src/modules/fiscal-engine/interfaces/http/fiscal-internal-router.ts",
  "src/modules/nf-emissao/domain/emission-governance-types.ts",
  "src/modules/nf-lifecycle/domain/nf-issue-types.ts",
  "src/modules/nf-lifecycle/interfaces/http/nf-lifecycle-internal-router.ts",
  "src/modules/billing-core/domain/**",
  "src/shared/types/request-context.ts",
  "src/modules/fiscal-engine/index.ts",
  "src/modules/fiscal-engine/domain/fiscal-result.ts",
  "src/modules/fiscal-engine/domain/fiscal-safe-result.ts",
  "src/modules/fiscal-engine/domain/types.ts",
  "src/modules/fiscal-engine/strategies/legacy-nfse-national-strategy.ts",
  "src/modules/fiscal-engine/strategies/tax-calculation-strategy.ts"
];

export default defineConfig({
  test: {
    globals: true,
    environment: "node",
    /** Evita corrida entre ficheiros que mockam o mesmo módulo (`getPool`, etc.). */
    fileParallelism: false,
    include: ["tests/**/*.test.ts"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    coverage: {
      provider: "v8",
      include: ["src/**/*.ts"],
      exclude: coverageExclude,
      reportsDirectory: "./coverage",
      reporter: ["text", "text-summary", "html"],
      thresholds: {
        lines: 82,
        statements: 82,
        branches: 77,
        functions: 91
      }
    }
  }
});
