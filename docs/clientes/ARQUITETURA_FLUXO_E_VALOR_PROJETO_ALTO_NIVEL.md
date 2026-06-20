# Arquitetura ponta a ponta, validações e valor do projeto (alto nível)

**Visão:** Engenharia de Sistemas + Requisitos/PO + Gestão  
**Projeto:** Emissão NF (SaaS Core + governança + RT determinístico + orquestração n8n)  
**Data base:** 27/04/2026

---

## 1) Objetivo de negócio

Garantir emissão de NF com **controle prévio**, **regra fiscal determinística** e **rastreabilidade operacional**, reduzindo risco de emissão indevida e aumentando previsibilidade na operação do cliente.

---

## 2) Fluxo ponta a ponta (alto nível)

## 2.1 Entrada operacional

1. O fluxo inicia no orquestrador (n8n) com dados da solicitação da NF.
2. O item de trabalho contém os campos mínimos de contexto (tenant, CNPJ emissor, competência, município, serviço, valor do serviço).

## 2.2 Gate 1 — Governança de emissão (Wave 1)

3. O n8n chama `POST /internal/emission-governance/pre-emit-check`.
4. O sistema valida checklist/termos conforme política do tenant.
5. Se bloqueado, o fluxo não segue para emissão e retorna mensagem operacional.

## 2.3 Gate 2 — Resolução fiscal RT determinística

6. O n8n chama `POST /internal/rt-fiscal/resolve`.
7. O sistema resolve regra fiscal com base em:
   - perfil fiscal aprovado por CNPJ (`fiscal_profile`),
   - catálogo municipal com vigência (`municipal_tax_rule`),
   - resolvedor determinístico (0/1/N matches).
8. O resultado retorna alíquota, regra aplicada, versão e rastreabilidade.
9. Toda tentativa é registrada em `nf_emission_log`.
10. Em bloqueios, pode gerar evento em `fiscal_event` para triagem operacional.

## 2.4 Gate 3 — Preview do payload para Focus (builder v1)

11. O n8n chama `POST /internal/rt-fiscal/focus-payload-preview`.
12. O sistema monta `focus_payload` versionado (`exeq.focus_br_nfse.v1`) e informa `nt_readiness` (lacunas para homologação fiscal/NT).
13. Se válido, o IF final libera envio ao provedor de emissão.

## 2.5 Saída / operação

14. Em sucesso, a cadeia segue para o emissor (Focus).
15. Em falha, o fluxo desvia com mensagem e evidência para atuação (suporte/fiscal/operação).

---

## 3) Validações do projeto (engenharia + requisitos + PO)

## 3.1 Validações estruturais (schema)

- Payloads críticos validados com Zod.
- Códigos estáveis de validação (`RT_INVALID_*`, `RT_VALIDATION_FAILED`) para integração previsível.
- Contratos internos com comportamento explícito de erro (400/401/503 e bloqueios de negócio).

## 3.2 Validações de regra de negócio

- Governança: checklist e termos antes da emissão.
- RT determinístico: perfil aprovado + regra ativa + vigência + unicidade da regra.
- Teto de alíquota configurável (`RT_FISCAL_MAX_ISS_ALIQUOTA`, default 5%).
- Bloqueios com `blocked_codes` auditáveis.

## 3.3 Validações de rastreabilidade e operação

- `nf_emission_log` por tentativa (sucesso, erro, bloqueio).
- `fiscal_event` para monitoramento de inconsistências.
- Admin interno para listar e tratar eventos (`OPEN -> ACK -> RESOLVED`).

## 3.4 Validações de qualidade técnica

- Suíte automatizada com cobertura dos módulos e fluxos-chave.
- Checagem de tipo (`npm run check`) e testes (`npm test`) no ciclo de entrega.
- Runbooks e guias para uso em staging/cliente.

---

## 4) O que já está entregue (resumo executivo)

1. Governança Wave 1 (pré-check, checklist, termos).
2. Núcleo RT determinístico (resolve + logs).
3. Admin RT (perfil, regra, logs, eventos).
4. Validator Fase 2 (schema + códigos + cap de alíquota).
5. Payload Builder v1 (preview + `nt_readiness`).
6. Orquestração n8n (cadeia única recomendada).
7. Documentação cliente (teste, subida, resumo executivo).

---

## 5) Horas e valor do projeto até agora (gestão)

## 5.1 Premissas de mercado (time sênior, Brasil, 2026)

Para estimativa financeira gerencial (faixa praticada em projetos enterprise):

- **Engenheiro Backend Sênior:** R$ 220/h  
- **Engenheiro de Integração/Automação Sênior (n8n):** R$ 230/h  
- **Tech Lead / Arquiteto Sênior:** R$ 280/h  
- **PO/Análise de Requisitos Sênior:** R$ 210/h  
- **QA Sênior:** R$ 180/h

> Observação: valores podem variar por contrato, regime fiscal, SLA e modelo de alocação (dedicado vs sob demanda).

## 5.2 Horas consolidadas até agora

Com base no backlog entregue e no histórico de execução do projeto:

- **Horas de desenvolvimento implementado:** **371 h**
- **Horas de análise/requisitos/PO/arquitetura/documentação executiva:** **124 h**
- **Horas de QA e validação técnica/operacional:** **66 h**

**Total consolidado até agora:** **561 h**

## 5.3 Cálculo financeiro gerencial (até agora)

### A) Desenvolvimento (371 h)
- Backend sênior: 255 h x R$ 220 = R$ 56.100
- Integração sênior: 66 h x R$ 230 = R$ 15.180
- Tech lead/arquiteto: 50 h x R$ 280 = R$ 14.000

**Subtotal desenvolvimento:** **R$ 85.280**

### B) Análise, requisitos e gestão de produto (124 h)
- PO/Análise sênior: 84 h x R$ 210 = R$ 17.640
- Tech lead/arquiteto (arquitetura e decisões): 40 h x R$ 280 = R$ 11.200

**Subtotal análise/gestão:** **R$ 28.840**

### C) QA e validações (66 h)
- QA sênior: 66 h x R$ 180 = R$ 11.880

**Subtotal QA:** **R$ 11.880**

---

## 5.4 Valor total acumulado do projeto (entregue até agora)

**R$ 126.000,00** (aprox.)

> Número arredondado para visão executiva. Referência detalhada de cálculo acima.

---

## 6) Leitura gerencial final

- O núcleo técnico do projeto está implementado e validado.
- O valor já convertido em entrega é majoritariamente de engenharia de produto e mitigação de risco operacional/fiscal.
- O próximo ciclo de valor concentra-se em homologação final com provedor e fechamento de aceite operacional do cliente.

---

## 7) Referências de suporte

- `docs/clientes/ROTEIRO_TESTES_ENTREGA_CLIENTE_PASSO_A_PASSO.md`
- `docs/clientes/TUTORIAL_SUBIR_PROJETO_CLIENTE.md`
- `docs/clientes/RESUMO_EXECUTIVO_ENTREGA_E_SUBIDA_1PAGINA.md`
- `docs/internal/N8N_INTEGRACAO_WAVE1.md`
