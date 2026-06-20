# Matriz de regressão — n8n Wave 1 (gate antes do Focus) (QA-02)

Executar em **staging** após cada alteração no workflow ou na API de governança.

| # | strict_emission | Checklist | Termos | CNPJ (formato) | Resultado esperado |
|---|-----------------|-----------|--------|----------------|---------------------|
| 1 | false | n/a | n/a | 14 dígitos válidos de formato | `governance_ok === true` (pode ter `skipped_reason` strict off) |
| 2 | true | incompleto | qualquer | válido | `governance_ok === false`; mensagem com bloqueio checklist |
| 3 | true | completo | não aceites | válido | `governance_ok === false`; termos |
| 4 | true | completo | aceites | válido | `governance_ok === true` |
| 5 | true | completo | aceites | inválido (< 11 ou > 14 dígitos) | Erro / bloqueio conforme API (`INVALID_CNPJ`) |
| 6 | — | — | — | chave interna errada | 401 na API; n8n deve falhar o nó Code |

## Registo

Data, executor, versão do workflow exportada (hash ou nome de ficheiro JSON), e notas.
