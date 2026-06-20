# Análise (força-tarefa) — parametrização no BD vs motor de cálculo

**Pedido do cliente (resumo):** em vez de (ou no lugar de) um motor de cálculo, **parametrizar no banco** o enquadramento de cada CNPJ (e alíquota / regras para a cidade), com a automação **consultando o BD** e **montando o JSON** enviado à Focus / portal de emissão.

**Pergunta:** isto é viável?

**Resposta curta:** **Sim, é viável** e é um padrão comum para **NFS-e / ISS** quando as regras efetivas da operação são **essencialmente tabelares** (município + código de serviço + regime + vigência → alíquota e demais campos fixos por linha). **Não substitui automaticamente** a necessidade de **validação**, **vigência**, **trilha de auditoria** e, em cenários futuros (**RTC / IBS-CBS**, retenções atípicas, substituição tributária), um **motor ou regras em código** continuam úteis como **complemento ou rede de segurança**.

---

## 1) O que já existe no produto (alinhamento com a sugestão)

| Elemento | Estado no repositório |
|----------|----------------------|
| Tabela versionada de parâmetros (município IBGE, serviço, regime, vigência, alíquota) | `automacao.fiscal_parameter_matrix_row` (mig. **013**) |
| Importação / revisão antes de gravar | `POST /internal/admin/fiscal-matrix/csv-preview` e `csv-apply` (B.2) |
| Classificação 0 / 1 / N linhas (evitar ambiguidade) | `resolve-parameter-matrix.ts` (B.3) — códigos `MATRIX_ZERO_MATCHES`, `MATRIX_AMBIGUOUS` |
| Motor fiscal com política por tenant + anti-quebra | `SafeFiscalEngine` + `/internal/fiscal/calculate-safe` |

Ou seja: a **parametrização no BD** que o cliente descreve **já está parcialmente prevista** no desenho Wave 2 da matriz. O que pode faltar para bater 100% com a frase “**por CNPJ**” é um **nível extra** de cadastro, por exemplo:

- `cnpj_emissor` (ou vínculo escritório → CNPJ) → **município IBGE padrão**, **regime padrão**, **lista de serviços permitidos**, ou **chave** que aponta para a linha correta da matriz; **ou**
- chave composta na própria matriz se a regra for sempre “este CNPJ neste município neste serviço”.

Isso é **modelagem de dados + consulta**; é viável.

---

## 2) Viabilidade técnica do fluxo “BD → JSON Focus”

Fluxo proposto pelo cliente:

1. Automação recebe contexto (CNPJ, serviço, competência, valores…).
2. **SELECT** (ou serviço interno) no Postgres com critérios: CNPJ / município / serviço / regime / `competence_date` dentro de `[vigencia_inicio, vigencia_fim]`.
3. Montagem do JSON exigido pela **API Focus** / DPS / leiaute municipal.

**Viável**, desde que:

- O **contrato do JSON Focus** esteja documentado e estável para a versão integrada.
- Exista regra clara para **empate** (várias linhas), **ausência** de linha e **valores nulos** (ex.: alíquota opcional).
- Haja **versionamento** ou **data de vigência** (lei e prefeitura mudam).

O código atual da matriz já força o pensamento em **vigência** e **ambiguidade** — isso deve ser preservado no desenho “só BD”.

---

## 3) “Ao invés do motor” — riscos de substituição total

| Risco | Comentário |
|-------|------------|
| **RTC / reforma tributária** | Motor atual documenta modo **RTC declarativo 2026** e **fallback** para legado (`docs/FISCAL_RTC_ENGINE.md`). Só BD sem lógica tende a **duplicar** tabelas oficiais ou ficar desatualizado. |
| **Retenções, ISS substituto, deduções, arredondamento NT** | Muitas vezes não cabem numa única célula “alíquota”; ou exigem **regra procedural**. Motor ou funções SQL específicas ajudam. |
| **Manutenção operacional** | Tudo em BD = **responsabilidade fiscal/contábil** manter CSV/UPDATE correto; erros viram **emissão errada** até detetar. |
| **Auditoria** | “Quem aprovou qual versão da linha?” — precisa de **source_label**, **matrix_version**, logs (`fiscal_audit_log` já previsto em parte) e processo de publicação (preview → apply). |

**Conclusão de arquitetura:** tratar **BD como fonte de verdade dos parâmetros comerciais/locais** e manter **motor ou validador leve** como: (a) resolução de vigência + ambiguidade, (b) opcional **cross-check** com totais, (c) trilha e logs. Não é “motor **ou** BD”; na prática é “**BD + camada fina de regra**”.

---

## 4) Recomendação para resposta ao cliente (negócio + engenharia)

1. **Aceitar a direção:** parametrização no BD para **enquadramento + alíquota por cidade (IBGE) + serviço + regime + vigência** é **viável** e **alinhada** com a matriz fiscal já desenhada.  
2. **Esclarecer o “por CNPJ”:** definir se o CNPJ **só desambigua** o escritório (defaults) ou se **cada linha da tabela é por CNPJ** (explode combinatório).  
3. **Não prometer “zero código”:** a automação (n8n ou API) **sempre** monta JSON; a lógica “qual linha vale” pode ficar em **SQL view**, **função** ou **serviço** — ainda é “software”, só mais próximo do BD.  
4. **Manter** `csv-preview` / governança / logs como **controlo de qualidade** na publicação de parâmetros.  
5. **Roadmap:** fase 1 — matriz + CNPJ defaults + montagem Focus; fase 2 — motor como **validação** ou **RTC** quando o produto exigir.

---

## 5) Próximos passos sugeridos (se o cliente aprovar)

- Workshop 45 min: **PO + fiscal + eng** — desenhar chave natural (CNPJ? IBGE? LC116? regime?) e exemplos reais de 3 cidades.  
- Épico técnico: estender modelo (se necessário) além da matriz genérica; documentar **mapeamento BD → campos JSON Focus**.  
- Critério de aceite: “dado CNPJ X, serviço Y, competência Z, **uma** linha válida; senão erro explícito antes da Focus”.

---

*Documento de força-tarefa — abril/2026. Entrada: dúvida cliente sobre parametrização no BD vs motor.*
