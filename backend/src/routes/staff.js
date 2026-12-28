"use strict";

const fs = require("fs");
const path = require("path");
const zlib = require("zlib");
const { sendJson, sendError, parseJsonBody, parsePagination, projectFields } = require("../http");
const { authenticateRequest, hasRole, canTeacherAccessClass, hashPassword } = require("../security");
const { recordAuditLog } = require("../audit");

const STUDENT_FIELDS = ["id", "admission_no", "full_name", "class_name", "section", "roll_no", "admission_year"];
const ATTENDANCE_FIELDS = ["id", "student_id", "full_name", "class_name", "section", "roll_no", "date", "status", "remarks", "updated_by", "updated_at"];
const MARKS_FIELDS = ["id", "student_id", "full_name", "class_name", "section", "roll_no", "term_exam", "subject", "score", "max_score", "updated_by", "updated_at"];
const CIRCULAR_FIELDS = ["id", "title", "title_kn", "body", "body_kn", "published_at", "status", "updated_at"];
const USER_FIELDS = ["id", "username", "full_name", "email", "role", "active", "created_at"];
const AUDIT_FIELDS = ["id", "actor_user_id", "actor_role", "action", "entity_type", "entity_id", "old_value_json", "new_value_json", "created_at"];

const VALID_ATTENDANCE_STATUS = new Set(["PRESENT", "ABSENT", "LATE", "EXCUSED"]);
const VALID_ROLES = new Set(["ADMIN", "TEACHER", "VIEWER"]);
const VALID_CIRCULAR_STATUS = new Set(["DRAFT", "PUBLISHED", "ARCHIVED"]);

function buildClassFilterClause(user, requestedClass) {
  if (user.role === "ADMIN") {
    if (requestedClass) {
      return { sql: "class_name = ?", params: [requestedClass] };
    }
    return { sql: "1=1", params: [] };
  }
  const assigned = user.assignedClasses || [];
  if (assigned.length === 0) {
    return { sql: "1=0", params: [] };
  }
  const parts = [];
  const params = [];
  for (const a of assigned) {
    if (requestedClass && a.className !== requestedClass) {
      continue;
    }
    parts.push("(class_name = ? AND section = ?)");
    params.push(a.className, a.section);
  }
  if (parts.length === 0) {
    return { sql: "1=0", params: [] };
  }
  return { sql: "(" + parts.join(" OR ") + ")", params };
}

async function handleStaffRoutes(req, res, urlObj, db, config) {
  const pathname = urlObj.pathname;
  if (!pathname.startsWith("/api/staff/")) {
    return false;
  }

  const user = authenticateRequest(req, db, config);
  if (!user) {
    sendError(req, res, config, 401, "Authentication required");
    return true;
  }

  if (req.method === "GET" && pathname === "/api/staff/reports/aggregate") {
    if (!hasRole(user, ["ADMIN", "TEACHER", "VIEWER"])) {
      sendError(req, res, config, 403, "Forbidden");
      return true;
    }
    const rows = db.prepare(
      "SELECT s.class_name, COUNT(DISTINCT s.id) AS student_count, " +
      "COUNT(DISTINCT CASE WHEN a.status = 'PRESENT' THEN a.id END) AS present_entries, " +
      "COUNT(DISTINCT a.id) AS attendance_entries, " +
      "ROUND(AVG(CASE WHEN m.max_score > 0 THEN (m.score * 100.0) / m.max_score END), 2) AS avg_marks_pct " +
      "FROM students s " +
      "LEFT JOIN attendance a ON a.student_id = s.id " +
      "LEFT JOIN marks m ON m.student_id = s.id " +
      "WHERE s.active = 1 GROUP BY s.class_name ORDER BY s.class_name ASC"
    ).all();
    sendJson(req, res, config, 200, { items: rows }, { cacheControl: "no-store" });
    return true;
  }

  if (req.method === "GET" && pathname === "/api/staff/circulars") {
    if (!hasRole(user, ["ADMIN", "TEACHER", "VIEWER"])) {
      sendError(req, res, config, 403, "Forbidden");
      return true;
    }
    const { page, limit, offset } = parsePagination(urlObj.searchParams);
    const total = db.prepare("SELECT COUNT(*) AS cnt FROM circulars").get().cnt;
    const rows = db.prepare(
      "SELECT id, title, title_kn, body, body_kn, published_at, status, updated_at FROM circulars ORDER BY id DESC LIMIT ? OFFSET ?"
    ).all(limit, offset);
    sendJson(
      req,
      res,
      config,
      200,
      {
        items: projectFields(rows, urlObj.searchParams.get("fields"), CIRCULAR_FIELDS),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit))
      },
      { cacheControl: "no-store" }
    );
    return true;
  }

  if (req.method === "POST" && pathname === "/api/staff/circulars") {
    if (!hasRole(user, ["ADMIN"])) {
      sendError(req, res, config, 403, "Only ADMIN can manage circulars");
      return true;
    }
    const body = await parseJsonBody(req);
    const title = String(body.title || "").trim();
    const titleKn = String(body.titleKn || "").trim();
    const bodyText = String(body.body || "").trim();
    const bodyKn = String(body.bodyKn || "").trim();
    const status = String(body.status || "DRAFT").toUpperCase();
    if (
      !title || title.length > 200 ||
      !titleKn || titleKn.length > 240 ||
      !bodyText || bodyText.length > 4000 ||
      !bodyKn || bodyKn.length > 4000 ||
      !VALID_CIRCULAR_STATUS.has(status)
    ) {
      sendError(req, res, config, 400, "Valid title, titleKn, body, bodyKn, and status required");
      return true;
    }
    const publishedAt = status === "PUBLISHED" ? new Date().toISOString() : null;
    const result = db.prepare(
      "INSERT INTO circulars (title, title_kn, body, body_kn, published_at, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).run(title, titleKn, bodyText, bodyKn, publishedAt, status, user.id);
    const created = db.prepare(
      "SELECT id, title, title_kn, body, body_kn, published_at, status, updated_at FROM circulars WHERE id = ?"
    ).get(result.lastInsertRowid);
    recordAuditLog(db, {
      actorUserId: user.id,
      actorRole: user.role,
      action: "CREATE",
      entityType: "circular",
      entityId: created.id,
      oldValue: null,
      newValue: created
    });
    sendJson(req, res, config, 201, { item: created }, { cacheControl: "no-store" });
    return true;
  }

  if (req.method === "GET" && pathname === "/api/staff/students") {
    if (!hasRole(user, ["ADMIN", "TEACHER"])) {
      sendError(req, res, config, 403, "Forbidden");
      return true;
    }
    const requestedClass = (urlObj.searchParams.get("className") || "").trim();
    if (requestedClass && !canTeacherAccessClass(user, requestedClass)) {
      sendError(req, res, config, 403, "Not assigned to requested class");
      return true;
    }
    const filter = buildClassFilterClause(user, requestedClass);
    const { page, limit, offset } = parsePagination(urlObj.searchParams);
    const total = db.prepare(
      "SELECT COUNT(*) AS cnt FROM students WHERE active = 1 AND " + filter.sql
    ).get(...filter.params).cnt;
    const rows = db.prepare(
      "SELECT id, admission_no, full_name, class_name, section, roll_no, admission_year FROM students WHERE active = 1 AND " +
      filter.sql + " ORDER BY class_name ASC, roll_no ASC LIMIT ? OFFSET ?"
    ).all(...filter.params, limit, offset);
    sendJson(
      req,
      res,
      config,
      200,
      {
        items: projectFields(rows, urlObj.searchParams.get("fields"), STUDENT_FIELDS),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit))
      },
      { cacheControl: "no-store" }
    );
    return true;
  }

  if (req.method === "POST" && pathname === "/api/staff/students") {
    if (!hasRole(user, ["ADMIN"])) {
      sendError(req, res, config, 403, "Only ADMIN can enroll students");
      return true;
    }
    const body = await parseJsonBody(req);
    const admissionNo = String(body.admissionNo || "").trim();
    const fullName = String(body.fullName || "").trim();
    const className = String(body.className || "").trim();
    const section = String(body.section || "A").trim();
    const rollNo = Number(body.rollNo);
    const admissionYear = Number(body.admissionYear || new Date().getFullYear());
    if (
      !admissionNo || admissionNo.length > 40 ||
      !fullName || fullName.length > 120 ||
      !className || className.length > 32 ||
      section.length > 16 ||
      !Number.isInteger(rollNo) || rollNo <= 0 ||
      !Number.isInteger(admissionYear) || admissionYear < 1950 || admissionYear > 2100
    ) {
      sendError(req, res, config, 400, "Valid admissionNo, fullName, className, and positive rollNo required");
      return true;
    }
    try {
      const resInsert = db.prepare(
        "INSERT INTO students (admission_no, full_name, class_name, section, roll_no, admission_year) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(admissionNo, fullName, className, section, rollNo, admissionYear);
      const created = db.prepare(
        "SELECT id, admission_no, full_name, class_name, section, roll_no, admission_year FROM students WHERE id = ?"
      ).get(resInsert.lastInsertRowid);
      recordAuditLog(db, {
        actorUserId: user.id,
        actorRole: user.role,
        action: "CREATE",
        entityType: "student",
        entityId: created.id,
        oldValue: null,
        newValue: created
      });
      sendJson(req, res, config, 201, { item: created }, { cacheControl: "no-store" });
    } catch (_err) {
      sendError(req, res, config, 409, "Duplicate admission number or roll number in class/section");
    }
    return true;
  }

  if (req.method === "GET" && pathname === "/api/staff/attendance") {
    if (!hasRole(user, ["ADMIN", "TEACHER"])) {
      sendError(req, res, config, 403, "Forbidden");
      return true;
    }
    const requestedClass = (urlObj.searchParams.get("className") || "").trim();
    if (requestedClass && !canTeacherAccessClass(user, requestedClass)) {
      sendError(req, res, config, 403, "Not assigned to requested class");
      return true;
    }
    const dateFilter = (urlObj.searchParams.get("date") || "").trim();
    const filter = buildClassFilterClause(user, requestedClass);
    const { page, limit, offset } = parsePagination(urlObj.searchParams);
    const whereParts = ["s.active = 1", filter.sql];
    const params = [...filter.params];
    if (dateFilter) {
      whereParts.push("a.date = ?");
      params.push(dateFilter);
    }
    const whereSql = whereParts.join(" AND ");
    const total = db.prepare(
      "SELECT COUNT(*) AS cnt FROM attendance a JOIN students s ON s.id = a.student_id WHERE " + whereSql
    ).get(...params).cnt;
    const rows = db.prepare(
      "SELECT a.id, a.student_id, s.full_name, s.class_name, s.section, s.roll_no, a.date, a.status, a.remarks, a.updated_by, a.updated_at " +
      "FROM attendance a JOIN students s ON s.id = a.student_id WHERE " + whereSql +
      " ORDER BY a.date DESC, s.roll_no ASC LIMIT ? OFFSET ?"
    ).all(...params, limit, offset);
    sendJson(
      req,
      res,
      config,
      200,
      {
        items: projectFields(rows, urlObj.searchParams.get("fields"), ATTENDANCE_FIELDS),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit))
      },
      { cacheControl: "no-store" }
    );
    return true;
  }

  if (req.method === "POST" && pathname === "/api/staff/attendance") {
    if (!hasRole(user, ["ADMIN", "TEACHER"])) {
      sendError(req, res, config, 403, "Forbidden");
      return true;
    }
    const body = await parseJsonBody(req);
    const studentId = Number(body.studentId);
    const date = String(body.date || "").trim();
    const status = String(body.status || "").toUpperCase();
    const remarks = String(body.remarks || "").trim().slice(0, 200);
    if (!Number.isInteger(studentId) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !VALID_ATTENDANCE_STATUS.has(status)) {
      sendError(req, res, config, 400, "Valid studentId, YYYY-MM-DD date, and status required");
      return true;
    }
    const student = db.prepare("SELECT id, class_name, section FROM students WHERE id = ? AND active = 1").get(studentId);
    if (!student) {
      sendError(req, res, config, 404, "Student not found");
      return true;
    }
    if (!canTeacherAccessClass(user, student.class_name, student.section)) {
      sendError(req, res, config, 403, "Not assigned to this student's class");
      return true;
    }

    const existing = db.prepare(
      "SELECT id, student_id, date, status, remarks, updated_by, updated_at FROM attendance WHERE student_id = ? AND date = ?"
    ).get(studentId, date);

    let saved;
    if (existing) {
      db.prepare(
        "UPDATE attendance SET status = ?, remarks = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?"
      ).run(status, remarks, user.id, existing.id);
      saved = db.prepare(
        "SELECT id, student_id, date, status, remarks, updated_by, updated_at FROM attendance WHERE id = ?"
      ).get(existing.id);
      recordAuditLog(db, {
        actorUserId: user.id,
        actorRole: user.role,
        action: "UPDATE",
        entityType: "attendance",
        entityId: saved.id,
        oldValue: existing,
        newValue: saved
      });
    } else {
      const ins = db.prepare(
        "INSERT INTO attendance (student_id, date, status, remarks, updated_by) VALUES (?, ?, ?, ?, ?)"
      ).run(studentId, date, status, remarks, user.id);
      saved = db.prepare(
        "SELECT id, student_id, date, status, remarks, updated_by, updated_at FROM attendance WHERE id = ?"
      ).get(ins.lastInsertRowid);
      recordAuditLog(db, {
        actorUserId: user.id,
        actorRole: user.role,
        action: "CREATE",
        entityType: "attendance",
        entityId: saved.id,
        oldValue: null,
        newValue: saved
      });
    }

    sendJson(req, res, config, existing ? 200 : 201, { item: saved }, { cacheControl: "no-store" });
    return true;
  }

  if (req.method === "DELETE" && /^\/api\/staff\/attendance\/\d+$/.test(pathname)) {
    if (!hasRole(user, ["ADMIN", "TEACHER"])) {
      sendError(req, res, config, 403, "Forbidden");
      return true;
    }
    const id = Number(pathname.split("/").pop());
    const existing = db.prepare(
      "SELECT a.*, s.class_name, s.section FROM attendance a JOIN students s ON s.id = a.student_id WHERE a.id = ?"
    ).get(id);
    if (!existing) {
      sendError(req, res, config, 404, "Attendance record not found");
      return true;
    }
    if (!canTeacherAccessClass(user, existing.class_name, existing.section)) {
      sendError(req, res, config, 403, "Not assigned to this student's class");
      return true;
    }
    db.prepare("DELETE FROM attendance WHERE id = ?").run(id);
    recordAuditLog(db, {
      actorUserId: user.id,
      actorRole: user.role,
      action: "DELETE",
      entityType: "attendance",
      entityId: id,
      oldValue: existing,
      newValue: null
    });
    sendJson(req, res, config, 200, { deletedId: id }, { cacheControl: "no-store" });
    return true;
  }

  if (req.method === "GET" && pathname === "/api/staff/marks") {
    if (!hasRole(user, ["ADMIN", "TEACHER"])) {
      sendError(req, res, config, 403, "Forbidden");
      return true;
    }
    const requestedClass = (urlObj.searchParams.get("className") || "").trim();
    if (requestedClass && !canTeacherAccessClass(user, requestedClass)) {
      sendError(req, res, config, 403, "Not assigned to requested class");
      return true;
    }
    const termFilter = (urlObj.searchParams.get("termExam") || "").trim();
    const filter = buildClassFilterClause(user, requestedClass);
    const { page, limit, offset } = parsePagination(urlObj.searchParams);
    const whereParts = ["s.active = 1", filter.sql];
    const params = [...filter.params];
    if (termFilter) {
      whereParts.push("m.term_exam = ?");
      params.push(termFilter);
    }
    const whereSql = whereParts.join(" AND ");
    const total = db.prepare(
      "SELECT COUNT(*) AS cnt FROM marks m JOIN students s ON s.id = m.student_id WHERE " + whereSql
    ).get(...params).cnt;
    const rows = db.prepare(
      "SELECT m.id, m.student_id, s.full_name, s.class_name, s.section, s.roll_no, m.term_exam, m.subject, m.score, m.max_score, m.updated_by, m.updated_at " +
      "FROM marks m JOIN students s ON s.id = m.student_id WHERE " + whereSql +
      " ORDER BY m.id DESC LIMIT ? OFFSET ?"
    ).all(...params, limit, offset);
    sendJson(
      req,
      res,
      config,
      200,
      {
        items: projectFields(rows, urlObj.searchParams.get("fields"), MARKS_FIELDS),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit))
      },
      { cacheControl: "no-store" }
    );
    return true;
  }

  if (req.method === "POST" && pathname === "/api/staff/marks") {
    if (!hasRole(user, ["ADMIN", "TEACHER"])) {
      sendError(req, res, config, 403, "Forbidden");
      return true;
    }
    const body = await parseJsonBody(req);
    const studentId = Number(body.studentId);
    const termExam = String(body.termExam || "").trim();
    const subject = String(body.subject || "").trim();
    const score = Number(body.score);
    const maxScore = Number(body.maxScore || 100);
    if (
      !Number.isInteger(studentId) ||
      !termExam || termExam.length > 64 ||
      !subject || subject.length > 64 ||
      !Number.isFinite(score) ||
      !Number.isFinite(maxScore) ||
      maxScore <= 0 ||
      score < 0 ||
      score > maxScore
    ) {
      sendError(req, res, config, 400, "Valid studentId, termExam, subject, and 0 <= score <= maxScore required");
      return true;
    }

    const student = db.prepare("SELECT id, class_name, section FROM students WHERE id = ? AND active = 1").get(studentId);
    if (!student) {
      sendError(req, res, config, 404, "Student not found");
      return true;
    }
    if (!canTeacherAccessClass(user, student.class_name, student.section)) {
      sendError(req, res, config, 403, "Not assigned to this student's class");
      return true;
    }

    const existing = db.prepare(
      "SELECT id, student_id, term_exam, subject, score, max_score, updated_by, updated_at FROM marks WHERE student_id = ? AND term_exam = ? AND subject = ?"
    ).get(studentId, termExam, subject);

    let saved;
    if (existing) {
      db.prepare(
        "UPDATE marks SET score = ?, max_score = ?, updated_by = ?, updated_at = datetime('now') WHERE id = ?"
      ).run(score, maxScore, user.id, existing.id);
      saved = db.prepare(
        "SELECT id, student_id, term_exam, subject, score, max_score, updated_by, updated_at FROM marks WHERE id = ?"
      ).get(existing.id);
      recordAuditLog(db, {
        actorUserId: user.id,
        actorRole: user.role,
        action: "UPDATE",
        entityType: "marks",
        entityId: saved.id,
        oldValue: existing,
        newValue: saved
      });
    } else {
      const ins = db.prepare(
        "INSERT INTO marks (student_id, term_exam, subject, score, max_score, updated_by) VALUES (?, ?, ?, ?, ?, ?)"
      ).run(studentId, termExam, subject, score, maxScore, user.id);
      saved = db.prepare(
        "SELECT id, student_id, term_exam, subject, score, max_score, updated_by, updated_at FROM marks WHERE id = ?"
      ).get(ins.lastInsertRowid);
      recordAuditLog(db, {
        actorUserId: user.id,
        actorRole: user.role,
        action: "CREATE",
        entityType: "marks",
        entityId: saved.id,
        oldValue: null,
        newValue: saved
      });
    }

    sendJson(req, res, config, existing ? 200 : 201, { item: saved }, { cacheControl: "no-store" });
    return true;
  }

  if (req.method === "DELETE" && /^\/api\/staff\/marks\/\d+$/.test(pathname)) {
    if (!hasRole(user, ["ADMIN", "TEACHER"])) {
      sendError(req, res, config, 403, "Forbidden");
      return true;
    }
    const id = Number(pathname.split("/").pop());
    const existing = db.prepare(
      "SELECT m.*, s.class_name, s.section FROM marks m JOIN students s ON s.id = m.student_id WHERE m.id = ?"
    ).get(id);
    if (!existing) {
      sendError(req, res, config, 404, "Marks record not found");
      return true;
    }
    if (!canTeacherAccessClass(user, existing.class_name, existing.section)) {
      sendError(req, res, config, 403, "Not assigned to this student's class");
      return true;
    }
    db.prepare("DELETE FROM marks WHERE id = ?").run(id);
    recordAuditLog(db, {
      actorUserId: user.id,
      actorRole: user.role,
      action: "DELETE",
      entityType: "marks",
      entityId: id,
      oldValue: existing,
      newValue: null
    });
    sendJson(req, res, config, 200, { deletedId: id }, { cacheControl: "no-store" });
    return true;
  }

  if (req.method === "GET" && pathname === "/api/staff/users") {
    if (!hasRole(user, ["ADMIN"])) {
      sendError(req, res, config, 403, "Only ADMIN can view users");
      return true;
    }
    const { page, limit, offset } = parsePagination(urlObj.searchParams);
    const total = db.prepare("SELECT COUNT(*) AS cnt FROM users").get().cnt;
    const rows = db.prepare(
      "SELECT id, username, full_name, email, role, active, created_at FROM users ORDER BY id ASC LIMIT ? OFFSET ?"
    ).all(limit, offset);
    sendJson(
      req,
      res,
      config,
      200,
      {
        items: projectFields(rows, urlObj.searchParams.get("fields"), USER_FIELDS),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit))
      },
      { cacheControl: "no-store" }
    );
    return true;
  }

  if (req.method === "POST" && pathname === "/api/staff/users") {
    if (!hasRole(user, ["ADMIN"])) {
      sendError(req, res, config, 403, "Only ADMIN can create users");
      return true;
    }
    const body = await parseJsonBody(req);
    const username = String(body.username || "").trim();
    const fullName = String(body.fullName || "").trim();
    const email = String(body.email || "").trim();
    const password = String(body.password || "");
    const role = String(body.role || "").toUpperCase();
    const assignedClasses = Array.isArray(body.assignedClasses) ? body.assignedClasses : [];
    if (
      !username || username.length > 64 ||
      !fullName || fullName.length > 120 ||
      !email || email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      password.length < 8 || password.length > 128 ||
      !VALID_ROLES.has(role)
    ) {
      sendError(req, res, config, 400, "Valid username, fullName, email, role, and 8+ char password required");
      return true;
    }
    try {
      const ins = db.prepare(
        "INSERT INTO users (username, full_name, email, password_hash, role, active) VALUES (?, ?, ?, ?, ?, 1)"
      ).run(username, fullName, email, hashPassword(password), role);
      if (role === "TEACHER") {
        const assignStmt = db.prepare(
          "INSERT OR IGNORE INTO teacher_class_assignments (teacher_user_id, class_name, section) VALUES (?, ?, ?)"
        );
        assignedClasses.forEach((c) => {
          if (c && c.className) {
            assignStmt.run(ins.lastInsertRowid, String(c.className).trim(), String(c.section || "A").trim());
          }
        });
      }
      const created = db.prepare(
        "SELECT id, username, full_name, email, role, active, created_at FROM users WHERE id = ?"
      ).get(ins.lastInsertRowid);
      recordAuditLog(db, {
        actorUserId: user.id,
        actorRole: user.role,
        action: "CREATE",
        entityType: "user",
        entityId: created.id,
        oldValue: null,
        newValue: created
      });
      sendJson(req, res, config, 201, { item: created }, { cacheControl: "no-store" });
    } catch (_err) {
      sendError(req, res, config, 409, "Username or email already exists");
    }
    return true;
  }

  if (req.method === "GET" && pathname === "/api/staff/audit-logs") {
    if (!hasRole(user, ["ADMIN"])) {
      sendError(req, res, config, 403, "Only ADMIN can read audit logs");
      return true;
    }
    const { page, limit, offset } = parsePagination(urlObj.searchParams);
    const total = db.prepare("SELECT COUNT(*) AS cnt FROM audit_logs").get().cnt;
    const rows = db.prepare(
      "SELECT id, actor_user_id, actor_role, action, entity_type, entity_id, old_value_json, new_value_json, created_at FROM audit_logs ORDER BY id DESC LIMIT ? OFFSET ?"
    ).all(limit, offset);
    sendJson(
      req,
      res,
      config,
      200,
      {
        items: projectFields(rows, urlObj.searchParams.get("fields"), AUDIT_FIELDS),
        total,
        page,
        limit,
        totalPages: Math.max(1, Math.ceil(total / limit))
      },
      { cacheControl: "no-store" }
    );
    return true;
  }

  if (req.method === "POST" && pathname === "/api/staff/backups") {
    if (!hasRole(user, ["ADMIN"])) {
      sendError(req, res, config, 403, "Only ADMIN can trigger backups");
      return true;
    }
    fs.mkdirSync(config.backupDir, { recursive: true });
    const stamp = new Date().toISOString().replace(/[:.]/g, "-");
    const filename = "school-portal-backup-" + stamp + ".json.gz";
    const outPath = path.join(config.backupDir, filename);

    const snapshot = {
      exportedAt: new Date().toISOString(),
      tables: {
        students: db.prepare("SELECT * FROM students").all(),
        attendance: db.prepare("SELECT * FROM attendance").all(),
        marks: db.prepare("SELECT * FROM marks").all(),
        circulars: db.prepare("SELECT * FROM circulars").all(),
        public_results_summary: db.prepare("SELECT * FROM public_results_summary").all(),
        audit_logs: db.prepare("SELECT * FROM audit_logs").all()
      }
    };
    const compressed = zlib.gzipSync(Buffer.from(JSON.stringify(snapshot), "utf8"));
    fs.writeFileSync(outPath, compressed);

    recordAuditLog(db, {
      actorUserId: user.id,
      actorRole: user.role,
      action: "BACKUP",
      entityType: "database",
      entityId: filename,
      oldValue: null,
      newValue: { filename, sizeBytes: compressed.length }
    });

    sendJson(
      req,
      res,
      config,
      201,
      { filename, sizeBytes: compressed.length, createdAt: snapshot.exportedAt },
      { cacheControl: "no-store" }
    );
    return true;
  }

  return false;
}

module.exports = {
  handleStaffRoutes
};
