"use strict";

function recordAuditLog(db, entry) {
  const oldJson = entry.oldValue !== undefined && entry.oldValue !== null ? JSON.stringify(entry.oldValue) : null;
  const newJson = entry.newValue !== undefined && entry.newValue !== null ? JSON.stringify(entry.newValue) : null;
  db.prepare(
    "INSERT INTO audit_logs (actor_user_id, actor_role, action, entity_type, entity_id, old_value_json, new_value_json) VALUES (?, ?, ?, ?, ?, ?, ?)"
  ).run(
    entry.actorUserId,
    entry.actorRole,
    entry.action,
    entry.entityType,
    String(entry.entityId),
    oldJson,
    newJson
  );
}

module.exports = {
  recordAuditLog
};
