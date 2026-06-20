# Base de conhecimento — erros Focus (H.2 stub)

| Código / sintoma | Causa provável | Acção sugerida |
|------------------|----------------|----------------|
| Rejeição municipal código serviço | LC116 / municipal | Contador valida código e município. |
| Certificado / credencial | Focus token expirado | Renovar credencial no Focus; verificar CNPJ vinculado. |
| Timeout / 5xx Focus | Indisponibilidade provedor | Retentar com backoff; escalar ao Focus se persistente. |

**Próximo passo:** CS alimenta com erros reais dos pilotos; ligar a `correlation_id` nos logs internos.
