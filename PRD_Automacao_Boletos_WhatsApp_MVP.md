# PRD - Automacao de Cobranca por Boleto via WhatsApp (MVP)

## 1) Resumo Executivo
Este documento transforma a analise tecnica inicial em um plano de produto executavel para iniciar desenvolvimento de uma plataforma de cobranca automatizada via WhatsApp, com emissao e acompanhamento de boletos, conciliacao, regua de inadimplencia e visao operacional.

O objetivo central e sair de um fluxo operacional automatizado para um produto com previsibilidade de receita, rastreabilidade ponta a ponta e capacidade de escalar para multiplos clientes/tenants.

## 2) Diagnostico Critico do Documento Atual
Base avaliada: `analise_tecnica_automacao_boletos_whatsapp_c6_n8n.pdf`.

### 2.1 Pontos fortes
- Boa visao de arquitetura macro e ciclo operacional completo (emitir -> enviar -> acompanhar -> cobrar -> consolidar).
- Boa intuicao de produto ao incluir dashboard e regua.
- Boa preocupacao com rastreabilidade e logs.

### 2.2 Lacunas para iniciar build com seguranca
- Escopo de MVP sem fronteira objetiva (o que entra no Go-Live e o que fica fora).
- Requisitos funcionais sem detalhamento por caso de uso com criterio de aceite testavel.
- Ausencia de requisitos nao funcionais (SLO, disponibilidade, throughput, latencia, RTO/RPO).
- Falta de desenho de seguranca operacional (segredos, autenticacao webhook, trilha de auditoria, segregacao ambiente).
- Falta de runbooks para falhas esperadas (queda banco/API bancaria/WhatsApp/webhook perdido).
- Falta de governanca de mensagens WhatsApp (janela de 24h, templates, opt-in e fallback).
- Falta de estrategia de idempotencia e deduplicacao formal (emissao duplicada e duplicidade de eventos).
- Falta de matriz de risco com impacto em negocio e plano de mitigacao.

## 3) Problema de Negocio e Oportunidade
### 3.1 Problema
Operacoes de cobranca com alto uso manual sofrem com:
- atraso de emissao e envio;
- baixa cadencia de follow-up;
- pouca visibilidade de inadimplencia;
- dificuldade de auditoria;
- dependencia de pessoas-chave.

### 3.2 Oportunidade
Produto SaaS de cobranca assistida por automacao:
- reduz custo operacional por titulo;
- aumenta taxa de recuperacao de vencidos;
- reduz tempo medio ate pagamento;
- cria ativos de dados para decisao de credito/comercial.

## 4) Benchmark de Mercado (Brasil: Boleto + WhatsApp)
Este benchmark foi consolidado com foco em capacidades praticas para o MVP, nao em comparativo comercial exaustivo.

### 4.1 Capabilidades observadas no mercado
- Emissao e ciclo de vida de cobranca por API com artefatos de boleto (URL/PDF/linha digitavel).
- Webhooks de mudanca de status com eventos granulares (criado, pago, vencido, cancelado, estornado).
- Necessidade de reconciliacao ativa mesmo com webhook (padrao de mercado para robustez operacional).
- Diferencas de comportamento por provedor e por meio de pagamento.
- Canal WhatsApp com regras de janela de 24h e uso de template fora da janela.

### 4.2 Referencias usadas
- Asaas: cobrancas por boleto, webhooks de cobranca e eventos de ciclo de vida.
  - <https://docs.asaas.com/docs/cobrancas-via-boleto>
  - <https://docs.asaas.com/docs/webhook-para-cobrancas>
- Efipay (Efí Bank): webhook e callbacks com requisitos de seguranca em APIs especificas.
  - <https://dev.efipay.com.br/docs/api-pix/webhooks/>
- Pagar.me: eventos de webhook e lifecycle de cobrancas.
  - <https://docs.pagar.me/docs/webhooks>
  - <https://docs.pagar.me/reference/cobrancas-1>
- WhatsApp/Meta (politicas de template e categorizacao):
  - <https://developers.facebook.com/docs/whatsapp/updates-to-pricing/new-template-guidelines/>

### 4.3 Decisoes de produto derivadas do benchmark
- O produto deve ser provider-agnostic na camada de dominio (nao acoplar regra de negocio ao banco/provedor).
- Webhook nunca sera unica fonte de verdade: reconciliacao obrigatoria por agendamento.
- Status internos devem ser normalizados (ex.: `emitida`, `paga`, `vencida`, `cancelada`, `erro`) independente do provedor.
- Fluxo WhatsApp deve ser stateful e compliance-first (janela, template, opt-in e limite de tentativas).
- Toda operacao critica precisa de idempotencia nativa.

## 5) Visao de Produto
### 5.1 Proposta de valor
"Plataforma de cobranca automatizada por WhatsApp que emite, acompanha, reengaja e reconcilia titulos com rastreabilidade operacional."

### 5.2 ICP inicial (MVP)
- Pequenas e medias operacoes B2B com volume recorrente de cobrancas.
- Times financeiros com baixa maturidade de automacao.
- Operacoes com dependencia de WhatsApp como canal primario de relacionamento.

### 5.3 Objetivos de negocio (90 dias apos Go-Live)
- Reduzir tempo medio emissao->envio em >= 60%.
- Reduzir operacao manual por cobranca em >= 50%.
- Aumentar recuperacao D+7 em >= 15% sobre baseline.
- Alcançar rastreabilidade de 100% dos eventos de cobranca.

## 6) Escopo do MVP e Fora de Escopo
### 6.1 Escopo MVP (obrigatorio)
- Cadastro de clientes e contatos com consentimento de canal.
- Emissao de boleto por API com persistencia de identificadores externos.
- Envio por WhatsApp com linha digitavel + link/PDF quando disponivel.
- Consulta de status sob demanda.
- Recepcao de webhook e reconciliacao agendada.
- Regua de inadimplencia D+1 / D+3 / D+7.
- Dashboard operacional minimo.
- Trilhas de auditoria de todas as acoes criticas.

### 6.2 Fora de escopo (fase posterior)
- Motor de cobranca multicanal completo (email/SMS/voz) como primario.
- Modelos preditivos de risco/propensao.
- Gestao completa de renegociacao com assinatura digital.
- Marketplace de provedores com roteamento automatico por custo.

## 7) Arquitetura Alvo (MVP)
```mermaid
flowchart LR
  userClient[ClienteWhatsApp] --> waInbound[WebhookWhatsAppInbound]
  waInbound --> orchestrator[n8nOrquestrador]
  operator[OperadorInterno] --> orchestrator
  orchestrator --> chargeProvider[ProviderCobrancaAPI]
  orchestrator --> eventStore[PostgresOperacional]
  orchestrator --> waOutbound[WhatsAppBusinessAPI]
  orchestrator --> scheduler[ReconciliacaoScheduler]
  scheduler --> chargeProvider
  eventStore --> dashboard[DashboardBI]
  orchestrator --> observability[LogsMetricasAlertas]
```

### 7.1 Principios arquiteturais
- Idempotencia por chave de negocio (`tenant_id + referencia_cobranca`).
- Separacao de estado de dominio vs estado de integracao.
- Resiliencia por retries com backoff + dead-letter logico.
- Reconciliacao para compensar perda de webhook.
- Observabilidade orientada a evento.

## 8) Modelo de Dominio e Estados
### 8.1 Entidades principais
- Cliente
- Cobranca
- Mensagem
- EventoIntegracao
- ReguaExecucao
- Tenant

### 8.2 Status internos de cobranca (canonicos)
- `rascunho`
- `emitida`
- `enviada`
- `pendente_pagamento`
- `paga`
- `vencida`
- `cancelada`
- `erro_emissao`
- `erro_conciliacao`

### 8.3 Regra de normalizacao
Cada provedor possui status proprio; o sistema deve mapear para status canonicos internos por tabela de transcodificacao versionada.

## 9) Requisitos Funcionais (RF)
### RF-01 Emitir cobranca
Sistema deve emitir boleto via API do provedor com validacoes de entrada e gravar `provider_charge_id`, `linha_digitavel`, `url_boleto`, `due_date`, `valor`.

Criterios de aceite:
- Dado payload valido, quando emissao ocorrer, entao salvar cobranca com status `emitida`.
- Dado timeout de provedor, quando retry esgotar, entao status `erro_emissao` e log tecnico.

### RF-02 Impedir duplicidade
Sistema deve bloquear nova emissao quando existir cobranca ativa para mesma referencia de negocio.

Criterios de aceite:
- Dado `referencia_cobranca` ja existente ativa, nova requisicao retorna reaproveitamento ou erro de duplicidade controlada.

### RF-03 Enviar boleto por WhatsApp
Sistema deve enviar mensagem com conteudo adequado ao contexto (janela aberta vs template) e registrar entrega.

Criterios de aceite:
- Fora da janela de 24h, sistema usa template aprovado.
- Cada envio gera registro em `mensagens_whatsapp`.

### RF-04 Consultar status
Sistema deve retornar status atual da cobranca consultando base interna e provedor quando necessario.

### RF-05 Receber webhook
Sistema deve receber, validar autenticidade, processar idempotentemente e atualizar cobranca.

### RF-06 Reconciliar
Sistema deve executar reconciliacao agendada para cobrancas nao finalizadas.

### RF-07 Regua de inadimplencia
Sistema deve disparar lembretes em D+1, D+3 e D+7 respeitando limite de contato por cliente.

### RF-08 Pausar regua por contestacao
Ao receber mensagem "ja paguei" (ou equivalente), sistema deve pausar regua ate validacao de status.

### RF-09 Dashboard operacional
Sistema deve expor metricas de emissao, pagamento, atraso e recuperacao por periodo e carteira.

### RF-10 Auditoria
Toda acao critica deve possuir rastro de quem/quando/o que/resultado.

## 10) Requisitos Nao Funcionais (RNF)
- RNF-01 Disponibilidade alvo: 99.5% mensal para fluxos criticos de emissao e atualizacao.
- RNF-02 SLO de processamento webhook: p95 <= 5s (sem dependencia externa bloqueante).
- RNF-03 SLO emissao->envio: p95 <= 2 min em horario comercial.
- RNF-04 RTO <= 4h e RPO <= 15 min para dados operacionais.
- RNF-05 Segregacao total entre homologacao e producao (credenciais, webhook URLs e bases).
- RNF-06 Segredos em cofre/variaveis seguras; proibido token hardcoded em workflow.
- RNF-07 Logs estruturados com `correlation_id`, `tenant_id`, `charge_ref`.
- RNF-08 Retencao de logs e eventos conforme politica LGPD e fiscal.

## 11) Regras de Negocio Formalizadas
- RN-01 Nao emitir cobranca com vencimento retroativo.
- RN-02 Segunda via reutiliza cobranca existente por padrao; nova emissao exige justificativa.
- RN-03 Limite de tentativas por etapa de regua por cliente.
- RN-04 Falha tecnica nao pode ser exposta ao cliente final.
- RN-05 Cobranca paga encerra imediatamente regua e bloqueia novo disparo.
- RN-06 Mudancas de status por webhook devem ser idempotentes.
- RN-07 Toda excecao integra monitoramento e fila de tratativa.

## 12) Modelo de Dados Minimo (MVP)
### 12.1 Tabelas
- `tenants`
- `clientes`
- `cobrancas`
- `eventos_cobranca`
- `mensagens_whatsapp`
- `regua_cobranca_execucoes`
- `auditoria_operacional`

### 12.2 Campos chave em `cobrancas`
- `id`, `tenant_id`, `referencia_cobranca` (unique por tenant)
- `provider`, `provider_charge_id`
- `valor`, `vencimento`, `status_canonico`
- `linha_digitavel`, `url_boleto`, `pdf_url`
- `created_at`, `updated_at`, `paid_at`
- `idempotency_key`

### 12.3 Indices recomendados
- `idx_cobrancas_tenant_status_vencimento`
- `ux_cobrancas_tenant_referencia`
- `idx_eventos_provider_event_id`
- `idx_mensagens_tenant_cliente_created_at`

## 13) Integracoes e Contratos
### 13.1 Provider de cobranca
Operacoes minimas:
- Criar cobranca
- Consultar cobranca
- Cancelar cobranca (quando aplicavel)

### 13.2 WhatsApp
Operacoes minimas:
- Envio sessao aberta (mensagem livre)
- Envio template (sessao fechada)
- Recepcao inbound com correlacao por cliente

### 13.3 Contratos internos
- Payload padrao de evento:
  - `event_id`
  - `event_type`
  - `tenant_id`
  - `charge_ref`
  - `occurred_at`
  - `source`
  - `payload`

## 14) Seguranca, Compliance e Governanca
- TLS em todas as integracoes externas.
- Validacao de assinatura/autenticidade de webhook.
- Rotacao semestral de credenciais (ou menor prazo conforme risco).
- Mascaramento de dados sensiveis em logs.
- Politica de minimizacao e retencao de dados pessoais.
- Controle de acesso por papel para operacao e suporte.
- Trilha de auditoria imutavel para eventos criticos.

## 15) Observabilidade e Operacao (DevOps/SRE)
### 15.1 Indicadores obrigatorios
- Taxa de emissao bem-sucedida.
- Taxa de entrega WhatsApp.
- Tempo medio emissao->envio.
- Taxa de conciliacao automatica.
- Taxa de webhook com erro/retry.
- Recuperacao de vencidos por etapa de regua.

### 15.2 Alertas
- Fila de webhook com atraso acima de limite.
- Taxa de erro de provider > limite por janela.
- Queda de entrega WhatsApp por template/canal.
- Reconciliacao com divergencia acima do limiar.

### 15.3 Runbooks minimos
- RB-01 indisponibilidade provider cobranca.
- RB-02 indisponibilidade WhatsApp.
- RB-03 backlog de webhook.
- RB-04 divergencia de pagamento.
- RB-05 rollback de versao de workflow.

## 16) Backlog Inicial (Historias de Usuario)
- HU-01 Como operador, quero emitir boleto por referencia unica para evitar duplicidade.
- HU-02 Como cliente, quero receber cobranca no WhatsApp com instrucoes claras.
- HU-03 Como financeiro, quero saber em tempo real quais cobrancas estao pagas/vencidas.
- HU-04 Como sistema, quero reconciliar cobrancas pendentes periodicamente.
- HU-05 Como gestor, quero visualizar KPI de inadimplencia e recuperacao.
- HU-06 Como suporte, quero rastrear qualquer erro por `correlation_id`.

## 17) Plano de Implementacao (30/60/90 dias)
### Onda 1 (0-30 dias) - Fundacao e MVP tecnico
- Modelagem de dados base.
- Fluxo emissao + persistencia + envio WhatsApp.
- Webhook de status + idempotencia.
- Dashboard baseline.
- Ambientes homolog/prod + pipeline inicial.

Saida esperada:
- Emissao e envio operando fim a fim em homologacao.

### Onda 2 (31-60 dias) - Confiabilidade operacional
- Reconciliacao agendada.
- Regua D+1/D+3/D+7.
- Alertas e observabilidade minima.
- Runbooks e processos de incidente.

Saida esperada:
- Operacao assistida com baixa intervencao manual.

### Onda 3 (61-90 dias) - Escala e produto
- Otimizacao de custos de envio.
- Multi-tenant endurecido.
- Indicadores de recuperacao e produtividade.
- Checklist de readiness comercial para oferta do produto.

Saida esperada:
- Produto pronto para rollout controlado em clientes piloto.

## 18) Matriz de Riscos Prioritarios
| Risco | Impacto | Probabilidade | Mitigacao |
|---|---|---|---|
| Perda de webhook | Alto | Medio | Reconciliacao obrigatoria + idempotencia |
| Emissao duplicada | Alto | Medio | Chave unica de referencia + lock logico |
| Bloqueio de mensagens WhatsApp | Alto | Medio | Governanca de templates + opt-in + fallback |
| Instabilidade de provider | Alto | Medio | Retry/backoff + circuito de contingencia |
| Exposicao de segredo | Alto | Baixo-Medio | Secret manager + rotacao + scanning CI |
| Falta de observabilidade | Medio | Alto | Logs estruturados + alertas operacionais |

## 19) Checklist de Readiness para Go-Live
- [ ] Ambientes segregados e credenciais independentes.
- [ ] Templates WhatsApp aprovados para cenarios fora da janela.
- [ ] Idempotencia validada em emissao e webhook.
- [ ] Reconciliacao ativa validada com dados de teste.
- [ ] Alertas e dashboards operacionais ativos.
- [ ] Runbooks testados em simulacao de falhas.
- [ ] Politica LGPD definida (retencao e acesso).
- [ ] Equipe treinada em operacao e suporte.

## 20) Definicao de Sucesso do MVP
MVP sera considerado bem-sucedido quando, por 30 dias corridos:
- taxa de emissao com sucesso >= 98%;
- taxa de conciliacao automatica >= 97%;
- retrabalho manual por cobranca <= 20% do baseline inicial;
- tempo medio emissao->envio <= 2 minutos;
- recuperacao de vencidos D+7 superior ao baseline pre-projeto.

## 21) Proximos Passos Imediatos
1. Aprovar este PRD como baseline de produto.
2. Quebrar RF/RNF em epicos e historias no board.
3. Definir dono de produto, dono tecnico e dono operacional.
4. Planejar sprint 0 (infra, dados, integracoes, observabilidade).
5. Iniciar homologacao com volume controlado.

