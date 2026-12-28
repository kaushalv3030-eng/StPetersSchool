"use strict";

const crypto = require("crypto");

function hashPassword(password) {
  if (typeof password !== "string" || password.length < 8) {
    throw new Error("Password must be at least 8 characters");
  }
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return "scrypt$" + salt + "$" + hash;
}

function verifyPassword(password, storedHash) {
  if (typeof password !== "string" || typeof storedHash !== "string") {
    return false;
  }
  const parts = storedHash.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") {
    return false;
  }
  const salt = parts[1];
  const expectedHex = parts[2];
  const derived = crypto.scryptSync(password, salt, 64);
  const expected = Buffer.from(expectedHex, "hex");
  if (derived.length !== expected.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, expected);
}

function toBase64Url(input) {
  return Buffer.from(input)
    .toString("base64")
    .replace(/=/g, "")
    .replace(/\+/g, "-")
    .replace(/\//g, "_");
}

function fromBase64Url(input) {
  const padded = input.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((input.length + 3) % 4);
  return Buffer.from(padded, "base64").toString("utf8");
}

function signJwt(payload, secret, ttlSeconds) {
  const now = Math.floor(Date.now() / 1000);
  const header = toBase64Url(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = toBase64Url(JSON.stringify(Object.assign({}, payload, { iat: now, exp: now + ttlSeconds })));
  const signature = toBase64Url(crypto.createHmac("sha256", secret).update(header + "." + body).digest());
  return header + "." + body + "." + signature;
}

function verifyJwt(token, secret) {
  if (typeof token !== "string") {
    return null;
  }
  const parts = token.split(".");
  if (parts.length !== 3) {
    return null;
  }
  const [header, body, sig] = parts;
  const expectedSig = toBase64Url(crypto.createHmac("sha256", secret).update(header + "." + body).digest());
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const claims = JSON.parse(fromBase64Url(body));
    if (!claims || typeof claims.exp !== "number" || Math.floor(Date.now() / 1000) >= claims.exp) {
      return null;
    }
    return claims;
  } catch (_err) {
    return null;
  }
}

function authenticateRequest(req, db, config) {
  const authHeader = String(req.headers.authorization || "");
  if (!authHeader.startsWith("Bearer ")) {
    return null;
  }
  const token = authHeader.slice(7).trim();
  const claims = verifyJwt(token, config.jwtSecret);
  if (!claims || !claims.sub) {
    return null;
  }
  const user = db.prepare(
    "SELECT id, username, full_name, email, role, active FROM users WHERE id = ? AND active = 1"
  ).get(Number(claims.sub));
  if (!user) {
    return null;
  }
  const assignments = db.prepare(
    "SELECT class_name, section FROM teacher_class_assignments WHERE teacher_user_id = ?"
  ).all(user.id);
  return {
    id: user.id,
    username: user.username,
    fullName: user.full_name,
    email: user.email,
    role: user.role,
    assignedClasses: assignments.map((a) => ({ className: a.class_name, section: a.section }))
  };
}

function hasRole(user, allowedRoles) {
  return Boolean(user && allowedRoles.indexOf(user.role) !== -1);
}

function canTeacherAccessClass(user, className, section) {
  if (!user) {
    return false;
  }
  if (user.role === "ADMIN") {
    return true;
  }
  if (user.role !== "TEACHER") {
    return false;
  }
  return user.assignedClasses.some(
    (a) => a.className === className && (!section || a.section === section)
  );
}

function createRateLimiter(options) {
  const windowMs = (options && options.windowMs) || 15 * 60 * 1000;
  const maxRequests = (options && options.maxRequests) || 10;
  const buckets = new Map();

  return function checkLimit(key) {
    const now = Date.now();
    const bucketKey = String(key || "unknown");
    const entry = buckets.get(bucketKey);
    if (!entry || now >= entry.resetAt) {
      buckets.set(bucketKey, { count: 1, resetAt: now + windowMs });
      if (buckets.size > 5000) {
        for (const [k, v] of buckets.entries()) {
          if (now >= v.resetAt) buckets.delete(k);
        }
      }
      return { allowed: true, retryAfterSeconds: 0 };
    }
    if (entry.count >= maxRequests) {
      return {
        allowed: false,
        retryAfterSeconds: Math.max(1, Math.ceil((entry.resetAt - now) / 1000))
      };
    }
    entry.count += 1;
    return { allowed: true, retryAfterSeconds: 0 };
  };
}

module.exports = {
  hashPassword,
  verifyPassword,
  signJwt,
  verifyJwt,
  authenticateRequest,
  hasRole,
  canTeacherAccessClass,
  createRateLimiter
};
