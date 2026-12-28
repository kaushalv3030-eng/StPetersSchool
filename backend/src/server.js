"use strict";

const http = require("http");
const { createConfig } = require("./config");
const { initDatabase } = require("./db");
const { applySecurityHeaders, sendError } = require("./http");
const { handlePublicRoutes } = require("./routes/public");
const { handleAuthRoutes } = require("./routes/auth");
const { handleStaffRoutes } = require("./routes/staff");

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
