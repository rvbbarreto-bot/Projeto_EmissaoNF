# Sistema de emissão de NFS-e — parecer resumido e anexo (comitê)

**Referência técnica:** fluxo `Emissor_NF_V12_Descricao_Competencia.json`, API Focus NFe, motor `fiscal-engine` (TypeScript), parametrização `automacao.tenants` (PostgreSQL).  
**Data do documento:** 23/04/2026.

---

## PARTE A — Resumo de uma página (exportar para PDF / comitê)

**Objetivo:** subsidiar decisão de andamento (aprovação, condicionada ou bloqueio) do sistema de emissão de notas fiscais integrado ao canal digital.

**O que o sistema faz:** orquestra coleta de dados, aplica políticas por cliente (tenant), monta payload e aciona provedor (**Focus**) para autorização da NFS-e (modelo nacional/municipal conforme configuração). Há trilha de auditoria interna e validações de qualidade (ex.: V12 opcional descrição × competência).

**O que o sistema não substitui:** legislação municipal completa, interpretação contábil definitiva nem certificação de que toda combinação regime × serviço × município está correta sem validação humana e sem o retorno oficial do fisco/provedor.

**Parecer:** **aprovação condicionada (⚠️)** — recomenda-se **seguir** com **piloto/produção** apenas com: (1) parametrização **assinada** pelo contador por tenant; (2) **homologação** documentada (casos de teste + rejeições tratadas); (3) **governança de mudanças** (migrações, import de workflow, políticas fiscais); (4) **roadmap** para lacunas de **alíquotas municipais** e **reforma/RTC**, com critério de conclusão fiscal.

**Não recomendado:** declarar o produto “**apto sem ressalvas**” como substituto completo de validação contábil ou motor fiscal certificado independente do provedor.

**Decisão sugerida ao comitê:** **aprovar com condicionantes** e prazo de revisão; **bloquear** apenas se for exigido **agora** motor fiscal autônomo equivalente a solução contábil especializada sem dependência de Focus/contador.

---

## PARTE B — Anexo: matriz Risco × Probabilidade × Mitigação (numerada)

**Legenda de probabilidade:** B = baixa | M = média | A = alta  
**Legenda de impacto (implícito na coluna Risco):** conforme descrição do risco.

| ID | Risco | Prob. | Mitigação (ação recomendada) |
|----|--------|-------|------------------------------|
| R1 | **Payload fiscal diverge da legislação** ou do entendimento do fisco para um caso específico (regime, serviço, município). | M | Checklist contábil por tenant; homologação com notas reais/homologação Focus; registro de parâmetros aprovados. |
| R2 | **Dependência do provedor (Focus)** — mudança de API, NT ou indisponibilidade afeta emissão. | M | Monitoramento de status; versionamento de workflow (`workflow_revision`); plano de rollback; comunicação com suporte Focus. |
| R3 | **Alíquotas / regras municipais de ISS** não cobertas por lógica própria — cálculo final depende de parâmetros + API. | M | Mapear municípios críticos; validar `valor_iss` / tributação com contador; testes por código de serviço e município. |
| R4 | **Dados de entrada incorretos** (WhatsApp/IA/usuário) geram NF “autorizada” mas fiscalmente inadequada. | A | Confirmação de dados; V12 opcional (`warn`/`block`) para texto × competência; revisão de prompts e templates. |
| R5 | **Reforma tributária / IBS-CBS** — expectativa de mercado acima do que o modo legado/RTC declarativo cobre hoje. | M | Roadmap com data de corte; `fiscal_force_legacy_only` e `rtc_*` sob controle; parecer jurídico/contábil antes de RTC em produção. |
| R6 | **Multi-tenant / RLS** — vazamento de dados entre clientes se migração ou JWT falhar. | B | Teste de integração com `DATABASE_URL`; auditoria de credenciais n8n; princípio do menor privilégio. |
| R7 | **Retenção de ISS / substituição tributária** — erro de configuração ou interpretação. | M | Matriz de casos contador × payload; validar campo a campo na DPS de homologação. |
| R8 | **Município tomador vs. prestação vs. incidência** — cenário complexo (ex.: serviço em outro município). | M | Documentar regra adotada no fluxo; validação explícita com contador por segmento (ex.: corretora). |
| R9 | **Regressão em deploy** (workflow JSON, migração SQL, sync TS↔n8n). | M | `npm run check` + `npm test` no CI; script `patch-v12-descricao-competencia-workflow.mjs`; import controlado no n8n. |
| R10 | **Ausência de continuidade operacional** (pessoa-chave, falta de runbook). | M | `EXECUCAO.md` + ownership; treinamento de suporte; backup de credenciais e ambientes. |

---

*Fim do documento. Para PDF: abra no VS Code / navegador com extensão Markdown-to-PDF ou imprima “PARTE A” isoladamente para uma página.*
