import express, { Router } from "express";
import type { TenantFiscalPolicy } from "../../domain/tenant-fiscal-policy";
import type { FiscalEngineInput } from "../../domain/types";
import { parseTenantFiscalPolicy } from "../../domain/tenant-fiscal-policy";
import { SafeFiscalEngine } from "../../safe-fiscal-engine";

const safeEngine = new SafeFiscalEngine();

type CalculateSafeBody = {
  input: Omit<FiscalEngineInput, "mode">;
  policy: TenantFiscalPolicy;
};

export function createFiscalInternalRouter(): Router {
  const r = Router();
  r.use(express.json({ limit: "512kb" }));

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

    let body: CalculateSafeBody;
    try {
      body = req.body as CalculateSafeBody;
      if (!body?.input || !body?.policy) {
        res.status(400).json({ error: "invalid_body", message: "input e policy são obrigatórios." });
        return;
      }
      parseTenantFiscalPolicy(body.policy);
    } catch (e) {
      const message = e instanceof Error ? e.message : "payload inválido";
      res.status(400).json({ error: "validation_error", message });
      return;
    }

    try {
      const result = safeEngine.calculateSafe(body.input, body.policy);
      res.json(result);
    } catch (e) {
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
