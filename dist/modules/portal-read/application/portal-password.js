"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.hashPortalPassword = hashPortalPassword;
exports.verifyPortalPassword = verifyPortalPassword;
const bcryptjs_1 = __importDefault(require("bcryptjs"));
const BCRYPT_ROUNDS = 12;
async function hashPortalPassword(plain) {
    return bcryptjs_1.default.hash(plain, BCRYPT_ROUNDS);
}
async function verifyPortalPassword(plain, passwordHash) {
    if (!passwordHash || !plain) {
        return false;
    }
    return bcryptjs_1.default.compare(plain, passwordHash);
}
