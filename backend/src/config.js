"use strict";

const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

const BACKEND_ROOT = path.resolve(__dirname, "..");

function loadDotEnv(envPath) {
  if (!fs.existsSync(envPath)) {
    return;
  }
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith("#")) {
      continue;
    }
    const eqIdx = trimmed.indexOf("=");
    if (eqIdx <= 0) {
      continue;
    }
    const key = trimmed.slice(0, eqIdx).trim();
    let val = trimmed.slice(eqIdx + 1).trim();
    if ((val.startsWith("\"") && val.endsWith("\"")) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!Object.prototype.hasOwnProperty.call(process.env, key)) {
      process.env[key] = val;
    }
  }
}

loadDotEnv(path.join(BACKEND_ROOT, ".env"));

function createConfig(overrides) {
  const opts = overrides || {};
  const nodeEnv = opts.nodeEnv || process.env.NODE_ENV || "development";
  let jwtSecret = opts.jwtSecret || process.env.JWT_SECRET || "";
  if (!jwtSecret || jwtSecret.startsWith("CHANGE_ME")) {
    if (nodeEnv === "production") {
      throw new Error("JWT_SECRET must be set to a strong secret in production.");
    }
    jwtSecret = crypto.randomBytes(32).toString("hex");
  }

  const rawCors = opts.corsOrigin || process.env.CORS_ORIGIN || "http://127.0.0.1:8000,http://localhost:8000";
  const corsOrigins = rawCors
    .split(",")
    .map((s) => s.trim())
    .filter((s) => s && s !== "*");

  return {
    nodeEnv,
    host: opts.host || process.env.HOST || "127.0.0.1",
    port: Number(opts.port !== undefined ? opts.port : process.env.PORT || 4000),
    corsOrigins,
    jwtSecret,
    jwtTtlSeconds: Number(opts.jwtTtlSeconds || process.env.JWT_TTL_SECONDS || 28800),
    loginRateWindowMs: Number(opts.loginRateWindowMs || process.env.LOGIN_RATE_WINDOW_MS || 15 * 60 * 1000),
    loginRateMax: Number(opts.loginRateMax || process.env.LOGIN_RATE_MAX || 10),
    sqlitePath: opts.sqlitePath || path.resolve(BACKEND_ROOT, process.env.SQLITE_PATH || "./data/school-portal.sqlite"),
    backupDir: opts.backupDir || path.resolve(BACKEND_ROOT, process.env.BACKUP_DIR || "./backups"),
    backupRetentionDays: Number(process.env.BACKUP_RETENTION_DAYS || 30),
    databaseUrl: opts.databaseUrl || process.env.DATABASE_URL || ""
  };
}

module.exports = {
  BACKEND_ROOT,
  createConfig
};
