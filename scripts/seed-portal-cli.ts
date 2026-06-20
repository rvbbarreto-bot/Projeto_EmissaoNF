import "dotenv/config";
import { runSeedPortalHappyPath } from "../src/dev/seed-portal-happy-path";

async function main(): Promise<void> {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error("Defina DATABASE_URL.");
    process.exit(1);
  }
  const r = await runSeedPortalHappyPath(url);
  console.log("[seed:portal] OK — use este tenant_id no login (campo Tenant / Escritório):");
  console.log(r.automacaoTenantId);
  console.log("Email:", r.portalEmail);
}

main().catch((e) => {
  console.error("[seed:portal] falhou:", e);
  process.exit(1);
});
