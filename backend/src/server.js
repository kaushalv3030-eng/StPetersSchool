"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { createConfig } = require("./config");
const { initDatabase } = require("./db");
const { applySecurityHeaders, sendError } = require("./http");
const { handlePublicRoutes } = require("./routes/public");
const { handleAuthRoutes } = require("./routes/auth");
const { handleStaffRoutes } = require("./routes/staff");

const FRONTEND_DIR = path.resolve(__dirname, "..", "..");
const BLOCKED_PREFIXES = [
  path.resolve(FRONTEND_DIR, "backend") + path.sep,
  path.resolve(FRONTEND_DIR, ".git") + path.sep,
  path.resolve(FRONTEND_DIR, "scripts") + path.sep
];

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".png": "image/png",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".webm": "video/webm",
  ".ico": "image/x-icon"
};

function serveFrontendAsset(req, res, urlObj) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    return false;
  }

  if (urlObj.pathname.startsWith("/api/")) {
    return false;
  }

  const relPath = urlObj.pathname === "/" ? "index.html" : decodeURIComponent(urlObj.pathname).replace(/^\/+/, "");
  const filePath = path.resolve(FRONTEND_DIR, relPath);

  if (
    !filePath.startsWith(FRONTEND_DIR + path.sep) ||
    BLOCKED_PREFIXES.some((prefix) => filePath.startsWith(prefix)) ||
    path.basename(filePath).startsWith(".")
  ) {
    return false;
  }

  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      return false;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const totalSize = stat.size;
    const rangeHeader = req.headers.range;

    // Support byte-range streaming for school-highlight.mp4
    if (rangeHeader && typeof rangeHeader === "string" && rangeHeader.startsWith("bytes=")) {
      const parts = rangeHeader.replace(/bytes=/, "").split("-");
      const start = parseInt(parts[0], 10);
      const end = parts[1] ? Math.min(parseInt(parts[1], 10), totalSize - 1) : totalSize - 1;

      if (!Number.isNaN(start) && !Number.isNaN(end) && start >= 0 && start <= end && end < totalSize) {
        res.writeHead(206, {
          "Content-Range": "bytes " + start + "-" + end + "/" + totalSize,
          "Accept-Ranges": "bytes",
          "Content-Length": end - start + 1,
          "Content-Type": contentType,
          "X-Content-Type-Options": "nosniff"
        });
        if (req.method === "HEAD") {
          res.end();
        } else {
          fs.createReadStream(filePath, { start, end }).pipe(res);
        }
        return true;
      }
    }

    res.writeHead(200, {
      "Accept-Ranges": "bytes",
      "Content-Length": totalSize,
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff"
    });

    if (req.method === "HEAD") {
      res.end();
    } else {
      fs.createReadStream(filePath).pipe(res);
    }
    return true;
  } catch {
    return false;
  }
}

function createAppServer(overrides) {
  const config = createConfig(overrides);
  const db = initDatabase(config, overrides);

  const server = http.createServer(async (req, res) => {
    try {
      if (req.method === "OPTIONS") {
        applySecurityHeaders(req, res, config, { "Cache-Control": "no-store" });
        res.writeHead(204);
        res.end();
        return;
      }

      const urlObj = new URL(req.url || "/", "http://" + (req.headers.host || "127.0.0.1"));
      if (handlePublicRoutes(req, res, urlObj, db, config)) {
        return;
      }
      if (await handleAuthRoutes(req, res, urlObj, db, config)) {
        return;
      }
      if (await handleStaffRoutes(req, res, urlObj, db, config)) {
        return;
      }
      if (serveFrontendAsset(req, res, urlObj)) {
        return;
      }

      sendError(req, res, config, 404, "Endpoint not found");
    } catch (err) {
      const status = Number.isInteger(err && err.statusCode) ? err.statusCode : 500;
      const message = status >= 500 ? "Internal server error" : err.message;
      sendError(req, res, config, status, message);
    }
  });

  return { server, db, config };
}

if (require.main === module) {
  const { server, db, config } = createAppServer();
  server.listen(config.port, config.host, () => {
    console.log("Staff Portal API listening on http://" + config.host + ":" + config.port);
  });
  process.on("SIGINT", () => {
    server.close(() => {
      db.close();
      process.exit(0);
    });
  });
}

module.exports = {
  createAppServer
};
