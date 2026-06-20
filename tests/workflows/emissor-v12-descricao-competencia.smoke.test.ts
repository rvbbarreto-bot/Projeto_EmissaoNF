import { describe, expect, it } from "vitest";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, "..", "..");
const wfPath = path.join(root, "workflows", "Emissor_NF_V12_Descricao_Competencia.json");

describe("Emissor_NF_V12_Descricao_Competencia.json (smoke)", () => {
  it("parseia e contém nós V12 e encadeamento pós Preparar Ref NF", () => {
    const data = JSON.parse(fs.readFileSync(wfPath, "utf8")) as {
      name: string;
      nodes: { name: string; type: string }[];
      connections: Record<string, { main: { node: string }[][] }>;
    };

    expect(data.name).toContain("V12");
    const names = new Set(data.nodes.map((n) => n.name));
    expect(names.has("V12 | Descrição x Competência")).toBe(true);
    expect(names.has("V12 | Descrição bloqueia emissão?")).toBe(true);

    const pre = data.connections["Preparar Ref NF"]?.main?.[0]?.[0]?.node;
    expect(pre).toBe("V12 | Descrição x Competência");

    const v12out = data.connections["V12 | Descrição x Competência"]?.main?.[0]?.[0]?.node;
    expect(v12out).toBe("V12 | Descrição bloqueia emissão?");

    const ifOut = data.connections["V12 | Descrição bloqueia emissão?"]?.main;
    expect(ifOut?.[0]?.[0]?.node).toBe("Preparar Envio NF Cliente");
    expect(ifOut?.[1]?.[0]?.node).toBe("Salvar Solicitacao NF");
  });

  it("Resolver Tenant SaaS inclui descricao_competencia_check", () => {
    const data = JSON.parse(fs.readFileSync(wfPath, "utf8")) as {
      nodes: { name: string; parameters?: { query?: string } }[];
    };
    const resolver = data.nodes.find((n) => n.name === "Resolver Tenant SaaS");
    expect(resolver?.parameters?.query).toContain("descricao_competencia_check");
  });

  it("Salvar Solicitacao NF persiste aviso em payload_envio JSON", () => {
    const data = JSON.parse(fs.readFileSync(wfPath, "utf8")) as {
      nodes: { name: string; parameters?: { query?: string } }[];
    };
    const salvar = data.nodes.find((n) => n.name === "Salvar Solicitacao NF");
    expect(salvar?.parameters?.query).toContain("descricao_competencia_aviso");
  });
});
