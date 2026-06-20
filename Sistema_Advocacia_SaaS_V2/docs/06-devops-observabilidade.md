# DevOps e observabilidade

## 1. Ambientes

| Ambiente | Supabase | n8n | Chatwoot |
|----------|----------|-----|----------|
| `dev` | projeto dev | single instance | opcional mock |
| `staging` | projeto staging | igual prod reduzido | inbox teste |
| `prod` | projeto prod | HA / filas | produção |

## 2. CI/CD (recomendado)

- **PR:** lint SQL (opcional), teste de políticas RLS (script), validação YAML de verticais.  
- **Deploy app:** Vercel / Cloudflare Pages / S3+CloudFront — conforme decisão do cliente.  
- **Migrações:** `supabase db push` ou pipeline controlado com revisão DBA.

## 3. Observabilidade

| Sinal | Ferramenta exemplo | Alerta |
|-------|---------------------|--------|
| Erro n8n execution | n8n + export logs | taxa erro > 2% 15m |
| Latência OpenAI | APM / n8n metrics | p95 > SLO |
| CPU Postgres | Supabase metrics | sustained high |
| Webhook failures | log stackdriver | spike |

## 4. DR / backup

- Supabase: backups automáticos conforme plano.  
- n8n: export versionado de workflows **sanitizados**.  
- Runbook: restauração tenant (procedimento escrito, testado trimestralmente).

---

**Responsável sugerido:** Chapter DevOps + SRE part-time até volume de incidentes justificar FTE.
