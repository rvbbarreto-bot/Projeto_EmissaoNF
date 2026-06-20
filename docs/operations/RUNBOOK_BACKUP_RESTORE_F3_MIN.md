# Backup e restore (F.3) — runbook mínimo

## Objetivo

Definir **RPO/RTO** alvo com o fornecedor de Postgres (RDS, Cloud SQL, self-hosted) e **validar restore em staging** pelo menos **trimestralmente**.

## Passos (alto nível)

1. Confirmar política de backup automático (PITR on/off, retenção).
2. Criar **snapshot manual** antes de migração de risco ou alteração massiva em `automacao.*`.
3. Em **staging**, restaurar para instância nova, apontar `DATABASE_URL` de teste, correr `npm run test:integration` e smoke `pre-emit-check`.
4. Documentar tempo real de restore e lacunas (extensões, roles).

## Critério de aceite F.3

Restore em staging **bem-sucedido** com registo (data, executor, duração, versão Postgres).
