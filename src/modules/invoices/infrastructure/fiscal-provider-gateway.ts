export type ProviderIssueInvoiceInput = {
  ref: string;
  payload: unknown;
  environment: "homologation" | "production";
};

export type ProviderIssueInvoiceResult = {
  providerRef: string;
  statusCode: number;
  responseBody: unknown;
};

export interface FiscalProviderGateway {
  issueInvoice(input: ProviderIssueInvoiceInput): Promise<ProviderIssueInvoiceResult>;
  getInvoiceStatus(providerRef: string): Promise<unknown>;
  cancelInvoice(providerRef: string): Promise<unknown>;
  downloadXml(providerRef: string): Promise<string>;
  downloadPdf(providerRef: string): Promise<string>;
}
