# F1b — Lacunas NT / Focus vs `focus_payload` v1

**Objetivo:** apoiar homologação Focus sem misturar campos experimentais no JSON principal (`schema: exeq.focus_br_nfse.v1`).

---

## 1) Onde aparece no produto

- Resposta de `POST /internal/rt-fiscal/focus-payload-preview`: objeto **`nt_readiness`** (`schema: exeq.nt_readiness.v0`), **fora** de `focus_payload`.
- Lista estável em código: `src/modules/rt-fiscal-deterministic/application/nt-readiness-v0.ts` (`NT_MISSING_FOR_FULL_COMPLIANCE_V0`).

---

## 2) Uso recomendado (integração + fiscal)

1. Gerar `focus_payload` e enviar ao Focus em **staging**.
2. Para cada rejeição ou aviso do provedor, mapear o campo ao identificador em `missing_for_full_nt_compliance` (ou abrir novo item na lista, via PR, com parecer fiscal).
3. Quando o Focus aceitar o leiaute mínimo do piloto, documentar **quais** chaves da lista foram resolvidas com quais extensões ao payload (v1.1, v2, etc.).

---

## 3) Princípio

Nada aqui **calcula** IBS/CBS nem interpreta NT — só declara lacunas conhecidas para não haver falso “pronto para produção”.

---

*Revisão: PO + fiscal + integração após primeira homologação Focus.*
