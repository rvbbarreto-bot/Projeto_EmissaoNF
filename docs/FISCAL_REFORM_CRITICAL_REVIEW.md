# Revisão crítica — aderência à Reforma Tributária (IBS/CBS) e pontos cegos

## Premissa honesta

**Nenhuma análise documental isolada “atende 100% da lei”.** A RTC envolve LC 214/2025, regulamentações, NTs da NFS-e, XSD, piloto/produção restrita e evolução de anexos (ex.: correlações NBS/classificação). O código e esta revisão são **instrumentos de adequação contínua**, não certificado definitivo.

## O que costuma ser ponto cego

1. **Confundir documento fiscal com apuração integral** — Destaque IBS/CBS na NFS-e **não substitui** sozinho todas as obrigações de escrituração, DCTF, EFD etc.
2. **ISSQN municipal** — Convive com regras locais e cronogramas próprios; **não** resumir como “acabou em data única” sem olhar município e NT vigente.
3. **Benefícios, retenções, ZFM/ALC, não incidência** — Exigem **classificação** (`cIndOp`, NBS, CST) e tabelas versionadas; anexos ainda evoluem.
4. **Arredondamento e tolerância** — NT 007 trata tema explicitamente; implementação genérica “2 casas” pode divergir do leiaute.
5. **Multi-UF e tomador fora do município** — Regras de incidência e indicadores mudam por fato concreto.
6. **Homologação vs produção** — Schema e obrigatoriedade de campos podem diferir por ambiente/data de corte.
7. **Crédito e compensação** — Fase inicial pode ser **declaratória**; crédito utilizável segue calendário próprio do IBS/CBS.
8. **Serviços novos formalizados por NFS-e** — NTs listam fatos geradores que antes não passavam por NF; impacto de catálogo e códigos.

## Padrões IBS/CBS (nível arquitetura, não substituto legal)

- **Isolar** alíquota vigente por **tenant + período**.
- **Versionar** política fiscal e **persistir trilha** por nota.
- **Validar** XML contra XSD da NT aplicável antes de considerar “pronto”.
- **Não somar** IBS/CBS ao total sem regra explícita do produto/leiaute.

## Relação com o motor no repositório

- `resolveFiscalEngineMode` = **Factory** de modo (legado vs RTC declarativo).
- `SafeFiscalEngine` = fallback operacional sem travar emissão.
- Estratégias = **Strategy** por regime.
