import type { NfIssueStatus } from "../../nf-lifecycle/domain/nf-issue-types";

export type PublicInvoiceStatus =
  | "DRAFT"
  | "VALIDATING"
  | "BLOCKED"
  | "READY_TO_SEND"
  | "SENT"
  | "PROCESSING"
  | "AUTHORIZED"
  | "REJECTED"
  | "CANCEL_REQUESTED"
  | "CANCELED"
  | "TECHNICAL_ERROR";

export function mapIssueStatusToPublic(status: NfIssueStatus): PublicInvoiceStatus {
  switch (status) {
    case "DRAFT":
      return "DRAFT";
    case "VALIDATION_ERROR":
      return "BLOCKED";
    case "PENDING_CLIENT_CONFIRMATION":
      return "VALIDATING";
    case "CLIENT_CONFIRMED":
    case "PENDING_FISCAL_REVIEW":
      return "VALIDATING";
    case "APPROVED_FOR_ISSUE":
      return "READY_TO_SEND";
    case "QUEUED_FOR_ISSUE":
      return "SENT";
    case "PROCESSING":
      return "PROCESSING";
    case "ISSUED":
      return "AUTHORIZED";
    case "REJECTED":
      return "REJECTED";
    case "FAILED":
      return "TECHNICAL_ERROR";
    case "CANCEL_REQUESTED":
      return "CANCEL_REQUESTED";
    case "CANCELLED":
      return "CANCELED";
    default:
      return "TECHNICAL_ERROR";
  }
}
