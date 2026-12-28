"use strict";

const { sendJson, sendError, parseJsonBody } = require("../http");
const { verifyPassword, signJwt, authenticateRequest, createRateLimiter } = require("../security");

const limiters = new WeakMap();

function getLoginLimiter(config) {
  let limiter = limiters.get(config);
  if (!limiter) {
    limiter = createRateLimiter({
      windowMs: config.loginRateWindowMs,
      maxRequests: config.loginRateMax
    });
    limiters.set(config, limiter);
  }
  return limiter;
}

async function handleAuthRoutes(req, res, urlObj, db, config) {
  const pathname = urlObj.pathname;

  if (req.method === "POST" && pathname === "/api/auth/login") {
    const clientIp = (req.socket && req.socket.remoteAddress) || "local";
    const rate = getLoginLimiter(config)(clientIp);
    if (!rate.allowed) {
      res.setHeader("Retry-After", String(rate.retryAfterSeconds));
      sendError(req, res, config, 429, "Too many sign-in attempts. Try again later.");
      return true;
    }

    const body = await parseJsonBody(req);
    const username = typeof body.username === "string" ? body.username.trim() : "";
    const password = typeof body.password === "string" ? body.password : "";
    if (!username || username.length > 120 || !password || password.length > 128) {
      sendError(req, res, config, 400, "Valid username and password are required");
      return true;
    }

    const user = db.prepare(
      "SELECT id, username, full_name, email, password_hash, role, active FROM users WHERE username = ? OR email = ?"
    ).get(username, username);

    if (!user || !user.active || !verifyPassword(password, user.password_hash)) {
      sendError(req, res, config, 401, "Invalid credentials");
      return true;
    }

    const assignments = db.prepare(
      "SELECT class_name, section FROM teacher_class_assignments WHERE teacher_user_id = ?"
    ).all(user.id);

    const token = signJwt(
      { sub: String(user.id), role: user.role },
      config.jwtSecret,
      config.jwtTtlSeconds
    );

    sendJson(
      req,
      res,
      config,
      200,
      {
        token,
        expiresIn: config.jwtTtlSeconds,
        user: {
          id: user.id,
          username: user.username,
          fullName: user.full_name,
          email: user.email,
          role: user.role,
          assignedClasses: assignments.map((a) => ({ className: a.class_name, section: a.section }))
        }
      },
      { cacheControl: "no-store" }
    );
    return true;
  }

  if (req.method === "GET" && pathname === "/api/auth/me") {
    const user = authenticateRequest(req, db, config);
    if (!user) {
      sendError(req, res, config, 401, "Authentication required");
      return true;
    }
    sendJson(req, res, config, 200, { user }, { cacheControl: "no-store" });
    return true;
  }

  return false;
}

module.exports = {
  handleAuthRoutes
};
