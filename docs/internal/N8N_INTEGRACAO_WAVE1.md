# Integração n8n — Wave 1 (gate antes do Focus)

## Objetivo

Inserir **controle de governança** entre o nó **Corretora | Reidratar pós-audit** (ou o último nó que alimenta **Emitir NF Focus** no seu clone do workflow) e o **Emitir NF Focus**, sem alterar a lógica Focus em si.

## Passos (alto nível)

1. **Variáveis de ambiente** no n8n (Settings → Variables ou `.env` do container):
   - `SAAS_CORE_BASE_URL` — URL base da API Node (ex.: `http://saas-core:3333`, sem barra final).
   - `INTERNAL_AUTOMACAO_KEY` — igual ao header `x-internal-key` da API; se omitir, use `FISCAL_INTERNAL_KEY` (mesmo valor configurado na API).

2. **Código do nó** — escolha uma das estratégias:
   - **2 nós (legado controlado):**
     - `workflows/snippets/wave1-governance-gate.js`
     - `workflows/snippets/rt-fiscal-resolve-gate.js`
   - **1 nó (recomendado para produção):**
     - `workflows/snippets/wave1-rt-focus-chain-gate.js` (cadeia completa governança → RT resolve → preview payload).

3. **Ligações**
   - Desligue a ligação direta **→ Emitir NF Focus**.
   - **Corretora | Reidratar pós-audit** (ou equivalente) **→** nó Code escolhido.

4. **Ramificação obrigatória** — após o Code, adicione um nó **IF** (typeVersion 2):
   - **Se usar 2 nós:** `{{ $json.governance_ok === true && $json.rt_fiscal_ok === true }}`
   - **Se usar 1 nó (recomendado):** `{{ $json.governance_ok === true && $json.rt_fiscal_ok === true && $json.focus_payload_preview_ok === true }}`
   - **Saída true** → **Emitir NF Focus**
   - **Saída false** → fluxo de mensagem ao cliente (usar `mensagem_saida` gerada).

5. **Teste em staging**:
   - tenant com `strict_emission_enabled = false` deve passar governança;
   - com strict `true`, validar bloqueio até checklist + termos;
   - validar bloqueio RT (ex.: sem perfil APROVADO);
   - validar geração de `focus_payload` e `nt_readiness` no preview.

## Referência API

Ver `docs/internal/API_WAVE1_GOVERNANCE.md` para chamadas HTTP equivalentes (Postman).

## Rollback

Restaurar ligação direta para **Emitir NF Focus** e desativar o nó Code (ou reimportar o JSON anterior versionado no Git).

## Campos esperados no item para cadeia única

- `tenant_id` (ou `id`)  
- CNPJ emissor (`cpf_cnpj_emitente` / `prestador_cnpj` / `cnpj_emitente` / `emitente_cnpj`)  
- `competencia` (`YYYY-MM-DD`)  
- `municipio_codigo_ibge`  
- `codigo_servico`  
- `valor_servico` (ou alias equivalente no fluxo)
