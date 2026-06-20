# G.2 / G.3 — faturamento e onboarding pago (roadmap)

**Estado:** fora do âmbito do sprint “planilha”; requer produto + adquirente + jurídico.

## G.2 Faturamento

- Escolha de adquirente (cartão, boleto, PIX).
- Emissão de NF de serviço Exeq para o cliente B2B.
- Webhooks de pagamento → estado de subscrição.

## G.3 Onboarding pago

- Checkout ou contrato assinado → evento `provision_requested`.
- Fila para **E.1** completo (tenant + defaults + convite).

## Dependências

Extensão de `billing-core`, modelo de subscrição, UI ou links de pagamento.
