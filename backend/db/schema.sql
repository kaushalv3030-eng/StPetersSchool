-- Production PostgreSQL Schema for St. Peter's Higher Primary School Staff Portal
-- Privacy-first: individual student rows never appear on unauthenticated endpoints.

CREATE TABLE IF NOT EXISTS users (
  id SERIAL PRIMARY KEY,
  username VARCHAR(64) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  role VARCHAR(16) NOT NULL CHECK (role IN ('ADMIN', 'TEACHER', 'VIEWER')),
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS teacher_class_assignments (
  id SERIAL PRIMARY KEY,
  teacher_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  class_name VARCHAR(32) NOT NULL,
  section VARCHAR(16) NOT NULL DEFAULT 'A',
  UNIQUE (teacher_user_id, class_name, section)
);

CREATE TABLE IF NOT EXISTS students (
  id SERIAL PRIMARY KEY,
  admission_no VARCHAR(40) NOT NULL UNIQUE,
  full_name VARCHAR(120) NOT NULL,
  class_name VARCHAR(32) NOT NULL,
  section VARCHAR(16) NOT NULL DEFAULT 'A',
  roll_no INTEGER NOT NULL CHECK (roll_no > 0),
  admission_year SMALLINT NOT NULL,
  admission_category VARCHAR(48) NOT NULL DEFAULT 'Regular',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (class_name, section, roll_no)
);

CREATE INDEX IF NOT EXISTS idx_students_class_section
  ON students (class_name, section, active);

CREATE TABLE IF NOT EXISTS attendance (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  date DATE NOT NULL,
  status VARCHAR(16) NOT NULL CHECK (status IN ('PRESENT', 'ABSENT', 'LATE', 'EXCUSED')),
  remarks VARCHAR(200) NOT NULL DEFAULT '',
  updated_by INTEGER NOT NULL REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, date)
);

CREATE INDEX IF NOT EXISTS idx_attendance_date
  ON attendance (date DESC, student_id);

CREATE TABLE IF NOT EXISTS marks (
  id SERIAL PRIMARY KEY,
  student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
  term_exam VARCHAR(64) NOT NULL,
  subject VARCHAR(64) NOT NULL,
  score NUMERIC(6, 2) NOT NULL CHECK (score >= 0),
  max_score NUMERIC(6, 2) NOT NULL CHECK (max_score > 0 AND score <= max_score),
  updated_by INTEGER NOT NULL REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (student_id, term_exam, subject)
);

CREATE INDEX IF NOT EXISTS idx_marks_student_term
  ON marks (student_id, term_exam);

CREATE TABLE IF NOT EXISTS circulars (
  id SERIAL PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  title_kn VARCHAR(240) NOT NULL,
  body TEXT NOT NULL,
  body_kn TEXT NOT NULL,
  published_at TIMESTAMPTZ,
  status VARCHAR(16) NOT NULL CHECK (status IN ('DRAFT', 'PUBLISHED', 'ARCHIVED')),
  created_by INTEGER REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_circulars_status_published
  ON circulars (status, published_at DESC);

CREATE TABLE IF NOT EXISTS public_results_summary (
  id SERIAL PRIMARY KEY,
  academic_year VARCHAR(16) NOT NULL,
  class_name VARCHAR(32) NOT NULL,
  appeared INTEGER NOT NULL CHECK (appeared >= 0),
  passed INTEGER NOT NULL CHECK (passed >= 0 AND passed <= appeared),
  pass_percentage NUMERIC(5, 2) NOT NULL CHECK (pass_percentage >= 0 AND pass_percentage <= 100),
  achievements TEXT NOT NULL DEFAULT '',
  achievements_kn TEXT NOT NULL DEFAULT '',
  published BOOLEAN NOT NULL DEFAULT TRUE,
  UNIQUE (academic_year, class_name)
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id BIGSERIAL PRIMARY KEY,
  actor_user_id INTEGER NOT NULL REFERENCES users(id),
  actor_role VARCHAR(16) NOT NULL CHECK (actor_role IN ('ADMIN', 'TEACHER', 'VIEWER')),
  action VARCHAR(32) NOT NULL,
  entity_type VARCHAR(32) NOT NULL,
  entity_id VARCHAR(64) NOT NULL,
  old_value_json JSONB,
  new_value_json JSONB,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_entity
  ON audit_logs (entity_type, created_at DESC);

CREATE OR REPLACE FUNCTION prevent_audit_log_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'audit_logs is append-only and immutable';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_audit_logs_immutable ON audit_logs;
CREATE TRIGGER trg_audit_logs_immutable
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION prevent_audit_log_mutation();
