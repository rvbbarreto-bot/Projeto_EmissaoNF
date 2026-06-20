# Portal web (mesmo BD do n8n) — o que você faz vs o que o repositório cobre

## 1. Parte 1 — Banco de dados (PostgreSQL)

Use o **mesmo** banco que o n8n e as migrações deste repositório (mesmo host/database nas credenciais).

### 1.1 Backup e migração `004`

1. **Backup** do banco antes de qualquer DDL (obrigatório em produção).
2. No pgAdmin: abra **`db/migrations/004_portal_web_multiescritorio.sql`**, **não selecione só um trecho** — execute o arquivo **inteiro** (F5). Se aparecer `schema "portal" does not exist`, rode antes **`db/migrations/004_fix_schema_portal_only.sql`** e depois o `004` completo de novo.

### 1.2 Conferência do schema, tabelas e view

Execute e confira:

- `SELECT schema_name FROM information_schema.schemata WHERE schema_name = 'portal';` — deve retornar `portal`.
- `SELECT table_name FROM information_schema.tables WHERE table_schema = 'portal' ORDER BY table_name;` — esperado: `app_user`, `membership`; a view `vw_notas_fiscais_resumo` também pode aparecer nesta lista no PostgreSQL.
- `SELECT COUNT(*) FROM portal.vw_notas_fiscais_resumo;` e `SELECT COUNT(*) FROM automacao.notas_fiscais;` — em condição normal, **o mesmo número de linhas** (uma por NF).

### 1.3 Usuário piloto (`portal.app_user`)

Ajuste e-mail e nome. Exemplo:

```sql
INSERT INTO portal.app_user (email, full_name)
VALUES ('seu.email@empresa.com.br', 'Admin Piloto')
ON CONFLICT (email) DO UPDATE SET full_name = EXCLUDED.full_name;
```

### 1.4 Membership — descobrir `slug` e validar o JOIN (diagnóstico obrigatório)

O `INSERT` em `portal.membership` usa `INNER JOIN automacao.tenants` pelo **`slug`**. Esse valor deve ser **idêntico** ao que está no banco: **espaços, acentuação e maiúsculas importam**. Placeholders do tipo `SEU-SLUG-AQUI` **não** correspondem a nenhuma linha e geram **0 linhas inseridas** sem erro.

**A) Confirmar o usuário**

```sql
SELECT id, email FROM portal.app_user WHERE email = 'seu.email@empresa.com.br';
```

**B) Listar tenants e copiar o `slug` exato**

```sql
SELECT id, slug, nome, ativo
FROM automacao.tenants
ORDER BY slug;
```

> Exemplo real de ambiente: um único tenant pode ter `slug` como `SUA OPERAÇÃO NO AUTOMÁTICO` (texto com espaços). Nesse caso o `JOIN` deve usar **exatamente** essa string entre aspas simples.

**C) Testar o JOIN sem inserir** (substitua o literal pelo **`slug` copiado do resultado B**, ou use a variante por `id` no passo 1.5)

```sql
SELECT u.id AS app_user_id, t.id::text AS tenant_id, t.slug, t.ativo
FROM portal.app_user u
INNER JOIN automacao.tenants t ON t.slug = 'COLE_AQUI_O_SLUG_EXATO_DA_QUERY_B'
WHERE u.email = 'seu.email@empresa.com.br'
  AND t.ativo = TRUE;
```

- Se **C** retornar **0 linhas**: e-mail errado, `slug` diferente do banco, ou nenhum tenant com `ativo = TRUE`.
- Se **C** retornar **1 linha**: pode prosseguir ao `INSERT` abaixo.

### 1.5 Inserir `portal.membership`

**Opção A — por `slug` (mesmo critério do teste C)**

```sql
INSERT INTO portal.membership (app_user_id, tenant_id, role)
SELECT u.id, t.id::text, 'admin_escritorio'
FROM portal.app_user u
INNER JOIN automacao.tenants t ON t.slug = 'COLE_AQUI_O_SLUG_EXATO_DA_QUERY_B'
WHERE u.email = 'seu.email@empresa.com.br'
  AND t.ativo = TRUE;
```

**Opção B — por `id` do tenant (evita erro de digitação no slug)**

Use quando já souber o `id` retornado na query **1.4 B**. Ajuste o literal de `t.id` ao tipo da coluna no seu banco (inteiro, bigint ou UUID).

```sql
INSERT INTO portal.membership (app_user_id, tenant_id, role)
SELECT u.id, t.id::text, 'admin_escritorio'
FROM portal.app_user u
CROSS JOIN automacao.tenants t
WHERE u.email = 'seu.email@empresa.com.br'
  AND t.ativo = TRUE
  AND t.id = 1;
```

Substitua `1` pelo `id` exibido em `SELECT id, slug, nome, ativo FROM automacao.tenants`.

### 1.6 Conferir membership após o insert

```sql
SELECT m.id, u.email, m.tenant_id, m.role
FROM portal.membership m
JOIN portal.app_user u ON u.id = m.app_user_id;
```

### 1.7 Coluna `tenant_id` em `automacao.notas_fiscais`

Linhas antigas podem estar com `tenant_id` NULL. Após ajustar o n8n (seção 2), novas NFs devem vir preenchidas. **Backfill** opcional para histórico pode ser feito depois com regra de negócio aprovada.

Conferência sugerida:

```sql
SELECT COUNT(*) AS total_nf,
       COUNT(tenant_id) AS com_tenant_id,
       COUNT(*) FILTER (WHERE tenant_id IS NULL) AS sem_tenant_id
FROM automacao.notas_fiscais;
```

### 1.8 Colunas fiscais em `automacao.tenants` (fluxo n8n V10)

Necessárias para o nó **Resolver Tenant SaaS** — ver **seção 7** deste documento e migração **`db/migrations/002_automacao_tenant_fiscal.sql`**.

### 1.9 Vínculo portal ↔ billing (boletos / cobranças)

O catálogo do portal usa **`automacao.tenants`** (`portal.membership.tenant_id`). As cobranças do módulo billing ficam em **`public.charges`** com **`public.tenants`** (UUID). Para o portal listar boletos, crie o mapeamento:

1. Execute **`db/migrations/008_portal_billing_tenant_link.sql`** no mesmo banco (após `001` e `004`).
2. Insira uma linha por escritório — `automacao_tenant_id` deve ser **o mesmo texto** que você usa em `portal.membership.tenant_id` (em geral `automacao.tenants.id::text`).

```sql
-- Descobrir UUID em public.tenants (ex.: slug demo)
SELECT id, slug FROM tenants ORDER BY slug;

-- Descobrir id do escritório no automático
SELECT id::text, slug FROM automacao.tenants ORDER BY slug;

INSERT INTO portal.billing_tenant_link (automacao_tenant_id, public_tenant_id)
VALUES ('1', '00000000-0000-4000-8000-000000000001'::uuid)
ON CONFLICT (automacao_tenant_id) DO UPDATE
  SET public_tenant_id = EXCLUDED.public_tenant_id;
```

Substitua os literais pelos valores reais das duas queries. Sem essa linha, **`GET /v1/portal/cobrancas`** responde `200` com lista vazia e `billing_link_status: "missing"`.

### 1.10 Tabela `portal.cliente` (cadastro para cobrança)

1. Execute **`db/migrations/009_portal_cliente.sql`** no mesmo banco do portal.
2. Os endpoints **`/v1/portal/clientes`** exigem membership com papel **`admin_escritorio`** ou **`operador`** (definido em **`portal.membership.role`**).

---

## 2. O que você faz no n8n

1. **Rodar a migração `004` no Postgres antes** de reimportar/ativar o fluxo — senão o `INSERT` com `tenant_id` falha até a coluna existir.
2. Reimporte o workflow **`workflows/Emissor_NF_V10_RTC_Fiscal.json`** deste repositório **ou** copie manualmente: no nó **Salvar Solicitacao NF** o `INSERT` já inclui **`tenant_id`** com `'{{ $json.tenant_id }}'` (vem do **Resolver Tenant** / **Aplicar Tenant**).

---

## 3. O que você faz no Lovable

1. Criar projeto novo (ou duplicar template) — **nome sugerido:** Portal NF / Gestão Escritório.
2. **Conectar dados:**
   - Se usar **Supabase**: o projeto Supabase precisa apontar para **este mesmo Postgres** (cenários comuns: Supabase self-hosted, ou “bring your own database” em planos enterprise). **Supabase Cloud gratuito** costuma ser um **Postgres separado** — aí não é o mesmo BD do n8n sem migração/replicação.
   - **Recomendado para este repositório:** consumir a **API REST** da seção **4** (não expor `DATABASE_URL` no browser).
3. **GitHub:** ative sync do Lovable → GitHub para versionar.
4. **Primeira tela sugerida:** tabela somente leitura consumindo `portal.vw_notas_fiscais_resumo` **ou** endpoint que retorna JSON (item 4).
5. **Não** exponha string de conexão Postgres no front — use backend/Supabase com RLS ou API.

### 3.1 Telas via API (fluxo recomendado)

**Backend (mesma máquina ou servidor acessível pelo browser)**

1. No `.env` do projeto Node, defina **`CORS_ORIGIN`** se o Lovable abrir noutro domínio (ex.: preview `https://….lovable.app`):
   - **Desenvolvimento amplo:** `CORS_ORIGIN=*` (restrinja em produção).
   - **Mais seguro:** URL exata do preview, ou várias separadas por vírgula: `https://a.app,https://b.app`
2. Reinicie `npm run dev` após alterar `.env`.

**Variável no Lovable (ou equivalente)**

3. Configure a **URL base da API**, ex.: `http://localhost:3333` (dev) ou `https://api.seudominio.com` (deploy). Não commite segredos de BD no front.

**Tela 1 — Entrada (MVP)**

4. Formulário: **e-mail** + **`tenant_id`** (texto, ex.: `1`) — mesmos valores de `portal.app_user` / `portal.membership`.
5. Ao enviar: `POST {API}/v1/portal/auth/token/mock` com `Content-Type: application/json` e corpo `{ "email", "tenant_id" }`.
6. Guarde **`access_token`** em estado (memória, `sessionStorage` ou storage adequado ao risco). Trate **403** (sem membership) e erros de rede.

**Tela 2 — Lista de NFs**

7. `GET {API}/v1/portal/notas-fiscais` com headers:
   - `Authorization: Bearer <access_token>`
   - `x-tenant-id: <o mesmo tenant_id usado no login>` (ou slug exato de `automacao.tenants`)
8. Renderize `data[]` (colunas úteis: status, tomador, valor, datas, número NFSe). Mostre **`count`** ou lista vazia com mensagem explicativa.
9. Trate **401** (token expirado: ~15 min) — voltar à tela 1 ou renovar token.

**Tela 3 — Cobranças (boletos)**

10. Após a migração **`008`** e o `INSERT` em **`portal.billing_tenant_link`** (passo **1.9**), chame `GET {API}/v1/portal/cobrancas?limit=50` com os mesmos headers da tela 2.
11. Se `billing_link_status` for `missing`, mostre a mensagem de configuração ao administrador (não é erro HTTP 4xx).

**Checklist de aceite (v0)**

- [ ] Login mock obtém token com utilizador piloto real.
- [ ] Lista mostra NFs quando existem linhas com `tenant_id` correto no BD.
- [ ] Lista vazia com mensagem amigável quando não houver dados.
- [ ] Nenhuma credencial Postgres no código do front.
- [ ] Lista de cobranças ou estado `missing` coerente com o vínculo **1.9**.

---

## 4. O que o código neste repositório cobre (API portal)

Implementado no `src` (módulo **`portal-read`**), usando o **mesmo** `DATABASE_URL`:

- **`POST /v1/portal/auth/token/mock`** — corpo JSON `{ "email", "tenant_id" }` alinhados a `portal.app_user` / `portal.membership`; responde com JWT (`sub` = id do usuário portal, `tid` = `tenant_id` do membership).
- **`GET /v1/portal/notas-fiscais`** — headers **`Authorization: Bearer …`** e **`x-tenant-id`** (id ou `slug` em `automacao.tenants`); confere JWT + membership e lista linhas de `portal.vw_notas_fiscais_resumo` para aquele tenant.
- **`GET /v1/portal/cobrancas`** — mesmos headers; lista **`charges`** do tenant em **`public.tenants`** quando existir linha em **`portal.billing_tenant_link`** (migração **`008`**). Query opcional **`limit`** (padrão 50, máximo 200). Resposta inclui **`billing_link_status`**: `ok` ou `missing`.
- **`GET /v1/portal/clientes`** — mesmos headers; lista **`portal.cliente`** do escritório (migração **`009`**). Apenas papéis **`admin_escritorio`** ou **`operador`**; **`cliente_cnpj`** recebe **403**.
- **`POST /v1/portal/clientes`** — corpo JSON: **`documento`** (CPF/CNPJ, com ou sem máscara), **`nome`**, opcional **`email`**, opcional **`whatsapp_opt_in`** (boolean). Resposta **201** com **`{ cliente }`** ou **422** / **409** (documento duplicado no escritório).
- **`POST /v1/portal/cobrancas`** — mesmo auth que demais rotas portal; corpo alinhado a **`POST /v1/billing/charges`** ( **`reference`**, **`idempotency_key`**, **`amount`**, **`due_date`**, opcionais **`provider`**, **`provider_charge_id`**, **`metadata`** ) mais opcional **`portal_cliente_id`** (UUID existente em **`portal.cliente`** do escritório). Exige **`portal.billing_tenant_link`** (**409** `billing_link_missing` se ausente). Grava **`metadata.portal_cliente_id`** para rastreio.
- **`GET /v1/portal/clientes/:clienteId/cobrancas`** — lista **`charges`** do tenant público cuja **`metadata.portal_cliente_id`** coincide com o cliente (após validar que o UUID pertence ao escritório).

**Nota:** o catálogo de tenant do portal é **`automacao.tenants`** (não `public.tenants` do billing). O vínculo explícito **`portal.billing_tenant_link`** evita misturar os dois modelos sem decisão de produto. Evoluções: login real (substituir mock), paginação, filtros, papel `cliente_cnpj` — ver **seção 9**.

### 4.1 Inbox — processar webhooks de cobrança (billing)

Após **`db/migrations/010_webhook_inbox_processing.sql`**, a rota **`POST /v1/inbox/webhooks/process-pending?limit=25`** (JWT de **`/v1/auth/token/mock`** + header **`x-tenant-id`** UUID de **`public.tenants`**) consome linhas **`webhook_inbox`** com **`processed_at` IS NULL** e atualiza **`charges.canonical_status`** quando o JSON segue o contrato ( **`canonical_status`** + **`reference`** ou **`provider_charge_id`** ; envelopes **`charge`**, **`data`** ou **`payload`** são aceitos). Transições ilegais (ex.: **`paga` → `emitida`**) marcam a linha como processada com **`last_error`** prefixada **`ILLEGAL_TRANSITION:`** sem alterar a cobrança. Perfis: **`owner`**, **`admin`**, **`finance`**, **`service_account`**. Resposta: **`{ scanned, updated, dead, dead_parse, dead_not_found, dead_illegal_transition }`**.

**Job em lote (cron / n8n):** na raiz do repositório, com **`DATABASE_URL`**, execute **`npm run job:webhook-inbox`** (ver **`EXECUCAO.md`** — variáveis `WEBHOOK_PROCESS_TENANT_IDS` e `WEBHOOK_PROCESS_LIMIT`).

**Cadastro de clientes:** CPF/CNPJ exigem **dígitos verificadores válidos** (além do tamanho 11/14).

---

## 5. Papéis (negócio / UX)

| Papel | Escopo |
|--------|--------|
| `admin_escritorio` | Todas as NFs cujo `tenant_id` está no membership |
| `operador` | Idem (ajuste fino por carteira pode ser v2) |
| `cliente_cnpj` | Somente linhas com `cpf_cnpj_tomador` = CNPJ/CPF cadastrado no membership |

---

## 6. Checklist rápido

- [ ] Backup do BD  
- [ ] Rodar `004_portal_web_multiescritorio.sql`  
- [ ] (Boletos no portal) Rodar `008_portal_billing_tenant_link.sql` e configurar **1.9**  
- [ ] (Clientes no portal) Rodar `009_portal_cliente.sql` (**1.10**)  
- [ ] (Fila webhook) Rodar `010_webhook_inbox_processing.sql` se for usar **`/v1/inbox/webhooks/process-pending`** (seção **4.1**)  
- [ ] Conferir schema/view (passo **1.2**)  
- [ ] Inserir `app_user` (passo **1.3**)  
- [ ] Rodar diagnóstico **1.4** (A/B/C) e só então `INSERT` em `membership` (**1.5**) — se **C** retornar 0 linhas, não insira até corrigir `slug` / e-mail / `ativo`  
- [ ] Conferir `portal.membership` (passo **1.6**)  
- [ ] Ajustar n8n para gravar `tenant_id` (seção **2**) e acompanhar contagem **1.7**  
- [ ] Decidir: Lovable + mesmo Postgres (viável?) **ou** Lovable + API neste repo (seção **4**)  
- [ ] Primeira tela: lista de NFs + filtro por status  

---

## 7. Erro no n8n: `column t.fiscal_engine_enabled does not exist`

O workflow **V10** lê colunas fiscais em `automacao.tenants`. Elas são criadas pela migração **`db/migrations/002_automacao_tenant_fiscal.sql`**.

1. No **mesmo banco** configurado na credencial Postgres do n8n (**Postgres account 2**), execute o arquivo **`002_automacao_tenant_fiscal.sql`** inteiro (Query Tool → F5).  
2. Confirme (deve listar 5 colunas):  
   `SELECT column_name FROM information_schema.columns WHERE table_schema = 'automacao' AND table_name = 'tenants' AND (column_name LIKE 'fiscal%' OR column_name LIKE 'rtc%');`  
3. Se o n8n apontar para **outro** host/database que o pgAdmin onde você rodou o `004`, rode o **`002`** nesse outro servidor.

Sem essas colunas, o nó **Resolver Tenant SaaS** sempre falha na query atual.

---

## 8. Relatório de status (GP) — o que falta por camada

Visão de **gestão / sequência de desenvolvimento**: o repositório e esta documentação descrevem um caminho em camadas **BD → n8n → Lovable → API no repositório**. A tabela abaixo **retoma esse relatório** após as validações SQL feitas no ambiente (queries de schema, `tenant_id`, `membership`, fiscal, contagens view/tabela). Use-a para não perder a ordem do que ainda falta para o **MVP do portal**.

### 8.1 Estado já validado (referência)

| Tema | Resultado observado |
|------|---------------------|
| Schema **`portal`** e objetos | Presentes (`app_user`, `membership`, view `vw_notas_fiscais_resumo`). |
| Contagens | `automacao.notas_fiscais` e `portal.vw_notas_fiscais_resumo` **alinhadas** (ex.: 58 = 58). |
| Coluna **`tenant_id`** em NFs | Existe (`text`); **preenchimento** ainda majoritariamente vazio nas linhas históricas (ex.: 1 com `tenant_id`, 57 sem) — depende do n8n + opcional backfill. |
| **`portal.app_user`** | Usuário piloto cadastrado. |
| **`portal.membership`** | Esteve **vazio** até a análise do `slug`; diagnóstico **1.4** mostrou tenant com `slug` contendo **espaços** (ex.: `SUA OPERAÇÃO NO AUTOMÁTICO`), `id = 1`, `ativo = true`, e o teste **C** do JOIN **retornou linha** — ou seja, o `INSERT` da seção **1.5** é aplicável; **conferir 1.6** após executar. |
| Colunas fiscais em **`automacao.tenants`** | Cinco colunas (`fiscal_*`, `rtc_*`) — requisito do fluxo V10 / seção **7**. |

### 8.2 O que falta — por parte (ordem sugerida)

| Parte | Escopo | Situação atual | Próximo passo |
|-------|--------|----------------|---------------|
| **1 — Dados mínimos no BD** | `membership` populado; estratégia para `tenant_id` nas NFs | Membership: **executar** **1.5** e validar **1.6** se ainda não gravado. `tenant_id` em massa: **gap** até n8n + política de backfill. | Fechar membership; acompanhar **1.7** após emissões novas pelo n8n. |
| **2 — n8n** | Workflow V10 gravando `tenant_id` no **mesmo** BD | Fluxo deve persistir `tenant_id` em **Salvar Solicitação NF** (seção **2**). | Teste ponta a ponta e monitorar contagem **1.7**. |
| **3 — API no repositório** | Rotas autenticadas, leitura da view com filtro por `membership` | **MVP leitura** em `portal-read` (token mock + lista NFs) — ver seção **4** e **9**. | Paginação, filtros, login definitivo, testes de integração, papel `cliente_cnpj`. |
| **4 — Lovable (ou outro front)** | Primeira tela + fonte de dados | API **`/v1/portal/*`** disponível (seção **4**); ainda falta UI e decisão de deploy. | Ver seções **3** e **9** (Fase D): consumir API com token mock até login definitivo. |
| **5 — Segurança / operação** | Mesmo host/database em pgAdmin, n8n e app; sem connection string no browser | Risco se ambientes divergirem (já citado na seção **7**). | Checklist de credenciais por ambiente. |

### 8.3 Sequência recomendada (não perder o fio)

1. **BD:** concluir **1.5**–**1.6** (membership) e registrar evidência (query da **1.6**).  
2. **n8n:** garantir seção **2** + subir contagem **com_tenant_id** em **1.7** nas novas NFs.  
3. **Backend:** evoluir API conforme seção **9** (MVP já descrito na seção **4**).  
4. **Lovable:** primeira tela conforme seção **3** (recomendado: consumir **`GET /v1/portal/notas-fiscais`**).  

Este item **8** complementa as seções **1**–**7** e deve ser atualizado quando mudar o ambiente (novo tenant, novo usuário, ou conclusão da API).

---

## 9. Desenvolvimento técnico a partir do item 8 (sequência e arquitetura)

Objetivo: manter o mesmo padrão do repositório (**Express**, **`asyncHandler`**, **`getPool`**, módulos por domínio, JWT existente). O portal usa **`automacao.tenants`** e **`portal.membership`**; as rotas **`/v1/portal/*`** são registradas **antes** do middleware que resolve tenant em **`public.tenants`**, para não misturar os dois catálogos.

### Fase A — Dados (pré-requisito)

1. Executar **1.5**–**1.6** (membership) e validar com a query da **1.6**.  
2. Opcional: acompanhar **1.7** após novas emissões n8n; planejar **backfill** de `tenant_id` se o negócio exigir histórico no painel.

### Fase B — Automação

3. Garantir seção **2** (workflow gravando `tenant_id`).  
4. Teste ponta a ponta (mensagem → NF) e nova conferência **1.7**.

### Fase C — Backend (iterativo)

| Passo | O que fazer | Detalhe |
|-------|----------------|---------|
| C.1 | **Smoke test da API** | `POST /v1/portal/auth/token/mock` com `email` + `tenant_id` iguais ao BD; depois `GET /v1/portal/notas-fiscais` com `Authorization` + `x-tenant-id` (`1` ou slug exato). |
| C.2 | **Evoluir leitura** | Paginação (`limit`/`offset` ou cursor), query params de filtro (`status_emissao`, datas), ordenação estável. |
| C.3 | **Autenticação** | Substituir mock por fluxo real (senha/OAuth/magic link) mantendo o mesmo contrato de claims ou tabela de sessões — sem expor `DATABASE_URL` no browser. |
| C.4 | **Papel `cliente_cnpj`** | Filtrar linhas onde `cpf_cnpj_tomador` bate com `membership.cpf_cnpj_cliente` quando `role = 'cliente_cnpj'`. |
| C.5 | **Testes** | Testes de integração com Postgres de teste ou containers; cobrir 403 sem membership e 200 com membership. |
| C.6 | **Observabilidade** | Reutilizar `correlation_id` já presente nas requisições; logs estruturados em falhas de query. |

### 9.1 Smoke test — passo a passo (API portal)

**Pré-requisitos**

1. Arquivo `.env` na raiz do projeto com `DATABASE_URL` apontando para o Postgres onde existem `portal.*` e `automacao.*`, e `JWT_SECRET` definido (veja `.env.example`).
2. Linha em `portal.membership` para o par **e-mail** + **`tenant_id`** que você vai usar (seção **1.5**–**1.6**). Sem isso, o passo 4 retorna **403**.
3. Porta padrão do servidor: **`3333`** (`PORT` no `.env` se quiser outra).

**Passo 1 — Subir a API**

Na raiz do repositório:

```bash
npm install
npm run dev
```

Confirme no terminal algo como `[saas-core] running on port 3333`.

**Passo 2 — Health check (opcional)**

```bash
curl -s http://localhost:3333/health
```

Deve responder JSON com `"status":"ok"`.

**Passo 3 — Obter token (mock portal)**

Substitua `seu@email.com` e `1` pelos valores reais de `portal.app_user.email` e `portal.membership.tenant_id` (o `tenant_id` no membership é texto, ex.: `"1"`).

**curl (Git Bash / WSL / macOS / Linux):** uma linha; ajuste e-mail e `tenant_id`.

```bash
curl -s -X POST http://localhost:3333/v1/portal/auth/token/mock -H "Content-Type: application/json" -d '{"email":"seu@email.com","tenant_id":"1"}'
```

No **Prompt de Comando** do Windows (`cmd.exe`), use aspas duplas escapadas:

```bat
curl -s -X POST http://localhost:3333/v1/portal/auth/token/mock -H "Content-Type: application/json" -d "{\"email\":\"seu@email.com\",\"tenant_id\":\"1\"}"
```

**PowerShell:**

```powershell
$body = @{ email = "seu@email.com"; tenant_id = "1" } | ConvertTo-Json
Invoke-RestMethod -Method Post -Uri "http://localhost:3333/v1/portal/auth/token/mock" `
  -ContentType "application/json" -Body $body
```

Resposta esperada: JSON com `access_token`, `token_type`, `expires_in`. Copie o valor de `access_token`.

**Passo 4 — Listar notas fiscais**

O header **`x-tenant-id`** deve resolver para o **mesmo** tenant do token: pode ser o **id** em texto (`1`) ou o **slug** exato de `automacao.tenants` (incluindo espaços/acentos, se for o caso).

**curl** (troque `SEU_TOKEN`):

```bash
curl -s "http://localhost:3333/v1/portal/notas-fiscais" -H "Authorization: Bearer SEU_TOKEN" -H "x-tenant-id: 1"
```

**PowerShell:**

```powershell
$token = "SEU_TOKEN"
Invoke-RestMethod -Method Get -Uri "http://localhost:3333/v1/portal/notas-fiscais" `
  -Headers @{ Authorization = "Bearer $token"; "x-tenant-id" = "1" }
```

Resposta esperada: `{ "data": [ ... ], "count": N }`. Se **`count` for 0** mas o banco tem NFs, confira se essas linhas têm **`tenant_id`** preenchido na tabela `automacao.notas_fiscais` (seção **1.7**).

**Erros comuns**

| HTTP | Significado |
|------|-------------|
| **403** no `POST .../token/mock` | E-mail ou `tenant_id` não batem com nenhuma linha de `portal.membership`. |
| **401** no `GET` | Token ausente, inválido ou expirado (mock expira em ~15 min). |
| **403** no `GET` | JWT válido mas `tid` do token diferente do tenant resolvido por `x-tenant-id`, ou sem membership para esse par usuário/tenant. |
| **404** no `GET` | `x-tenant-id` não corresponde a nenhum registro em `automacao.tenants`. |

**Arquivos principais (referência):** `src/modules/portal-read/`, `src/platform/tenancy/resolve-automacao-tenant-id.ts`, middlewares `portal-automacao-tenant-middleware` e `portal-membership-middleware`, `src/app.ts` (montagem de `/v1/portal`).

### Fase D — Lovable (ou outro front)

5. Configurar URL base da API (env no front).  
6. Tela de “login” que chama **`POST /v1/portal/auth/token/mock`** (até existir login real), armazena token em memória ou storage seguro.  
7. Listagem consumindo **`GET /v1/portal/notas-fiscais`** com `x-tenant-id` fixo por escritório ou seletor se o usuário tiver vários memberships (v2).  
8. Tratar lista vazia quando as NFs ainda não têm `tenant_id` preenchido (dados, não bug de API).

### Fase E — Operação

9. Mesmo `DATABASE_URL` / host entre app, n8n e migrações; variáveis `JWT_SECRET` e `DATABASE_URL` no deploy do Node.  
10. Revisão de CORS e HTTPS antes de expor a API à internet.
