/**
 * RegistrationRepository – all SQL for the `registration` table.
 * Cancelled registrations are never deleted here; they keep the status
 * 'Cancelled' (FR-STU-CREG-05). They are removed only together with their
 * event (FR-ADM-DEL-05).
 */

async function findActive(db, studentId, eventId) {
  const [rows] = await db.execute(
    `SELECT registration_id FROM registration
     WHERE student_id = ? AND event_id = ? AND status = 'Registered'
     LIMIT 1`,
    [studentId, eventId]
  );
  return rows[0] || null;
}

async function insert(db, { studentId, eventId, registrationDatetime }) {
  const [result] = await db.execute(
    `INSERT INTO registration (student_id, event_id, registration_datetime, status)
     VALUES (?, ?, ?, 'Registered')`,
    [studentId, eventId, registrationDatetime]
  );
  return result.insertId;
}

/** Reads one registration (locked when `forUpdate`) together with its event's start. */
async function findById(db, registrationId, { forUpdate = false } = {}) {
  const [rows] = await db.execute(
    `SELECT registration_id, student_id, event_id, registration_datetime, status
     FROM registration WHERE registration_id = ?${forUpdate ? ' FOR UPDATE' : ''}`,
    [registrationId]
  );
  return rows[0] || null;
}

async function markCancelled(db, registrationId) {
  const [result] = await db.execute(
    "UPDATE registration SET status = 'Cancelled' WHERE registration_id = ? AND status = 'Registered'",
    [registrationId]
  );
  return result.affectedRows === 1;
}

/** My Registered Events: only the student's 'Registered' rows (FR-STU-VREG-03). */
async function findActiveForStudent(db, studentId) {
  const [rows] = await db.execute(
    `SELECT r.registration_id, r.registration_datetime,
            e.event_id, e.title, e.event_date, e.event_time, e.location, e.category
     FROM registration r
     JOIN event e ON e.event_id = r.event_id
     WHERE r.student_id = ? AND r.status = 'Registered'
     ORDER BY e.event_date ASC, e.event_time ASC`,
    [studentId]
  );
  return rows;
}

async function countRegistered(db, eventId) {
  const [rows] = await db.execute(
    "SELECT COUNT(*) AS total FROM registration WHERE event_id = ? AND status = 'Registered'",
    [eventId]
  );
  return Number(rows[0].total);
}

async function deleteCancelledForEvent(db, eventId) {
  const [result] = await db.execute(
    "DELETE FROM registration WHERE event_id = ? AND status = 'Cancelled'",
    [eventId]
  );
  return result.affectedRows;
}

/**
 * Manage Student Registrations: Registered rows with the student's name and
 * email and the event title (FR-ADM-REG-02, FR-ADM-REG-03). Read-only.
 */
async function findRegisteredForAdmin(db, eventId = null) {
  const params = [];
  let filter = '';
  if (eventId) {
    filter = 'AND r.event_id = ?';
    params.push(eventId);
  }
  const [rows] = await db.execute(
    `SELECT r.registration_id, r.registration_datetime,
            e.event_id, e.title, e.event_date, e.event_time,
            u.name AS student_name, u.email AS student_email
     FROM registration r
     JOIN event e ON e.event_id = r.event_id
     JOIN \`user\` u ON u.user_id = r.student_id
     WHERE r.status = 'Registered' ${filter}
     ORDER BY e.event_date ASC, e.title ASC, u.name ASC`,
    params
  );
  return rows;
}

/**
 * Report query: every event with its number of Registered registrations,
 * produced by one grouped query (SDD 5.3.4). Events without registrations are
 * kept with a count of 0 (LEFT JOIN).
 */
async function eventReportRows(db) {
  const [rows] = await db.execute(
    `SELECT e.event_id, e.title, e.event_date, e.event_time, e.location, e.category, e.capacity,
            COUNT(r.registration_id) AS registration_count
     FROM event e
     LEFT JOIN registration r ON r.event_id = e.event_id AND r.status = 'Registered'
     GROUP BY e.event_id, e.title, e.event_date, e.event_time, e.location, e.category, e.capacity
     ORDER BY e.event_date ASC, e.event_time ASC, e.event_id ASC`
  );
  return rows.map((row) => ({ ...row, registration_count: Number(row.registration_count) }));
}

module.exports = {
  findActive, insert, findById, markCancelled, findActiveForStudent, countRegistered,
  deleteCancelledForEvent, findRegisteredForAdmin, eventReportRows,
};
