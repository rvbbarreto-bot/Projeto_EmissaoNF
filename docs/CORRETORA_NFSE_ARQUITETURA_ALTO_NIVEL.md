# Arquitetura (alto nível) — NFS-e multi-corretora (V11)

## Objetivo

Evoluir o emissor WhatsApp + n8n para **várias corretoras de seguros** (multi-tenant) sem quebrar o fluxo **já homologado** para tenants genéricos: quando `tenant_segment = generico`, o comportamento permanece alinhado ao V10 (gate fiscal neutro, fallback de município conforme tenant).

## Componentes

| Camada | Função |
|--------|--------|
| **Canal (WhatsApp / Evolution)** | Coleta texto; não é fonte da verdade para regras fiscais críticas. |
| **Orquestração (n8n)** | Debounce, IA, merge de dados, gate, pré-validação Focus, emissão, polling. |
| **Cadastro multi-tenant (`automacao.tenants`)** | Política por escritório: segmento, modo estrito corretora, NBS padrão, perfil tomador, fallback de município. |
| **Persistência (`automacao.notas_fiscais`)** | Solicitação + retorno; **pacote de auditoria fiscal** (`fiscal_audit_package`) após pré-validação. |
| **Provedor (Focus NFe)** | Emissão NFS-e municipal ou nacional — inalterado na integração HTTP. |

## Fluxo resumido (V11)

1. Resolver tenant → carrega colunas de segmento e política corretora.
2. Coleta e confirmação (igual V10).
3. **Novo:** `Corretora | Gate fiscal` — se segmento corretora + estrito: valida município do tomador com endereço e coerência CPF/CNPJ conforme perfil; injeta `codigo_nbs` padrão do tenant se vazio.
4. Se gate falhar → mensagem ao usuário (sem chamar Focus).
5. `Preparar Ref NF` → `Salvar Solicitacao NF` → motor RTC → pré-validador (com **fallback de município respeitando** `fiscal_allow_municipio_tomador_fallback`).
6. **Novo:** `Corretora | Persistir trilha fiscal` — `UPDATE` com JSON de auditoria; **novo:** `Corretora | Reidratar pós-audit` — devolve o item completo para o HTTP de emissão (evita perda de `payload_focus` após o Postgres).
7. Emitir / polling / retorno (inalterados em essência).

## Princípio de compatibilidade

- **Homologação existente:** tenants com `tenant_segment` ausente ou `generico` e `fiscal_corretora_strict = false` não passam por bloqueios adicionais do gate.
- **Corretora:** ativar explicitamente no banco (`005_corretora_seguros_fiscal.sql`).

## Artefatos

- Workflow: [`workflows/Emissor_NF_V11_Corretora_Seguros.json`](../workflows/Emissor_NF_V11_Corretora_Seguros.json) (gerado a partir da cópia V10 via `scripts/build-v11-corretora-workflow.mjs`).
- Migração: [`db/migrations/005_corretora_seguros_fiscal.sql`](../db/migrations/005_corretora_seguros_fiscal.sql).

## Limitações declaradas (próximas ondas)

- Integração **IBS/CBS no XML oficial** da DPS (além do motor paralelo) não está nesta entrega.
- Matriz completa de **retenções federais** e **ISS retido** por UF/município: preparar em camadas futuras com contador.
- Validação **XSD** local: recomendada em pipeline separado (CI ou serviço).

## Responsabilidades

- **Contador/CRC:** valores de NBS, perfil tomador, alíquotas, códigos de serviço.
- **Engenharia:** versionar workflow, aplicar migração, monitorar erros de gate e de Focus.
- **PO:** critérios de aceite por tenant ao ativar corretora.
