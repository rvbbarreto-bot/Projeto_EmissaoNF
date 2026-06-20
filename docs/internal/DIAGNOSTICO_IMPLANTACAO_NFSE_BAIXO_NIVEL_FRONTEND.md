# Desenvolvimento — Frontend (extraído do documento de diagnóstico)

> Documento derivado do *Documento Técnico de Baixo Nível* (diagnóstico de implantação segura). Persistência, filas, API fiscal, RLS e motor fiscal estão no arquivo complementar: `DIAGNOSTICO_IMPLANTACAO_NFSE_BAIXO_NIVEL_BACKEND.md`.

---

## 1. Objetivo (visão frontend / produto de tela)

Apoiar implantação segura com **UX que não substitui** validação no servidor: guiar o usuário, exibir estados, prévias, confirmações e mensagens alinhadas a códigos estáveis retornados pela API.

---

## 2. Princípio central — pipeline (experiência do usuário)

A interface acompanha o pipeline sem “pular etapas”:

```text
Entrada de dados
↓
Feedback de validação estrutural (primeira linha de defesa)
↓
Mensagens de validação fiscal (espelhando o servidor)
↓
Prévia antes do envio
↓
Confirmação explícita do cliente
↓
Etapas de aprovação/revisão quando o status exigir
↓
Indicadores de fila/processamento/emitido/erro
```

O **front não decide sozinho** a emissão: reflete o estado autoritativo vindo do backend.

---

## 3. Estados da nota fiscal (apresentação e fluxo de tela)

Mapear cada status para: rótulo, ações habilitadas, e mensagens (`DRAFT`, `VALIDATION_ERROR`, `PENDING_CLIENT_CONFIRMATION`, `CLIENT_CONFIRMED`, `PENDING_FISCAL_REVIEW`, `APPROVED_FOR_ISSUE`, `QUEUED_FOR_ISSUE`, `PROCESSING`, `ISSUED`, `REJECTED`, `CANCEL_REQUESTED`, `CANCELLED`, `FAILED`).

Garantir que o usuário **não veja ações** incompatíveis (ex.: editar nota após `CLIENT_CONFIRMED` em campos críticos — o servidor invalida; a UI deve previnir e explicar).

---

## 4. Validação de campos obrigatórios (camada de formulário)

### 4.1 Validação no front-end (UX, não exclusiva)

Impedir avanço com campos vazios, com foco em:

- CNPJ do prestador; razão social; município do prestador  
- CNPJ/CPF do tomador; nome/razão social; município do tomador  
- descrição do serviço; código de serviço; valor; competência  
- natureza da operação; regime tributário; e-mail quando aplicável  

**Aviso explícito na UI:** validação de formulário melhora a experiência, **não substitui** o back-end.

*(Campos mínimos exatos podem ser espelhados a partir dos contratos de API e regras por município; o servidor continua a fonte da verdade.)*

---

## 5. Validação fiscal (exibição e orientação)

Quando a API retornar bloqueio (ex.: CNPJ não autorizado ao tenant, serviço não permitido no município), a UI deve:

- exibir **código** e **mensagem** amigável;  
- orientar próximos passos (acionar contador, ajustar cadastro, abrir ticket);  
- evitar vazar detalhes internos desnecessários.

---

## 6. Confirmação de emissão pelo cliente

Tratar como etapa **formal** de aceite operacional.

### 6.1 Conteúdo da prévia (o que a tela deve mostrar)

Antes da emissão, exibir: prestador, tomador, documentos, descrição, valor, competência, município de incidência, impostos/retenções, e-mail, observações, **texto de responsabilidade**.

Checkbox ou ação explícita com texto do tipo:  
*“Declaro que revisei os dados da nota fiscal e autorizo a emissão.”*

### 6.2 e 6.3 (comportamento de UI)

Após sucesso do endpoint de confirmação, bloquear edição silenciosa: ao detectar alteração em campo crítico (comparação com snapshot ou regra do produto), pedir **nova confirmação** e exibir alerta. *(A invalidação e persistência são de responsabilidade do back; a UI reage ao estado/erro retornado.)*

---

## 7. Aprovação fiscal (telas e fluxos do contador)

- Filas/visões: notas pendentes de revisão, primeiras emissões de CNPJ, exceções, valores altos, retenções, rejeições.  
- Ações: aprovar, rejeitar, comentar — sempre integradas às **APIs e perfis** autorizados.  
- Exibir claramente a **versão da regra fiscal** quando fizer sentido para o revisor.

---

## 8. Parametrização fiscal (ferramentas de admin em UI)

Onde o produto permitir gestão de regras, a interface deve:  
- diferenciar rascunho vs. aprovado;  
- impedir publicação “acidental” sem fluxo;  
- mostrar vigência, versão e histórico (conforme API).  
*(Modelo de dados e workflow de aprovação: backend.)*

---

## 9. Motor de validação (apresentação do resultado)

Consumir a resposta estruturada (`BLOCKER`, `WARNING`, `INFO`) e renderizar:  
- bloqueio com destaque;  
- avisos com caminho “emitir com aprovação” se o negócio permitir;  
- informativos discretos.

Reutilizar códigos estáveis (ex.: `MISSING_SERVICE_CODE_RULE`) para help contextual e rastreio de suporte.

---

## 10. Fila de emissão (percepção do usuário)

- Desabilitar double-submit enquanto `QUEUED`/`PROCESSING`.  
- Exibir “em fila / processando” com opção de cancelar **só** se o backend permitir.  
- Mensagens de timeout: “Não reenvie; consulte o status” — alinhado à idempotência do servidor.

---

## 11. Integração (feedback de envio/retorno)

- Após ações, mostrar resultado classificado (sucesso, rejeição da prefeitura, erro de rede) conforme códigos da API.  
- Exibir **links** para PDF/XML quando a API expuser **URLs seguras** (sem embutir segredos).  
- Tratar loading e estados otimistas com cuidado: estado final vem do servidor.

---

## 12. Auditoria (transparência para o usuário autorizado)

Onde fizer sentido, telas de trilha de auditoria para o perfil adequado: **linha do tempo** (criou, validou, confirmou, aprovou, fila, retorno) sem expor PII a perfis indevidos.

---

## 13. Controle de acesso (RBAC na interface)

A matriz de permissões do documento original (criar rascunho, confirmar, emitir, cancelar, ver outros CNPJs) deve ser refletida em:  
- menus, botões, rotas;  
- mensagens “sem permissão” alinhadas ao 403 do servidor.  
O front **não** implementa segurança apenas escondendo botão; mas **deve** esconder para usabilidade e clareza.

---

## 14. Multi-tenant (UX)

- Não permitir trocar contabilidade/tenant por manipulação de rota/LocalStorage.  
- Indicar visualmente o **tenant/escopo** ativo.  
- Evitar vazamento de listagens entre empresas (dados vêm de APIs com escopo; qualquer 404/403 tratar de forma neutra).

---

## 15.2 Dados sensíveis (apresentação e registro no cliente)

- CPF/CNPJ: máscara e exibição mínima necessária.  
- Não logar payloads completos em `console` em produção.  
- HTTPS, cabeçalhos seguros, e política de anexos (XML/PDF) com URLs autenticadas.  
- Evitar PII desnecessária em `localStorage`.

---

## 16. Prevenção de emissão duplicada (UX)

- Desabilitar botão “Emitir” após clique até resposta.  
- Mostrar claramente quando a nota já está `ISSUED` ou `PROCESSING`.  
- Não oferecer “tentar de novo” de forma cega em caso de dúvida; orientar a consulta de status.

---

## 17. Cancelamento (fluxo de tela)

Formulário de **motivo** obrigatório; estados de “solicitado / aprovado / rejeitado / concluído com retorno do provedor”; exibir prazos/avisos legais quando o produto fornecer tais regras via API.

---

## 19. Observabilidade (telas e painéis)

Dashboards: criadas, validadas, aguardando confirmação, emitidas, rejeitadas, em fila, TMT — conforme **APIs de métricas** disponíveis.  
Alertas podem ser consumidos com **notificações in-app** ou e-mail, dependendo do produto.

---

## 21. Critérios mínimos — lados de produto/UX

Confirmação formal visível, erros legíveis, acompanhamento de status, ausência de promessas de automação completa além do que a API suporta.

---

## 22. Estratégia de implantação (treinamento e uso)

- Homologação: roteiros de teste na UI.  
- Piloto: reduzir variáveis na interface (poucos municípios, fluxos explícitos).  
- “Emissão assistida” na UI: reforçar passos e mensagens de contingência.  
- Automação: liberar atalhos só com feedback de status muito claro e suporte a fila.

---

## 23. Pontos de atenção (comunicação e marketing do produto)

Mensagem alinhada ao risco: **governança, regras parametrizadas e validação contábil** — refletir em textos de tela, `empty states` e `tooltips`, não em promessas totalmente “automagic”.

---

## 24. Conclusão (frontend)

A camada de interface entrega clareza de processo, confirmação explícita, prevenção de erros e **submissão humana a um backend que manda** na verdade do estado e da emissão.
