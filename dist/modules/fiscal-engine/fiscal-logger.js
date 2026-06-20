"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.noopFiscalLogger = exports.consoleFiscalLogger = void 0;
exports.consoleFiscalLogger = {
    warn: (event, payload) => {
        // eslint-disable-next-line no-console
        console.warn(`[FISCAL] ${event}`, JSON.stringify(payload));
    },
    error: (event, payload) => {
        // eslint-disable-next-line no-console
        console.error(`[FISCAL] ${event}`, JSON.stringify(payload));
    }
};
exports.noopFiscalLogger = {
    warn: () => { },
    error: () => { }
};
