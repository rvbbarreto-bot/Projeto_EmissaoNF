"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.buildOpenApiDocument = buildOpenApiDocument;
/**
 * OpenAPI 3.0 mínimo (Épico E.5 — documentação pública versionada).
 * Evoluir com gerador ou mais rotas à medida que `/v1` crescer.
 */
function buildOpenApiDocument() {
    return {
        openapi: "3.0.3",
        info: {
            title: "SaaS Core — automação cobrança / governança NF",
            version: "1.0.0",
            description: "API multi-tenant. Rotas internas (`/internal/*`) não constam aqui; usar documentação interna. Rate limiting: aplicar em gateway (recomendado); ver aviso em paths sensíveis."
        },
        servers: [{ url: "/", description: "Raiz do serviço (health); rotas versionadas em /v1" }],
        paths: {
            "/health": {
                get: {
                    summary: "Health check público",
                    responses: {
                        "200": {
                            description: "OK",
                            content: {
                                "application/json": {
                                    schema: {
                                        type: "object",
                                        properties: {
                                            status: { type: "string", example: "ok" },
                                            service: { type: "string" }
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            },
            "/v1/openapi.json": {
                get: {
                    summary: "Especificação OpenAPI 3 (esta documentação)",
                    responses: { "200": { description: "application/json" } }
                }
            },
            "/v1/auth/token/mock": {
                post: {
                    summary: "Token JWT mock (apenas fora de production)",
                    parameters: [
                        { name: "x-tenant-id", in: "header", required: true, schema: { type: "string" } }
                    ],
                    responses: {
                        "200": { description: "access_token" },
                        "404": { description: "Em production" },
                        "429": { $ref: "#/components/responses/RateLimitExceeded" }
                    }
                }
            },
            "/v1/invoices": {
                post: {
                    summary: "Criar solicitacao de emissao fiscal",
                    security: [{ bearerAuth: [] }],
                    parameters: [
                        { name: "x-tenant-id", in: "header", required: true, schema: { type: "string" } },
                        { name: "Idempotency-Key", in: "header", required: true, schema: { type: "string" } }
                    ],
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: { $ref: "#/components/schemas/InvoiceCreateRequest" }
                            }
                        }
                    },
                    responses: {
                        "201": {
                            description: "Solicitacao criada",
                            content: {
                                "application/json": {
                                    schema: { $ref: "#/components/schemas/InvoiceCreateResponse" }
                                }
                            }
                        },
                        "200": {
                            description: "Replay idempotente",
                            content: {
                                "application/json": {
                                    schema: { $ref: "#/components/schemas/InvoiceCreateResponse" }
                                }
                            }
                        },
                        "422": { description: "Erro de validacao" },
                        "429": { $ref: "#/components/responses/RateLimitExceeded" }
                    }
                }
            },
            "/v1/invoices/{invoiceId}/validate": {
                post: {
                    summary: "Validacao tecnica do payload + pedido de confirmacao (nao confirma cliente nem aprova fiscal)",
                    security: [{ bearerAuth: [] }],
                    parameters: [
                        { name: "x-tenant-id", in: "header", required: true, schema: { type: "string" } },
                        { name: "invoiceId", in: "path", required: true, schema: { type: "string", format: "uuid" } }
                    ],
                    responses: {
                        "200": {
                            description: "Resultado da validacao",
                            content: {
                                "application/json": {
                                    schema: { $ref: "#/components/schemas/InvoiceValidateResponse" }
                                }
                            }
                        },
                        "404": { description: "Invoice nao encontrada" },
                        "429": { $ref: "#/components/responses/RateLimitExceeded" }
                    }
                }
            },
            "/v1/invoices/{invoiceId}/confirm": {
                post: {
                    summary: "Confirmacao explicita do cliente (texto obrigatorio)",
                    security: [{ bearerAuth: [] }],
                    parameters: [
                        { name: "x-tenant-id", in: "header", required: true, schema: { type: "string" } },
                        { name: "invoiceId", in: "path", required: true, schema: { type: "string", format: "uuid" } }
                    ],
                    requestBody: {
                        required: true,
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    required: ["confirmation_text"],
                                    properties: { confirmation_text: { type: "string", minLength: 1 } }
                                }
                            }
                        }
                    },
                    responses: {
                        "200": { description: "Cliente confirmou — prosseguir para revisao fiscal" },
                        "409": { description: "Estado da NF incompativel" },
                        "422": { description: "Payload invalido" },
                        "429": { $ref: "#/components/responses/RateLimitExceeded" }
                    }
                }
            },
            "/v1/invoices/{invoiceId}/submit-fiscal-review": {
                post: {
                    summary: "Envia NF para fila de revisao fiscal (nao aprova)",
                    security: [{ bearerAuth: [] }],
                    parameters: [
                        { name: "x-tenant-id", in: "header", required: true, schema: { type: "string" } },
                        { name: "invoiceId", in: "path", required: true, schema: { type: "string", format: "uuid" } }
                    ],
                    responses: {
                        "200": { description: "Em revisao fiscal" },
                        "409": { description: "Transicao invalida" },
                        "429": { $ref: "#/components/responses/RateLimitExceeded" }
                    }
                }
            },
            "/v1/invoices/{invoiceId}/fiscal-approve": {
                post: {
                    summary: "Aprovacao fiscal manual (perfil fiscal_approver, owner ou admin)",
                    security: [{ bearerAuth: [] }],
                    parameters: [
                        { name: "x-tenant-id", in: "header", required: true, schema: { type: "string" } },
                        { name: "invoiceId", in: "path", required: true, schema: { type: "string", format: "uuid" } }
                    ],
                    requestBody: {
                        content: {
                            "application/json": {
                                schema: {
                                    type: "object",
                                    properties: {
                                        comments: { type: "string" },
                                        fiscal_rule_version: { type: "integer", minimum: 1 }
                                    }
                                }
                            }
                        }
                    },
                    responses: {
                        "200": { description: "Aprovada para emissao" },
                        "403": { description: "Sem perfil fiscal" },
                        "409": { description: "Transicao invalida" },
                        "429": { $ref: "#/components/responses/RateLimitExceeded" }
                    }
                }
            },
            "/v1/invoices/{invoiceId}/send": {
                post: {
                    summary: "Enviar emissao para provedor fiscal",
                    security: [{ bearerAuth: [] }],
                    parameters: [
                        { name: "x-tenant-id", in: "header", required: true, schema: { type: "string" } },
                        { name: "invoiceId", in: "path", required: true, schema: { type: "string", format: "uuid" } }
                    ],
                    responses: {
                        "202": {
                            description: "Enfileirada/enviada para processamento",
                            content: {
                                "application/json": {
                                    schema: { $ref: "#/components/schemas/InvoiceSendResponse" }
                                }
                            }
                        },
                        "404": { description: "Invoice nao encontrada" },
                        "429": { $ref: "#/components/responses/RateLimitExceeded" }
                    }
                }
            }
        },
        components: {
            securitySchemes: {
                bearerAuth: {
                    type: "http",
                    scheme: "bearer",
                    bearerFormat: "JWT"
                }
            },
            responses: {
                RateLimitExceeded: {
                    description: "Muitas requisições em curto período",
                    content: {
                        "application/json": {
                            schema: {
                                type: "object",
                                properties: {
                                    error: { type: "string", example: "rate_limit_exceeded" },
                                    message: { type: "string" }
                                }
                            }
                        }
                    }
                }
            },
            schemas: {
                InvoiceCreateRequest: {
                    type: "object",
                    required: ["company_id", "cnpj_emitente", "document_type", "environment", "template_version_id", "customer", "items"],
                    properties: {
                        company_id: { type: "string", format: "uuid" },
                        cnpj_emitente: { type: "string", example: "12345678000195" },
                        document_type: { type: "string", enum: ["NFSE", "NFE", "NFCE"] },
                        environment: { type: "string", enum: ["homologation", "production"] },
                        template_version_id: { type: "string", format: "uuid" },
                        customer: {
                            type: "object",
                            required: ["name", "document", "email"],
                            properties: {
                                name: { type: "string" },
                                document: { type: "string" },
                                email: { type: "string", format: "email" },
                                address: { type: "object", additionalProperties: true }
                            }
                        },
                        items: {
                            type: "array",
                            items: {
                                type: "object",
                                required: ["description", "quantity", "unit_value", "service_code"],
                                properties: {
                                    description: { type: "string" },
                                    quantity: { type: "number" },
                                    unit_value: { type: "number" },
                                    service_code: { type: "string" }
                                }
                            }
                        },
                        additional_info: { type: "string" }
                    }
                },
                InvoiceCreateResponse: {
                    type: "object",
                    properties: {
                        invoice_id: { type: "string", format: "uuid" },
                        status: { type: "string", enum: ["DRAFT", "VALIDATING", "BLOCKED", "READY_TO_SEND", "SENT", "PROCESSING", "AUTHORIZED", "REJECTED", "CANCEL_REQUESTED", "CANCELED", "TECHNICAL_ERROR"] }
                    }
                },
                InvoiceValidateResponse: {
                    type: "object",
                    properties: {
                        status: {
                            type: "string",
                            enum: ["PENDING_CLIENT_CONFIRMATION", "BLOCKED"]
                        },
                        errors: {
                            type: "array",
                            items: {
                                type: "object",
                                properties: {
                                    code: { type: "string" },
                                    message: { type: "string" },
                                    severity: { type: "string", enum: ["blocking", "warning"] }
                                }
                            }
                        },
                        warnings: { type: "array", items: { type: "object", additionalProperties: true } }
                    }
                },
                InvoiceSendResponse: {
                    type: "object",
                    properties: {
                        status: { type: "string", enum: ["SENT", "PROCESSING", "AUTHORIZED", "TECHNICAL_ERROR"] },
                        provider_ref: { type: "string" },
                        emission_simulated: {
                            type: "boolean",
                            description: "true quando gateway Focus em modo mock (nao e emissao real)"
                        }
                    }
                }
            }
        }
    };
}
