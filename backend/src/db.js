"use strict";

const fs = require("fs");
const path = require("path");
const { DatabaseSync } = require("node:sqlite");
const { hashPassword } = require("./security");

const SQLITE_SCHEMA = `
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  username TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('ADMIN', 'TEACHER', 'VIEWER')),
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS teacher_class_assignments (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  teacher_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_name TEXT NOT NULL,
  section TEXT NOT NULL DEFAULT 'A',
  UNIQUE (teacher_user_id, class_name, section)
);

CREATE TABLE IF NOT EXISTS students (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  admission_no TEXT NOT NULL UNIQUE,
  full_name TEXT NOT NULL,
  class_name TEXT NOT NULL,
  section TEXT NOT NULL DEFAULT 'A',
  roll_no INTEGER NOT NULL CHECK (roll_no > 0),
  admission_year INTEGER NOT NULL,
  admission_category TEXT NOT NULL DEFAULT 'Regular',
  active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (class_name, section, roll_no)
);

CREATE TABLE IF NOT EXISTS attendance (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('PRESENT', 'ABSENT', 'LATE', 'EXCUSED')),
  remarks TEXT NOT NULL DEFAULT '',
  updated_by INTEGER NOT NULL REFERENCES users(id),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (student_id, date)
);

CREATE TABLE IF NOT EXISTS marks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  term_exam TEXT NOT NULL,
  subject TEXT NOT NULL,
  score REAL NOT NULL CHECK (score >= 0),
  max_score REAL NOT NULL CHECK (max_score > 0 AND score <= max_score),
  updated_by INTEGER NOT NULL REFERENCES users(id),
  updated_at TEXT NOT NULL DEFAULT (datetime('now')),
  UNIQUE (student_id, term_exam, subject)
);

CREATE TABLE IF NOT EXISTS circulars (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  title_kn TEXT NOT NULL,
  body TEXT NOT NULL,
  body_kn TEXT NOT NULL,
  published_at TEXT,
  status TEXT NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  created_by INTEGER REFERENCES users(id),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS public_results_summary (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  academic_year TEXT NOT NULL,
  class_name TEXT NOT NULL,
  appeared INTEGER NOT NULL CHECK (appeared >= 0),
  passed INTEGER NOT NULL CHECK (passed >= 0 AND passed <= appeared),
  pass_percentage REAL NOT NULL CHECK (pass_percentage >= 0 AND pass_percentage <= 100),
  achievements TEXT NOT NULL DEFAULT '',
  achievements_kn TEXT NOT NULL DEFAULT '',
  published INTEGER NOT NULL DEFAULT 1,
  UNIQUE (academic_year, class_name)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  actor_user_id INTEGER NOT NULL REFERENCES users(id),
  actor_role TEXT NOT NULL CHECK (actor_role IN ('ADMIN', 'TEACHER', 'VIEWER')),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT NOT NULL,
  old_value_json TEXT,
  new_value_json TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TRIGGER IF NOT EXISTS trg_audit_no_update
BEFORE UPDATE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'audit_logs is append-only');
END;

CREATE TRIGGER IF NOT EXISTS trg_audit_no_delete
BEFORE DELETE ON audit_logs
BEGIN
  SELECT RAISE(ABORT, 'audit_logs is append-only');
END;
`;

function seedDatabase(db, options) {
  const userCount = db.prepare("SELECT COUNT(*) AS cnt FROM users").get().cnt;
  if (userCount > 0) {
    return;
  }

  const passwords = (options && options.devPasswords) || {
    ADMIN: process.env.DEV_ADMIN_PASSWORD || "AdminDevPass#2026",
    TEACHER: process.env.DEV_TEACHER_PASSWORD || "TeacherDevPass#2026",
    VIEWER: process.env.DEV_VIEWER_PASSWORD || "ViewerDevPass#2026"
  };

  const insertUser = db.prepare(
    "INSERT INTO users (username, full_name, email, password_hash, role, active) VALUES (?, ?, ?, ?, ?, 1)"
  );
  const adminRes = insertUser.run("admin", "Patricia Lobo (Admin)", "stpetersschool201@gmail.com", hashPassword(passwords.ADMIN), "ADMIN");
  const teacherRes = insertUser.run("teacher_v", "Class V Teacher", "teacher5@stpeters.local", hashPassword(passwords.TEACHER), "TEACHER");
  insertUser.run("viewer_staff", "School Viewer", "viewer@stpeters.local", hashPassword(passwords.VIEWER), "VIEWER");

  db.prepare(
    "INSERT INTO teacher_class_assignments (teacher_user_id, class_name, section) VALUES (?, ?, ?)"
  ).run(teacherRes.lastInsertRowid, "Class V", "A");

  const insertStudent = db.prepare(
    "INSERT INTO students (admission_no, full_name, class_name, section, roll_no, admission_year) VALUES (?, ?, ?, ?, ?, ?)"
  );
  insertStudent.run("SP-2025-501", "Aarav Shetty", "Class V", "A", 1, 2022);
  insertStudent.run("SP-2025-502", "Diya D'Souza", "Class V", "A", 2, 2022);
  insertStudent.run("SP-2025-601", "Rohan Rao", "Class VI", "A", 1, 2021);

  const insertCircular = db.prepare(
    "INSERT INTO circulars (title, title_kn, body, body_kn, published_at, status, created_by) VALUES (?, ?, ?, ?, ?, ?, ?)"
  );
  insertCircular.run(
    "School Reopening & Assembly Schedule",
    "ಶಾಲಾ ಪುನರಾರಂಭ ಮತ್ತು ಪ್ರಾರ್ಥನಾ ವೇಳಾಪಟ್ಟಿ",
    "Classes operate Monday to Friday 9:00 AM to 4:00 PM and Saturday 9:00 AM to 12:30 PM.",
    "ತರಗತಿಗಳು ಸೋಮವಾರದಿಂದ ಶುಕ್ರವಾರ ಬೆಳಿಗ್ಗೆ 9:00 ರಿಂದ ಸಂಜೆ 4:00 ರವರೆಗೆ ಮತ್ತು ಶನಿವಾರ 9:00 ರಿಂದ 12:30 ರವರೆಗೆ ನಡೆಯುತ್ತವೆ.",
    "2026-06-01T09:00:00Z",
    "PUBLISHED",
    adminRes.lastInsertRowid
  );
  insertCircular.run(
    "Mid-Term Assessment Schedule",
    "ಮಧ್ಯಂತರ ಮೌಲ್ಯಮಾಪನ ವೇಳಾಪಟ್ಟಿ",
    "Students and parents are requested to review the timetable issued by class teachers.",
    "ತರಗತಿ ಶಿಕ್ಷಕರು ನೀಡಿರುವ ವೇಳಾಪಟ್ಟಿಯನ್ನು ವಿದ್ಯಾರ್ಥಿಗಳು ಮತ್ತು ಪೋಷಕರು ಗಮನಿಸಲು ಕೋರಲಾಗಿದೆ.",
    "2026-10-10T09:00:00Z",
    "PUBLISHED",
    adminRes.lastInsertRowid
  );

  const insertSummary = db.prepare(
    "INSERT INTO public_results_summary (academic_year, class_name, appeared, passed, pass_percentage, achievements, achievements_kn, published) VALUES (?, ?, ?, ?, ?, ?, ?, ?)"
  );
  insertSummary.run("2025-26", "Class V", 42, 42, 100.0, "100% pass rate with Pratibha Karanji participation.", "ಪ್ರತಿಭಾ ಕಾರಂಜಿ ಭಾಗವಹಿಸುವಿಕೆಯೊಂದಿಗೆ ಶೇ. 100 ಉತ್ತೀರ್ಣತೆ.", 1);
  insertSummary.run("2025-26", "Class VI", 45, 45, 100.0, "100% pass rate and cluster sports honours.", "ಶೇ. 100 ಉತ್ತೀರ್ಣತೆ ಮತ್ತು ಕ್ಲಸ್ಟರ್ ಕ್ರೀಡಾ ಗೌರವ.", 1);
  insertSummary.run("2025-26", "Class VII", 48, 48, 100.0, "100% pass rate and annual day honours.", "ವಾರ್ಷಿಕೋತ್ಸವ ಪ್ರಶಸ್ತಿಗಳೊಂದಿಗೆ ಶೇ. 100 ಉತ್ತೀರ್ಣತೆ.", 1);
}

function initDatabase(config, options) {
  if (config.sqlitePath !== ":memory:") {
    fs.mkdirSync(path.dirname(config.sqlitePath), { recursive: true });
  }
  const db = new DatabaseSync(config.sqlitePath);
  db.exec(SQLITE_SCHEMA);
  if (config.nodeEnv !== "production" || (options && options.forceSeed)) {
    seedDatabase(db, options);
  }
  return db;
}

module.exports = {
  initDatabase
};
