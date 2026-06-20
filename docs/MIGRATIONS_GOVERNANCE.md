# P1.5 - Governança Formal de Migrations

## Controle implementado

- Tabela de controle: `public.schema_migrations`.
- Campos: `migration_name`, `checksum`, `applied_at`, `execution_time_ms`, `status`, `error_message`.
- Ordem determinística: execução por nome de arquivo ordenado.
- Deduplicação: migration já aplicada com mesmo checksum é `SKIP`.
- Proteção de drift: mesmo nome com checksum diferente falha execução.
- Lock de concorrência: `pg_advisory_lock(hashtext('schema_migrations_lock'))`.

## Fluxo esperado

1. `npm run migrate` em banco limpo aplica pendentes e registra `success`.
2. `npm run migrate` novamente retorna `SKIP` para já aplicadas.
3. Se arquivo for alterado com mesmo nome, script aborta por checksum divergente.
4. Em erro, registra `failed` com `error_message`.

## Comandos úteis

```bash
npm run migrate
npm run migrate
```

```sql
SELECT migration_name, checksum, status, applied_at, execution_time_ms
FROM public.schema_migrations
ORDER BY id;
```

