import type { NfIssueStatus, NfQueueStatus } from "../domain/nf-issue-types";

/** Transições explícitas permitidas (caminho feliz + invalidação pós-confirmar + cancel/terminal). */
const FROM: Record<NfIssueStatus, NfIssueStatus[]> = {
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

const QUEUE_FROM: Record<NfQueueStatus, NfQueueStatus[]> = {
  PENDING: ["LOCKED", "PROCESSING", "DEAD_LETTER"],
  LOCKED: ["PENDING", "PROCESSING"],
  PROCESSING: ["DONE", "FAILED", "RETRY_SCHEDULED", "PENDING", "DEAD_LETTER"],
  RETRY_SCHEDULED: ["PENDING", "DEAD_LETTER"],
  DONE: [],
  FAILED: ["RETRY_SCHEDULED", "DEAD_LETTER", "PENDING"],
  DEAD_LETTER: []
};

export function assertNfTransition(from: NfIssueStatus, to: NfIssueStatus): void {
  const set = FROM[from];
  if (!set.includes(to)) {
    throw new Error(`nf_lifecycle_invalid_transition: ${from} -> ${to}`);
  }
}

export function assertQueueTransition(from: NfQueueStatus, to: NfQueueStatus): void {
  const set = QUEUE_FROM[from];
  if (!set.includes(to)) {
    throw new Error(`nf_queue_invalid_transition: ${from} -> ${to}`);
  }
}
