# Vista gerencial — planilha de desenvolvimento (`PLANILHA_DESENVOLVIMENTO_CONSOLIDADO.csv`)

## Como baixar e abrir

1. Ficheiro: **`docs/project/PLANILHA_DESENVOLVIMENTO_CONSOLIDADO.csv`**
2. Abrir no **Excel / LibreOffice / Google Sheets** (importar CSV).
3. Separador: **`;`** (ponto e vírgula), codificação **UTF-8**. Se o Excel desalinhar colunas, usar “Dados → De texto/CSV” e escolher `;` como delimitador.

## Análise em equipa (para não ficar nada de fora)

Sessão sugerida: **60 minutos**, com **PO, Eng, QA, Ops/DevOps, CS, Fiscal (ou representante)**.

| Bloco | Tempo | Actividade |
|-------|--------|------------|
| 1 | 10 min | PO apresenta colunas: Épico, ID, Status, Prioridade. |
| 2 | 35 min | **Linha a linha** onde `Status` = `Pendente`, `Parcial` ou `Nao iniciado`: atribuir **nome** no lugar de “Dono sugerido” e data alvo. |
| 3 | 10 min | Listar **lacunas** que não existem na planilha (cada um diz 1 coisa). Anotar em quadro / novas linhas no CSV na próxima revisão. |
| 4 | 5 min | Acordar **próxima revisão** da planilha (ex.: quinzenal ou após cada release). |

**Linha `COORD-02`:** existe precisamente para fechar o risco “ficou algo fora da análise” — marcar como **Feito** só depois desta sessão.

## O que falta para “concluir o desenvolvimento como um todo”

O **produto SaaS completo** alinhado ao `docs/PLANO_DESENVOLVIMENTO_SAAS.md` inclui **Épicos A–I** (vários trimestres). **Não é um único marco técnico.**

Visão resumida:

| Faixa | Significado | Estado típico |
|-------|-------------|----------------|
| **Wave 1 imediata (P0)** | Gate + operação + strict por decisão + bateria de testes | **Dev:** grande parte **feita**. **Falta:** OPS-01 a OPS-05 (envs, n8n, decisão strict, QA executa matriz). |
| **Wave 1–2 (P1)** | Matriz fiscal B.*, relatório C.1, integrações E.4, observabilidade F.2–F.3 | **Maioria não iniciada** ou parcial no código. |
| **Wave 3+ (P2–P3)** | Self-service E.1 completo, G.*, H.*, I.* | **Planeado** no roadmap. |

**Frase para comité:** “O **núcleo Wave 1 de governança** está implementado no código e na base; o **go-live de valor** depende de operação (chaves, n8n, strict). O **SaaS completo** do plano continua com backlog estruturado na planilha até às waves 2–4.”

## Ligações

- Plano mestre: `docs/PLANO_DESENVOLVIMENTO_SAAS.md`
- Wave 1 coordenação: `docs/internal/WAVE1_COORDENACAO_TIME_P1_P2.md`
- War room e testes: `docs/internal/WAR_ROOM_E_ACOMPANHAMENTO_WAVE1.md`
- Sprint “planilha” (o que foi código vs o que fica): `docs/internal/WAR_ROOM_SPRINT_PLANILHA.md`
