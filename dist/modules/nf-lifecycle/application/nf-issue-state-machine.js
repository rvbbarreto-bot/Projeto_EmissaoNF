"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.assertNfTransition = assertNfTransition;
exports.assertQueueTransition = assertQueueTransition;
/** Transições explícitas permitidas (caminho feliz + invalidação pós-confirmar + cancel/terminal). */
const FROM = {
    DRAFT: ["VALIDATION_ERROR", "PENDING_CLIENT_CONFIRMATION", "CANCELLED"],
    VALIDATION_ERROR: ["DRAFT", "PENDING_CLIENT_CONFIRMATION", "CANCELLED"],
    PENDING_CLIENT_CONFIRMATION: ["VALIDATION_ERROR", "CLIENT_CONFIRMED", "CANCELLED"],
    CLIENT_CONFIRMED: ["PENDING_FISCAL_REVIEW", "PENDING_CLIENT_CONFIRMATION", "CANCELLED"],
    PENDING_FISCAL_REVIEW: ["APPROVED_FOR_ISSUE", "CANCELLED"],
    APPROVED_FOR_ISSUE: ["QUEUED_FOR_ISSUE", "CANCELLED"],
    QUEUED_FOR_ISSUE: ["PROCESSING", "CANCELLED"],
    PROCESSING: ["ISSUED", "REJECTED", "FAILED", "CANCELLED"],
    ISSUED: ["CANCEL_REQUESTED"],
    REJECTED: ["DRAFT", "VALIDATION_ERROR", "CANCELLED"],
    FAILED: ["DRAFT", "VALIDATION_ERROR", "CANCELLED"],
    CANCEL_REQUESTED: ["CANCELLED"],
    CANCELLED: []
};
const QUEUE_FROM = {
    PENDING: ["LOCKED", "PROCESSING", "DEAD_LETTER"],
    LOCKED: ["PENDING", "PROCESSING"],
    PROCESSING: ["DONE", "FAILED", "RETRY_SCHEDULED", "PENDING", "DEAD_LETTER"],
    RETRY_SCHEDULED: ["PENDING", "DEAD_LETTER"],
    DONE: [],
    FAILED: ["RETRY_SCHEDULED", "DEAD_LETTER", "PENDING"],
    DEAD_LETTER: []
};
function assertNfTransition(from, to) {
    const set = FROM[from];
    if (!set.includes(to)) {
        throw new Error(`nf_lifecycle_invalid_transition: ${from} -> ${to}`);
    }
}
function assertQueueTransition(from, to) {
    const set = QUEUE_FROM[from];
    if (!set.includes(to)) {
        throw new Error(`nf_queue_invalid_transition: ${from} -> ${to}`);
    }
}
