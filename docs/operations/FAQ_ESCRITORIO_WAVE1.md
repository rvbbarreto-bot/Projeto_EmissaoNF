# FAQ — escritórios pilotos (Wave 1 governança) (PRD-03)

## O que mudou no fluxo de emissão?

Em pilotos com **modo estrito** ativado, o sistema só avança para a emissão na Focus depois de um **pré-check** automático: checklist fiscal concluído e aceite de termos registados. Isto reduz risco operacional e alinha com o piloto assistido.

## Por que a nota “parou” antes de sair?

Provavelmente o **gate** bloqueou: falta checklist, resposta incompleta ou termos não aceites. O suporte interno vê o código de bloqueio no log ou na resposta da API (`blocked_codes`). O cliente final pode receber mensagem amigável configurada no ramo **false** do IF no n8n.

## O modo estrito substitui o contador ou a Focus?

**Não.** O gate não valida legislação municipal completa nem substitui parecer contábil; apenas garante **rastreio mínimo** acordado para o piloto (checklist + termos).

## Tenho dois CNPJs no mesmo escritório — o que conta?

O checklist e o gate são por par **(tenant automação, CNPJ emissor)**. Cada CNPJ que emite precisa da sua conclusão de checklist na versão ativa.

## Como saber se o meu escritório está em modo estrito?

Operação interna confirma o campo `strict_emission_enabled` na base ou o processo de onboarding acordado.

## Quem contactar?

Canal interno de suporte ao piloto (definir e-mail/Slack no go-live). Para incidente técnico: engenharia com **correlation id** do pedido.
