# Segurança da informação e LGPD (quadro de controles)

## 1. Controles mapeados (alvo V2)

| Controle | Implementação alvo | Dono sugerido |
|----------|-------------------|---------------|
| Autenticação usuário | Supabase Auth + sessão segura | Engenharia |
| Autorização | RLS + roles em `tenant_memberships` | Eng + DBA |
| Segregação tenant | `tenant_id` obrigatório + testes QA | QA + Eng |
| Criptografia em trânsito | TLS em todas as superfícies | DevOps |
| Criptografia em repouso | Supabase / provedor cloud | DevOps |
| Gestão de secrets | Vault ou secrets manager; **nunca** commit | DevOps |
| Logs | Sem PII bruta; mascaramento telefone/e-mail | Eng |
| Retenção / exclusão | Política por tenant + job automatizado | DPO + Eng |
| Subprocessadores | OpenAI, Meta, hospedagem — DPA e registro | Jurídico |

## 2. Sigilo profissional (advocacia)

- **Minimização:** coletar só o necessário para **agendar** ou **classificar** demanda.  
- **Acesso:** apenas usuários com membership no **mesmo** tenant.  
- **IA:** instruções explícitas para não reproduzir conteúdo de um caso em outro contexto (reduz risco; não elimina — por isso logs e revisão).

## 3. Lacuna corrigida em relação ao V1

O front **sem login** com chave anon é **inaceitável** para SaaS multi-tenant com dados sensíveis. A V2 assume **login** e políticas coerentes.

## 4. Itens para assessoria externa

- Texto de **Política de Privacidade** e **Termos** por modalidade SaaS.  
- **RIPD** / avaliação de impacto quando vertical saúde ou tratamento sensível.  
- Contratos B2B (MSA + DPA).

---

**Relacionado:** migrações `003_membership_and_rls.sql`
