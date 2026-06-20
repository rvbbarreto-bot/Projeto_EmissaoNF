export type CanonicalChargeStatus =
  | "rascunho"
  | "emitida"
  | "enviada"
  | "pendente_pagamento"
  | "paga"
  | "vencida"
  | "cancelada"
  | "erro_emissao";

export type Charge = {
  id: string;
  tenantId: string;
  reference: string;
  idempotencyKey: string;
  amount: string;
  dueDate: string;
  canonicalStatus: CanonicalChargeStatus;
  provider: string | null;
  providerChargeId: string | null;
  metadata: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
};
