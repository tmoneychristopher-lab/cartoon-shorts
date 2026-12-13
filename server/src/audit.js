export const audit = (db, { userId = null, workerId = null, action, target = null, ip = null, detail = null }) =>
  db.prepare('INSERT INTO audit_log (at, user_id, worker_id, action, target, ip, detail) VALUES (?,?,?,?,?,?,?)').run(Date.now(), userId, workerId, action, target, ip, detail == null ? null : JSON.stringify(detail).slice(0, 4000));
