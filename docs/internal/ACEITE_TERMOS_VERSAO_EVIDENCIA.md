# Aceite de termos — versão e evidência (PRD-01)

## Objetivo

Garantir que, em **modo estrito**, o aceite de termos seja **rastreável** e **versionado**, alinhado ao documento jurídico interno.

## Versão canónica

- Texto normativo: `docs/legal/TERMOS_PRODUTO_V0-INTERNO.md`.
- Valor gravado em base (`automacao.tenants.terms_of_service_version`): string estável acordada entre PO e jurídico (ex.: prefixo `TOS-SAAS-` + data ou identificador interno). Deve ser **única por revisão** do documento legal.

## Quem pode aceitar

Definir por escritório: normalmente **admin do escritório** ou **responsável contratual** identificado no onboarding assistido. O campo `terms_of_service_accepted_by` guarda identificador humano (e-mail ou nome); não substitui assinatura qualificada futura (ver RD-02).

## Como registar (técnico)

1. Chamada interna autenticada: `POST /internal/emission-governance/accept-terms` com `automacao_tenant_id`, `terms_version`, `accepted_by_label` (ver `docs/internal/API_WAVE1_GOVERNANCE.md`).
2. O gate `pre-emit-check` exige `terms_of_service_accepted_at` e `terms_of_service_version` preenchidos quando `strict_emission_enabled = true`.

## Evidência mínima Wave 1

- Registo na base nos campos acima + **registo em ata/comitê** ou ticket interno com data e versão, para auditoria.

## Reverão

Se a versão legal mudar: publicar nova versão de termos, exigir novo aceite para tenants em strict (política a definir com jurídico — pode implicar bump de versão e novo `accept-terms`).
