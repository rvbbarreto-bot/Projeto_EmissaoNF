import "dotenv/config";
import fs from "node:fs";
import path from "node:path";
import pg from "pg";

async function main(): Promise<void> {
  const file = process.argv[2]?.trim();
  if (!file) {
    console.error("Uso: tsx scripts/apply-sql-file.ts <ficheiro.sql>");
    process.exit(1);
  }
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    console.error("Defina DATABASE_URL.");
    process.exit(1);
  }
  const resolved = path.isAbsolute(file) ? file : path.join(process.cwd(), file);
  const sql = fs.readFileSync(resolved, "utf8");
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    await client.query(sql);
  } finally {
    await client.end();
  }
  console.log("[apply-sql-file] OK:", resolved);
}

main().catch((e) => {
  console.error("[apply-sql-file] falhou:", e);
  process.exit(1);
});
