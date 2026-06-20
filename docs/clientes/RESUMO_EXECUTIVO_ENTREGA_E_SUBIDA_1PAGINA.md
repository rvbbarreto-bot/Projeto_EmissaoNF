# Resumo executivo (1 página) — entrega, testes e subida

**Projeto:** Emissão NF — SaaS Core + governança + RT determinístico  
**Público:** cliente não técnico (diretoria, operação, gestão)  
**Data:** 27/04/2026

---

## 1) O que está sendo entregue

A solução entrega um fluxo de emissão com controle antes do envio ao provedor:

1. **Governança de emissão** (checklist + termos): evita emissão fora de política.
2. **Resolução fiscal RT determinística**: aplica regra fiscal aprovada por CNPJ/município/serviço.
3. **Preview do payload Focus**: prepara o JSON técnico antes do envio.
4. **Rastreabilidade e auditoria**: logs por tentativa e eventos operacionais tratáveis.

Resultado esperado: mais previsibilidade, menor risco operacional e histórico auditável.

---

## 2) Como o aceite será validado com o cliente

O aceite é feito em staging com um roteiro passo a passo já preparado:

- health da API;
- pré-check de governança;
- resolve RT;
- preview de payload;
- auditoria (`nf_emission_log`) e eventos (`fiscal_event`);
- validação da cadeia no n8n.

**Documento detalhado:**  
`docs/clientes/ROTEIRO_TESTES_ENTREGA_CLIENTE_PASSO_A_PASSO.md`

---

## 3) Como o cliente sobe o projeto

Já existe tutorial de implantação com:

- requisitos de ambiente (Node/Postgres),
- configuração de variáveis,
- migrações,
- comandos de build/start,
- smoke test pós-subida,
- integração com n8n e troubleshooting.

**Documento detalhado:**  
`docs/clientes/TUTORIAL_SUBIR_PROJETO_CLIENTE.md`

---

## 4) O que o cliente precisa disponibilizar

- ambiente staging/produção com acesso ao Postgres;
- chave interna para integrações;
- responsável técnico (TI), responsável de integração (n8n) e responsável fiscal;
- janela de homologação com acompanhamento da equipe de projeto.

---

## 5) Critério objetivo de “pronto para produção”

Consideramos pronto quando:

- todos os testes de aceite do roteiro forem validados com evidência;
- cadeia n8n estiver executando sem bloqueios indevidos;
- regras fiscais aprovadas cobrirem o cenário piloto;
- operação conseguir listar e tratar eventos (OPEN -> ACK -> RESOLVED).

---

## 6) Próximo passo recomendado

Executar imediatamente a homologação assistida com o cliente usando os dois documentos acima e fechar o relatório de aceite final com evidências.
