# Checklist fiscal — template v1 (atividade de emissão NFS-e)

**Versão canônica:** `v1-2026-04-23` (espelhada em `automacao.fiscal_checklist_template` e em `checklist-template-v1.json`).  
**Uso:** ativação de tenant em **piloto assistido** com `strict_emission_enabled = true`.  
**Validação fiscal:** texto revisado pelo **polo fiscal interno Exeq**; assinatura externa (CRC contador parceiro) **pendente** — preencher campo de referência ao formalizar.

---

## Itens (todos obrigatórios na v1)

1. **regime_prestador** — Regime tributário do CNPJ emissor (Simples Nacional, Lucro Presumido, Lucro Real, MEI, etc.) foi conferido com documentação e está coerente com o cadastro do tenant.

2. **municipio_incidencia** — Município de incidência/prestação e uso de eventual fallback de município do tomador foram revisados pelo contador e estão adequados ao caso concreto (sem presunção silenciosa).

3. **codigo_servico** — Código(s) de tributação (nacional e, se aplicável, municipal/LC 116) foram validados pelo contador para a natureza do serviço prestado.

4. **aliquota_iss** — Alíquota e base de cálculo do ISS utilizadas na emissão foram conferidas com fonte acordada (tabela municipal, orientação escrita do fisco ou decisão explícita do contador — não inferência automática plena do sistema).

5. **retencao_iss** — Tributação/retenção do ISS (incluindo tipo de retenção quando houver) está alinhada à orientação contábil registrada para o tomador e ao município.

6. **tomador** — Dados do tomador (CNPJ/CPF, razão social, endereço, município IBGE) foram validados para a operação.

7. **credenciais_focus** — Credenciais/certificado digital e vínculo Focus NFe estão válidos e associados ao CNPJ emissor correto.

8. **limites_produto** — O responsável fiscal declara ciência de que o software orquestra e valida parâmetros, não substitui parecer contábil nem legislação municipal integral, e que a autoridade de emissão é o provedor (Focus) após envio do payload.

---

## Formato de respostas (`answers` no banco)

Cada chave = `id` do item acima. Valor sugerido:

```json
{
  "regime_prestador": { "ok": true, "note": "Conferido com CCMEI / DEFIS 20XX" },
  "municipio_incidencia": { "ok": true, "note": "Sem fallback; IBGE 3550308" }
}
```

Itens com `"ok": false` **não** satisfazem o checklist para gate estrito.

---

## Evolução

Nova versão (`v2-…`): inserir **nova linha** em `fiscal_checklist_template` (append-only). Tenants em modo estrito precisam nova conclusão para a nova versão.
