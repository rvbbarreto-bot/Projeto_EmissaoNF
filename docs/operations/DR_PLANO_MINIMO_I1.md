# DR / segundo provedor (I.1) — plano mínimo

## Princípio

Não prometer **substituição total** da Focus sem matriz fiscal e sign-off; DR aqui é **continuidade operacional** (dados, filas, comunicação).

## Itens

1. **Postgres:** replicação / backup cross-region conforme orçamento.
2. **n8n:** export versionado de workflows críticos; runbook de rollback.
3. **API Node:** múltiplas instâncias ou cold standby documentado.
4. **Provedor NFS-e:** plano de contingência = fila manual + comunicação a clientes (template CS).

## Próximo passo

Workshop 60 min com **Arquiteto + Ops + PO** para preencher RTO alvo por componente.
