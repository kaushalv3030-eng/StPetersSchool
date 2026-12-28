"use strict";

const { describe, it, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const zlib = require("node:zlib");
const { createAppServer } = require("../src/server");

describe("GovtSchool Staff Portal API", () => {
  let server;
  let db;
  let baseUrl;
  let tmpBackupDir;

  before(async () => {
    tmpBackupDir = fs.mkdtempSync(path.join(os.tmpdir(), "school-backup-test-"));
    const app = createAppServer({
      sqlitePath: ":memory:",
      backupDir: tmpBackupDir,
      corsOrigin: "http://127.0.0.1:8000",
      jwtSecret: "test_secret_at_least_32_characters_long_12345"
    });
    server = app.server;
    db = app.db;
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    const addr = server.address();
    baseUrl = "http://127.0.0.1:" + addr.port;
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
    db.close();
    fs.rmSync(tmpBackupDir, { recursive: true, force: true });
  });

  async function loginAs(username, password) {
    const res = await fetch(baseUrl + "/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    assert.equal(res.status, 200);
    assert.equal(res.headers.get("cache-control"), "no-store");
    return res.json();
  }

  it("enforces privacy-first boundary & public caching headers on unauthenticated endpoints", async () => {
    const resResults = await fetch(baseUrl + "/api/public/results?fields=class_name,pass_percentage&page=1&limit=2");
    assert.equal(resResults.status, 200);
    assert.equal(resResults.headers.get("cache-control"), "public, max-age=300, stale-while-revalidate=600");
    assert.equal(resResults.headers.get("x-content-type-options"), "nosniff");
    const pubResults = await resResults.json();
    assert.equal(pubResults.items.length, 2);
    assert.equal(pubResults.total, 3);
    assert.equal(pubResults.totalPages, 2);
    assert.deepEqual(Object.keys(pubResults.items[0]), ["class_name", "pass_percentage"]);
    assert.equal(JSON.stringify(pubResults).includes("Aarav"), false);

    const resCirc = await fetch(baseUrl + "/api/public/circulars?page=1&limit=5", {
      headers: { "Accept-Encoding": "gzip" }
    });
    assert.equal(resCirc.status, 200);
    assert.equal(resCirc.headers.get("cache-control"), "public, max-age=300, stale-while-revalidate=600");

    for (const protectedPath of ["/api/staff/students", "/api/staff/attendance", "/api/staff/marks", "/api/staff/audit-logs"]) {
      const r = await fetch(baseUrl + protectedPath);
      assert.equal(r.status, 401);
      assert.equal(r.headers.get("cache-control"), "no-store");
    }
  });

  it("enforces RBAC for VIEWER and assigned-class scoping for TEACHER", async () => {
    const viewerAuth = await loginAs("viewer_staff", "ViewerDevPass#2026");
    const aggRes = await fetch(baseUrl + "/api/staff/reports/aggregate", {
      headers: { Authorization: "Bearer " + viewerAuth.token }
    });
    assert.equal(aggRes.status, 200);
    assert.equal(aggRes.headers.get("cache-control"), "no-store");

    const viewerStudents = await fetch(baseUrl + "/api/staff/students", {
      headers: { Authorization: "Bearer " + viewerAuth.token }
    });
    assert.equal(viewerStudents.status, 403);

    const teacherAuth = await loginAs("teacher_v", "TeacherDevPass#2026");
    const teacherStudentsRes = await fetch(baseUrl + "/api/staff/students?fields=id,class_name,roll_no", {
      headers: { Authorization: "Bearer " + teacherAuth.token }
    });
    assert.equal(teacherStudentsRes.status, 200);
    const teacherStudents = await teacherStudentsRes.json();
    assert.equal(teacherStudents.items.length, 2);
    assert.ok(teacherStudents.items.every((s) => s.class_name === "Class V"));

    const forbiddenClassRes = await fetch(baseUrl + "/api/staff/students?className=Class+VI", {
      headers: { Authorization: "Bearer " + teacherAuth.token }
    });
    assert.equal(forbiddenClassRes.status, 403);

    // Student ID 3 belongs to Class VI — teacher_v must receive 403 on write
    const forbiddenWrite = await fetch(baseUrl + "/api/staff/attendance", {
      method: "POST",
      headers: {
        Authorization: "Bearer " + teacherAuth.token,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ studentId: 3, date: "2026-10-15", status: "PRESENT" })
    });
    assert.equal(forbiddenWrite.status, 403);
  });

  it("writes immutable audit_logs with before/after JSON on attendance and marks mutations", async () => {
    const teacherAuth = await loginAs("teacher_v", "TeacherDevPass#2026");
    const adminAuth = await loginAs("admin", "AdminDevPass#2026");

    // Create then update attendance for Class V student #1
    const attCreate = await fetch(baseUrl + "/api/staff/attendance", {
      method: "POST",
      headers: { Authorization: "Bearer " + teacherAuth.token, "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: 1, date: "2026-10-20", status: "PRESENT", remarks: "On time" })
    });
    assert.equal(attCreate.status, 201);

    const attUpdate = await fetch(baseUrl + "/api/staff/attendance", {
      method: "POST",
      headers: { Authorization: "Bearer " + teacherAuth.token, "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: 1, date: "2026-10-20", status: "ABSENT", remarks: "Medical leave" })
    });
    assert.equal(attUpdate.status, 200);

    // Create then update marks for Class V student #1
    const marksCreate = await fetch(baseUrl + "/api/staff/marks", {
      method: "POST",
      headers: { Authorization: "Bearer " + teacherAuth.token, "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: 1, termExam: "Mid-Term", subject: "Science", score: 86, maxScore: 100 })
    });
    assert.equal(marksCreate.status, 201);

    const marksUpdate = await fetch(baseUrl + "/api/staff/marks", {
      method: "POST",
      headers: { Authorization: "Bearer " + teacherAuth.token, "Content-Type": "application/json" },
      body: JSON.stringify({ studentId: 1, termExam: "Mid-Term", subject: "Science", score: 92, maxScore: 100 })
    });
    assert.equal(marksUpdate.status, 200);

    // Teacher cannot read audit logs
    const teacherAudit = await fetch(baseUrl + "/api/staff/audit-logs", {
      headers: { Authorization: "Bearer " + teacherAuth.token }
    });
    assert.equal(teacherAudit.status, 403);

    // Admin reads audit logs & verifies before/after payloads
    const adminAuditRes = await fetch(baseUrl + "/api/staff/audit-logs?page=1&limit=10", {
      headers: { Authorization: "Bearer " + adminAuth.token }
    });
    assert.equal(adminAuditRes.status, 200);
    const adminAudit = await adminAuditRes.json();
    assert.equal(adminAudit.items.length, 4);

    const marksUpdLog = adminAudit.items.find((l) => l.entity_type === "marks" && l.action === "UPDATE");
    assert.ok(marksUpdLog);
    assert.equal(JSON.parse(marksUpdLog.old_value_json).score, 86);
    assert.equal(JSON.parse(marksUpdLog.new_value_json).score, 92);

    // Direct SQL mutation on audit_logs fails (immutable)
    assert.throws(() => db.prepare("DELETE FROM audit_logs").run(), /append-only/);
  });

  it("allows ADMIN compressed database backup creation and denies non-ADMIN", async () => {
    const teacherAuth = await loginAs("teacher_v", "TeacherDevPass#2026");
    const teacherBackup = await fetch(baseUrl + "/api/staff/backups", {
      method: "POST",
      headers: { Authorization: "Bearer " + teacherAuth.token }
    });
    assert.equal(teacherBackup.status, 403);

    const adminAuth = await loginAs("admin", "AdminDevPass#2026");
    const adminBackup = await fetch(baseUrl + "/api/staff/backups", {
      method: "POST",
      headers: { Authorization: "Bearer " + adminAuth.token }
    });
    assert.equal(adminBackup.status, 201);
    const info = await adminBackup.json();
    const outFile = path.join(tmpBackupDir, info.filename);
    assert.equal(fs.existsSync(outFile), true);
    const parsedBackup = JSON.parse(zlib.gunzipSync(fs.readFileSync(outFile)).toString("utf8"));
    assert.ok(Array.isArray(parsedBackup.tables.students));
    assert.ok(Array.isArray(parsedBackup.tables.audit_logs));
  });

  it("enforces CORS allowlist (no wildcard reflection), schema bounds, and login rate limiting", async () => {
    const blockedOriginRes = await fetch(baseUrl + "/api/health", {
      headers: { Origin: "https://evil.example" }
    });
    assert.equal(blockedOriginRes.status, 200);
    assert.equal(blockedOriginRes.headers.get("access-control-allow-origin"), null);
    assert.equal(blockedOriginRes.headers.get("x-frame-options"), "DENY");

    const allowedOriginRes = await fetch(baseUrl + "/api/health", {
      headers: { Origin: "http://127.0.0.1:8000" }
    });
    assert.equal(allowedOriginRes.headers.get("access-control-allow-origin"), "http://127.0.0.1:8000");

    // Test login rate limit on an isolated server instance (max 2 attempts)
    const rateApp = createAppServer({
      sqlitePath: ":memory:",
      corsOrigin: "*",
      jwtSecret: "rate_test_secret_at_least_32_characters_long",
      loginRateMax: 2,
      loginRateWindowMs: 60000
    });
    await new Promise((resolve) => rateApp.server.listen(0, "127.0.0.1", resolve));
    const rUrl = "http://127.0.0.1:" + rateApp.server.address().port;
    try {
      const wildcardProbe = await fetch(rUrl + "/api/health", { headers: { Origin: "https://evil.example" } });
      assert.equal(wildcardProbe.headers.get("access-control-allow-origin"), null);

      const badOversize = await fetch(rUrl + "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "x".repeat(125), password: "wrongpassword" })
      });
      assert.equal(badOversize.status, 400);

      const fail1 = await fetch(rUrl + "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "admin", password: "wrongpassword" })
      });
      assert.equal(fail1.status, 401);

      const limited = await fetch(rUrl + "/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: "admin", password: "wrongpassword" })
      });
      assert.equal(limited.status, 429);
      assert.ok(limited.headers.get("retry-after"));
    } finally {
      await new Promise((resolve) => rateApp.server.close(resolve));
      rateApp.db.close();
    }
  });
});
