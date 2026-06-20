# IA — humanização máxima (requisito do cliente) e governança

## 1. Definição operacional de “máximo humanizado”

Não é sinônimo de “mais texto”; significa:

1. **Prosódia escrita:** variação natural, ritmo de WhatsApp, ausência de clichês de chatbot.  
2. **Empatia situacional** sem invasão e sem **aconselhamento profissional** não qualificado.  
3. **Continuidade:** memória de sessão amarrada a `tenant_id + telefone` para não misturar contextos.  
4. **Transparência leve:** quando limite for atingido, o usuário entende **por quê** um humano assume.

## 2. Implementação técnica (camadas)

| Camada | Artefato | Responsável |
|--------|----------|-------------|
| Tom base | `prompts/humanized-assistant.base.pt-BR.md` | Produto + Jurídico (revisão) |
| Tom vertical | `prompts/humanized-assistant.legal.pt-BR.md` | Área de negócio |
| Parâmetros dinâmicos | merge `config/verticals/*.yaml` | Eng |
| Formatação canal | nó de quebra / remoção markdown (legado reutilizável) | Eng |
| Pós-curatela humana | fila Chatwoot + etiquetas | Operação |

## 3. Parâmetros sugeridos do modelo (ponto de partida)

- **Conversação principal:** temperature `0,55–0,75` (ajustar com A/B interno).  
- **Classificação / extração estruturada:** temperature `0–0,3`.  
- **Max tokens:** limitar para evitar “paredes de texto” anti-humanas.

## 4. Riscos e mitigação

| Risco | Mitigação |
|-------|-----------|
| Prompt injection | Instruções de limite + saída somente texto ao usuário + validação de ferramentas |
| Vazamento entre tenants | `tenant_id` em toda query + testes |
| Alucinação factual | Não afirmar prazos/valores; escalonar humano |
| Viés / tom inadequado | Amostragem humana semanal + checklist |

## 5. Métricas de qualidade (produto)

- CSAT pós-conversa (amostral).  
- Taxa de **handoff humano** e tempo até primeiro humano.  
- “Repetição detectada” (heurística: mesma frase de abertura > N vezes / dia).

---

**Aprovação:** comitê deve rubricar versão dos prompts antes de **go-live** por vertical.
