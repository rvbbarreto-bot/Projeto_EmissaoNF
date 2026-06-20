# Prioridade PO + gestão — pós-aprovação cliente (sinal verde)

**Contexto (abr/2026):** o **cliente aprovou a entrega total do produto** no âmbito do piloto acordado. Isto **não substitui** evidência técnica em staging (OPS/QA), mas **remove bloqueio comercial** e prioriza **fecho operacional + qualidade + próxima onda fiscal**.

**Papel sénior de produto (este documento):** traduzir aprovação do cliente numa **sequência única** que o gerente de desenvolvimento executa com o time, sem reabrir escopo W3/W4 nesta sprint.

---

## 1) Sequência acordada (uma frente + paralelo seguro)

| Ordem | ID | O quê | Dono típico | Nota PO |
|------:|----|--------|-------------|---------|
| 1 | **OPS-02** (não “PS-02”) | Variáveis n8n + rede até API | Eng n8n + DevOps | Bloqueia tudo o resto “real”. |
| 2 | **OPS-03** | Snippet + IF `governance_ok` antes do Focus | Eng n8n | Ramo false com mensagem ao operador/cliente. |
| 3 | **OPS-05** | Bateria T1–T5 em staging | QA + Eng | Evidência no `WAR_ROOM_E_ACOMPANHAMENTO_WAVE1.md`. |
| 4 | **QA-02** | Matriz regressão n8n (`MATRIZ_REGRESSAO_N8N_WAVE1.md`) | QA | Depois de OPS-03 estável. |
| 5 | **B.2** *ou* **C.2** | Ver secção 2 | Eng + (B.2: Fiscal) / (C.2: CS+PO) | Só iniciar quando 1–3 estiverem verdes ou com dono explícito em paralelo. |

**Regra de ouro:** não antecipar **OPS-04** (strict on em massa) até **OPS-05 + QA-02** verdes e **sign-off** PO num tenant piloto.

---

## 2) B.2 vs C.2 — decisão PO + gestão (recomendação)

| Opção | Valor imediato | Risco / dependência |
|--------|----------------|---------------------|
| **C.2** glossário mínimo | Suporte e escritório leem códigos (`PRE_EMIT_*`, `MATRIX_*`, auditoria) sem chamar engenharia. | Baixo; conteúdo revisável por consultor fiscal em 30 min. |
| **B.2** import CSV + preview | Publicação controlada da matriz fiscal versionada. | Médio: exige **validação fiscal** do ficheiro CSV e ambiente com migração **013**. |

**Recomendação sénior de produto:** em paralelo com OPS-02/03, **fechar C.2 primeiro** (documento canónico no repo). **B.2** assim que o consultor fiscal entregar **modelo CSV** homologado e um **matrix_version** por release — usar `POST /internal/admin/fiscal-matrix/csv-preview` antes de qualquer `apply`.

Se a PO decidir o contrário (matriz antes de glossário), inverter explicitamente numa linha `Decisão | Data | Dono` no canal.

---

## 3) Checklist PO (15 min)

- [ ] Tenant demo staging + responsável nomeado  
- [ ] Data pretendida para OPS-04 (strict) **só** após OPS-05 + QA-02  
- [ ] Confirmação de leitura do glossário C.2 ou pedido de alteração de wording  
- [ ] Para B.2: ficheiro CSV de exemplo aprovado pelo fiscal (uma linha + cabeçalho)

---

## 4) Referências técnicas

- Gate n8n: `docs/internal/N8N_INTEGRACAO_WAVE1.md`  
- Matriz B.2: `docs/internal/API_MATRIZ_FISCAL_CSV_B2.md` (preview/apply internos)  
- Glossário C.2: `docs/support/FISCAL_GOVERNANCE_CODES_GLOSSARY_V1.md`  
- Planilha: `docs/project/PLANILHA_DESENVOLVIMENTO_CONSOLIDADO.csv`

---

*Alinhamento: PO + gerente desenvolvimento + tech lead. Atualizar após primeira importação B.2 em staging.*
