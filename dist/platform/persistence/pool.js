"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.getPool = getPool;
exports.closePool = closePool;
const pg_1 = require("pg");
let pool = null;
function getPool() {
    if (!pool) {
        const url = process.env.DATABASE_URL?.trim();
        if (!url) {
            throw new Error("DATABASE_URL nao configurado");
        }
        pool = new pg_1.Pool({
            connectionString: url,
            max: Number(process.env.PG_POOL_MAX || 20)
        });
    }
    return pool;
}
async function closePool() {
    if (pool) {
        await pool.end();
        pool = null;
    }
}
