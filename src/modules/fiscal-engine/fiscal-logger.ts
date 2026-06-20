/**
 * Logger injetável — em produção, enviar para observabilidade (estruturado).
 */
export type FiscalStructuredLogger = {
  warn: (event: string, payload: Record<string, unknown>) => void;
  error: (event: string, payload: Record<string, unknown>) => void;
};

export const consoleFiscalLogger: FiscalStructuredLogger = {
  warn: (event, payload) => {
    // eslint-disable-next-line no-console
    console.warn(`[FISCAL] ${event}`, JSON.stringify(payload));
  },
  error: (event, payload) => {
    // eslint-disable-next-line no-console
    console.error(`[FISCAL] ${event}`, JSON.stringify(payload));
  }
};

export const noopFiscalLogger: FiscalStructuredLogger = {
  warn: () => {},
  error: () => {}
};
