"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.onlyDigits = onlyDigits;
exports.isValidBrDocumentoDigits = isValidBrDocumentoDigits;
exports.parsePortalClienteCreateBody = parsePortalClienteCreateBody;
exports.parsePortalClientePatchBody = parsePortalClientePatchBody;
const br_cpf_cnpj_1 = require("./br-cpf-cnpj");
function onlyDigits(value) {
    return value.replace(/\D/g, "");
}
function isValidBrDocumentoDigits(digits) {
    if (digits.length === 11 || digits.length === 14) {
        return /^\d+$/.test(digits);
    }
    return false;
}
function isPlausibleEmail(value) {
    const v = value.trim();
    if (v.length < 3 || v.length > 254) {
        return false;
    }
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}
function parsePortalClienteCreateBody(body) {
    const issues = [];
    if (!body || typeof body !== "object") {
        return { ok: false, issues: [{ path: "body", message: "JSON objeto obrigatorio." }] };
    }
    const b = body;
    const rawDoc = typeof b.documento === "string" ? onlyDigits(b.documento) : "";
    if (!isValidBrDocumentoDigits(rawDoc)) {
        issues.push({
            path: "documento",
            message: "Informe CPF (11 digitos) ou CNPJ (14 digitos), com ou sem formatacao."
        });
    }
    else if (!(0, br_cpf_cnpj_1.isValidBrTaxIdDigits)(rawDoc)) {
        issues.push({
            path: "documento",
            message: "CPF ou CNPJ invalido (digitos verificadores)."
        });
    }
    const nomeRaw = typeof b.nome === "string" ? b.nome.trim() : "";
    if (nomeRaw.length < 1 || nomeRaw.length > 300) {
        issues.push({ path: "nome", message: "Nome obrigatorio (1 a 300 caracteres)." });
    }
    let email = null;
    if (b.email !== undefined && b.email !== null) {
        if (typeof b.email !== "string") {
            issues.push({ path: "email", message: "Email deve ser texto." });
        }
        else {
            const e = b.email.trim();
            if (e.length > 0) {
                if (!isPlausibleEmail(e)) {
                    issues.push({ path: "email", message: "Email invalido." });
                }
                else {
                    email = e;
                }
            }
        }
    }
    let whatsappOptIn = false;
    if (b.whatsapp_opt_in !== undefined && b.whatsapp_opt_in !== null) {
        if (typeof b.whatsapp_opt_in === "boolean") {
            whatsappOptIn = b.whatsapp_opt_in;
        }
        else {
            issues.push({ path: "whatsapp_opt_in", message: "whatsapp_opt_in deve ser boolean." });
        }
    }
    if (issues.length > 0) {
        return { ok: false, issues };
    }
    return {
        ok: true,
        value: {
            documento: rawDoc,
            nome: nomeRaw,
            email,
            whatsappOptIn
        }
    };
}
function parsePortalClientePatchBody(body) {
    const issues = [];
    if (!body || typeof body !== "object") {
        return { ok: false, issues: [{ path: "body", message: "JSON objeto obrigatorio." }] };
    }
    const b = body;
    const patch = {};
    if (b.nome !== undefined) {
        if (typeof b.nome !== "string") {
            issues.push({ path: "nome", message: "nome deve ser texto." });
        }
        else {
            const nomeRaw = b.nome.trim();
            if (nomeRaw.length < 1 || nomeRaw.length > 300) {
                issues.push({ path: "nome", message: "Nome deve ter 1 a 300 caracteres." });
            }
            else {
                patch.nome = nomeRaw;
            }
        }
    }
    if (b.email !== undefined) {
        if (b.email === null) {
            patch.email = null;
        }
        else if (typeof b.email !== "string") {
            issues.push({ path: "email", message: "Email deve ser texto ou null." });
        }
        else {
            const e = b.email.trim();
            if (e.length === 0) {
                patch.email = null;
            }
            else if (!isPlausibleEmail(e)) {
                issues.push({ path: "email", message: "Email invalido." });
            }
            else {
                patch.email = e;
            }
        }
    }
    if (b.whatsapp_opt_in !== undefined && b.whatsapp_opt_in !== null) {
        if (typeof b.whatsapp_opt_in !== "boolean") {
            issues.push({ path: "whatsapp_opt_in", message: "whatsapp_opt_in deve ser boolean." });
        }
        else {
            patch.whatsappOptIn = b.whatsapp_opt_in;
        }
    }
    if (issues.length > 0) {
        return { ok: false, issues };
    }
    if (patch.nome === undefined && patch.email === undefined && patch.whatsappOptIn === undefined) {
        return {
            ok: false,
            issues: [{ path: "body", message: "Informe ao menos um campo: nome, email ou whatsapp_opt_in." }]
        };
    }
    return { ok: true, value: patch };
}
