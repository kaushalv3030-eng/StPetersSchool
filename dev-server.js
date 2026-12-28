"use strict";

const http = require("http");
const fs = require("fs");
const path = require("path");
const { spawn } = require("child_process");

const HOST = "127.0.0.1";
const BASE_PORT = Number(process.env.PORT) || 8000;
const ALLOW_PORT_FALLBACK = !process.env.PORT;
const MAX_PORT_ATTEMPTS = 10;
const ROOT = path.resolve(__dirname);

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

function openInBrowser(url) {
  if (process.env.NO_OPEN === "1") {
    return;
  }
  let cmd;
  let args;
  if (process.platform === "win32") {
    cmd = "cmd";
    args = ["/c", "start", "", url];
  } else if (process.platform === "darwin") {
    cmd = "open";
    args = [url];
  } else {
    cmd = "xdg-open";
    args = [url];
  }
  const child = spawn(cmd, args, { stdio: "ignore", detached: true });
  child.unref();
}

const server = http.createServer((req, res) => {
  const urlPath = (req.url || "/").split("?")[0];
  const relPath = urlPath === "/" ? "index.html" : decodeURIComponent(urlPath).replace(/^\/+/, "");
  const filePath = path.resolve(ROOT, relPath);

  if (filePath !== ROOT && !filePath.startsWith(ROOT + path.sep)) {
    res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Forbidden");
    return;
  }

  fs.stat(filePath, (err, stat) => {
    if (err || !stat.isFile()) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    const contentType = MIME_TYPES[ext] || "application/octet-stream";
    const totalSize = stat.size;
    const rangeHeader = req.headers.range;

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
        fs.createReadStream(filePath, { start, end }).pipe(res);
        return;
      }
    }

    res.writeHead(200, {
      "Accept-Ranges": "bytes",
      "Content-Length": totalSize,
      "Content-Type": contentType,
      "X-Content-Type-Options": "nosniff"
    });
    fs.createReadStream(filePath).pipe(res);
  });
});

let currentPort = BASE_PORT;
let attempts = 0;

server.on("error", (err) => {
  if (err && err.code === "EADDRINUSE" && ALLOW_PORT_FALLBACK && attempts < MAX_PORT_ATTEMPTS) {
    attempts += 1;
    currentPort += 1;
    console.warn("Port " + (currentPort - 1) + " is already in use; trying " + currentPort + "...");
    server.listen(currentPort, HOST);
    return;
  }
  console.error("Failed to start server on " + HOST + ":" + currentPort + " (" + err.message + ")");
  process.exit(1);
});

server.on("listening", () => {
  const addr = server.address();
  const activePort = addr && typeof addr === "object" ? addr.port : currentPort;
  const url = "http://" + HOST + ":" + activePort;
  console.log("School website running at " + url);
  openInBrowser(url);
});

server.listen(currentPort, HOST);
