"use strict";

const zlib = require("zlib");

const MAX_BODY_BYTES = 64 * 1024;

function applySecurityHeaders(req, res, config, extraHeaders) {
  const origin = req.headers.origin;
  if (origin && Array.isArray(config.corsOrigins) && config.corsOrigins.indexOf(origin) !== -1) {
    res.setHeader("Access-Control-Allow-Origin", origin);
  }
  res.setHeader("Vary", "Origin, Accept-Encoding");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, PATCH, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (config.nodeEnv === "production" || req.headers["x-forwarded-proto"] === "https") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=(), payment=(), usb=()");
  res.setHeader("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none'");
  if (extraHeaders) {
    for (const [k, v] of Object.entries(extraHeaders)) {
      res.setHeader(k, v);
    }
  }
}

function sendJson(req, res, config, statusCode, payload, options) {
  const opts = options || {};
  const cacheControl = opts.cacheControl || "no-store";
  applySecurityHeaders(req, res, config, {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": cacheControl
  });

  const rawBuffer = Buffer.from(JSON.stringify(payload), "utf8");
  const acceptEncoding = String(req.headers["accept-encoding"] || "").toLowerCase();

  let bodyBuffer = rawBuffer;
  if (acceptEncoding.indexOf("br") !== -1) {
    bodyBuffer = zlib.brotliCompressSync(rawBuffer);
    res.setHeader("Content-Encoding", "br");
  } else if (acceptEncoding.indexOf("gzip") !== -1) {
    bodyBuffer = zlib.gzipSync(rawBuffer);
    res.setHeader("Content-Encoding", "gzip");
  }

  res.writeHead(statusCode);
  res.end(bodyBuffer);
}

function sendError(req, res, config, statusCode, message, cacheControl) {
  sendJson(req, res, config, statusCode, { error: message }, { cacheControl: cacheControl || "no-store" });
}

function parseJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        const err = new Error("Payload too large");
        err.statusCode = 413;
        reject(err);
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (chunks.length === 0) {
        resolve({});
        return;
      }
      try {
        const parsed = JSON.parse(Buffer.concat(chunks).toString("utf8"));
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
          const err = new Error("JSON object body required");
          err.statusCode = 400;
          reject(err);
          return;
        }
        resolve(parsed);
      } catch (_err) {
        const err = new Error("Invalid JSON payload");
        err.statusCode = 400;
        reject(err);
      }
    });
    req.on("error", reject);
  });
}

function parsePagination(searchParams) {
  const rawPage = parseInt(searchParams.get("page") || "1", 10);
  const rawLimit = parseInt(searchParams.get("limit") || "20", 10);
  const page = Number.isFinite(rawPage) && rawPage >= 1 ? rawPage : 1;
  const limit = Number.isFinite(rawLimit) && rawLimit >= 1 ? Math.min(rawLimit, 50) : 20;
  return {
    page,
    limit,
    offset: (page - 1) * limit
  };
}

function projectFields(rows, fieldsParam, allowedFields) {
  const allowedSet = new Set(allowedFields);
  let selected = allowedFields;
  if (typeof fieldsParam === "string" && fieldsParam.trim()) {
    const requested = fieldsParam
      .split(",")
      .map((s) => s.trim())
      .filter((s) => allowedSet.has(s));
    if (requested.length > 0) {
      selected = requested;
    }
  }
  return rows.map((row) => {
    const dto = {};
    for (const key of selected) {
      if (Object.prototype.hasOwnProperty.call(row, key)) {
        dto[key] = row[key];
      }
    }
    return dto;
  });
}

module.exports = {
  applySecurityHeaders,
  sendJson,
  sendError,
  parseJsonBody,
  parsePagination,
  projectFields
};
