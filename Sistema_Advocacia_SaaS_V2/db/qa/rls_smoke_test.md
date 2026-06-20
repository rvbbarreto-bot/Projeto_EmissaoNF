# Teste manual de isolamento RLS (Foundation)

## Objetivo

Provar que o usuário **A** não lê `contacts` do tenant **B**.

## Pré-requisitos

- Dois tenants: `escritorio-piloto` (seed) e criar manualmente `tenant-b` com slug distinto.
- Dois usuários Auth: `user-a@...` e `user-b@...`.
- `tenant_memberships`: A → tenant piloto; B → `tenant-b`.
- Inserir um `contact` em cada tenant (via SQL Editor com service role).

## Passos

1. Login no app como **A** → anotar quantidade de linhas e `tenant_id` exibidos (prefixo).
2. Logout; login como **B** → conferir que **não** aparecem contacts do tenant de A.
3. (Opcional) No SQL Editor **como service role**, `SELECT * FROM contacts` deve mostrar ambos; como JWT de A via PostgREST só os de A.

## Falha esperada = sucesso

- Usuário A tenta `GET` com `apikey` anon + bearer de A em query forçada por `tenant_id` de B: **0 linhas** ou erro de política.

## Evidência para comitê

Anexar prints ou log da requisição (sem expor secrets).
