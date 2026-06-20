# RACI — Foundation com 2 desenvolvedores (sem DBA dedicado)

**Versão:** 1.0  
**Escopo:** Staging + migrações V2 + auth no app + testes de isolamento RLS  
**Público:** Comitê, Tech lead, dupla de engenharia

---

## Legenda

| Sigla | Significado |
|-------|-------------|
| **R** | Responsible — executa |
| **A** | Accountable — uma pessoa; desbloqueia e assume o resultado |
| **C** | Consulted — opina antes de decidir |
| **I** | Informed — recebe atualização |

**Regra do time de 2:** alternar **A** por frente (ex.: sprint A = Dev1 accountable; sprint B = Dev2 accountable) para evitar gargalo silencioso.

---

## Matriz RACI

| Entrega | Dev 1 | Dev 2 | Jurídico / DPO | Sponsor / Produto |
|---------|:-----:|:-----:|:--------------:|:-----------------:|
| Projeto Supabase **staging** + variáveis de ambiente | R | C | I | I |
| Aplicar migrações **001–004** + validar erros | R | R | I | I |
| **Seed** tenant piloto + dados mínimos (`db/seed/`) | R | R | I | C |
| Vincular **tenant_memberships** ao `auth.users` (SQL único / console) | R | R | I | I |
| App **web-foundation**: login Supabase Auth | R | R | I | I |
| App: listagem **contacts** só com JWT do usuário | R | R | I | I |
| **Testes / script** de isolamento RLS (documentado + repetível) | R | R | I | I |
| **Checkpoint Foundation** (critério de pronto no README do app) | C | **A** *ou fixar nome* | I | I |
| **ETL V1→V2** (pós-Foundation) | R | R | C | **A** |
| **Rubrica prompts IA v1** | R *(integração n8n)* | C | **A** *(conteúdo)* | C |

*Ajuste “Dev 1 / Dev 2” para nomes reais na ata.*

---

## Papel “DBA” em time sem DBA

| Atividade | Quem |
|-----------|------|
| Revisar migrações e RLS | Dupla (pair) ou rotação |
| `EXPLAIN` em queries críticas | Quem implementar a feature |
| Backup antes de ETL | Accountable do ETL + quem executa o job |
| Dúvida pesada de Postgres | Consultoria pontual **C** (externo) ou suporte Supabase |

---

## Checklist — iniciar desenvolvimento (copiar para sprint)

- [ ] Staging Supabase criado; chaves **anon** (front) e **service_role** só servidor.
- [ ] Repositório com branch acordada; `.env` local **não** commitado.
- [ ] Migrações aplicadas em ordem (`../db/README.md`).
- [ ] Seed piloto + membership do usuário de teste.
- [ ] App `apps/web-foundation` sobe com `npm run dev` e login funciona.
- [ ] Lista de contacts retorna apenas do tenant do usuário.
- [ ] Script/teste de “vazamento” entre tenants executado e **falhou** como esperado.

---

## Critérios de aceite Foundation (go/no-go)

1. Nenhum acesso a dados CRM **sem** sessão autenticada.  
2. Usuário do tenant A **não** lê `contacts` do tenant B (prova documentada).  
3. Staging não usa credenciais de produção.

---

*Documento vivo — atualizar após cada marco do comitê.*
