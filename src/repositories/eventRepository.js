/**
 * EventRepository – all SQL for the `event` table.
 *
 * Public queries never select `capacity` or `available_seats`, so the numeric
 * seat count cannot reach a student page (FR-STU-EREG-12). They only expose a
 * boolean `is_full` so the details page can explain why registration is not
 * possible.
 */

const PUBLIC_COLUMNS = `
  e.event_id, e.title, e.description, e.event_date, e.event_time,
  e.location, e.category, (e.available_seats <= 0) AS is_full`;

const ADMIN_COLUMNS = `
  e.event_id, e.title, e.description, e.event_date, e.event_time, e.location,
  e.category, e.capacity, e.available_seats, e.created_by`;

/** Escapes LIKE wildcards so a keyword such as "100%" is matched literally. */
function likePattern(keyword) {
  return `%${keyword.replace(/[\\%_]/g, (ch) => `\\${ch}`)}%`;
}

/**
 * Browse / Search / Filter events (FR-BE-02, FR-SE-03, FR-FE-03).
 * - search:   keyword matched against the title and description (SDD 5.11.3)
 * - category: exact category
 * - date:     exact event date
 * - fromDate: when set, only events on or after this date (upcoming events)
 */
async function findPublic(db, { search, category, date, fromDate } = {}) {
  const where = [];
  const params = [];
  if (search) {
    // Backslash is MySQL's default LIKE escape character (see likePattern).
    where.push('(e.title LIKE ? OR e.description LIKE ?)');
    params.push(likePattern(search), likePattern(search));
  }
  if (category) {
    where.push('e.category = ?');
    params.push(category);
  }
  if (date) {
    where.push('e.event_date = ?');
    params.push(date);
  }
  if (fromDate) {
    where.push('e.event_date >= ?');
    params.push(fromDate);
  }
  const sql = `SELECT ${PUBLIC_COLUMNS} FROM event e
    ${where.length ? `WHERE ${where.join(' AND ')}` : ''}
    ORDER BY e.event_date ASC, e.event_time ASC, e.event_id ASC`;
  const [rows] = await db.execute(sql, params);
  return rows;
}

async function findPublicById(db, eventId) {
  const [rows] = await db.execute(`SELECT ${PUBLIC_COLUMNS} FROM event e WHERE e.event_id = ?`, [eventId]);
  return rows[0] || null;
}

/**
 * Reads one event with its seat data. With `forUpdate` the row is locked until
 * the surrounding transaction ends (SELECT ... FOR UPDATE), which serializes
 * concurrent registrations for the same event (FR-STU-EREG-08).
 */
async function findById(db, eventId, { forUpdate = false } = {}) {
  const [rows] = await db.execute(
    `SELECT ${ADMIN_COLUMNS} FROM event e WHERE e.event_id = ?${forUpdate ? ' FOR UPDATE' : ''}`,
    [eventId]
  );
  return rows[0] || null;
}

/** Administrator events list with the current number of Registered registrations. */
async function findAllForAdmin(db) {
  const [rows] = await db.execute(
    `SELECT ${ADMIN_COLUMNS},
       (SELECT COUNT(*) FROM registration r
          WHERE r.event_id = e.event_id AND r.status = 'Registered') AS registered_count
     FROM event e
     ORDER BY e.event_date DESC, e.event_time DESC, e.event_id DESC`
  );
  return rows;
}

/** Inserts a new event with available_seats = capacity (FR-ADM-ADD-07). */
async function insert(db, event) {
  const [result] = await db.execute(
    `INSERT INTO event
       (created_by, title, description, event_date, event_time, location, category, capacity, available_seats)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      event.createdBy, event.title, event.description, event.eventDate, event.eventTime,
      event.location, event.category, event.capacity, event.capacity,
    ]
  );
  return result.insertId;
}

/** Updates an event; available_seats is supplied already recalculated (FR-ADM-EDT-06). */
async function update(db, eventId, event) {
  const [result] = await db.execute(
    `UPDATE event
       SET title = ?, description = ?, event_date = ?, event_time = ?, location = ?,
           category = ?, capacity = ?, available_seats = ?
     WHERE event_id = ?`,
    [
      event.title, event.description, event.eventDate, event.eventTime, event.location,
      event.category, event.capacity, event.availableSeats, eventId,
    ]
  );
  return result.affectedRows;
}

/**
 * Takes one seat only while at least one is left. Returns false when no row
 * was changed, i.e. the event became full – a second safety net next to the
 * row lock and the CHECK constraint.
 */
async function takeSeat(db, eventId) {
  const [result] = await db.execute(
    'UPDATE event SET available_seats = available_seats - 1 WHERE event_id = ? AND available_seats > 0',
    [eventId]
  );
  return result.affectedRows === 1;
}

/** Releases one seat, never above the capacity (FR-STU-CREG-06). */
async function releaseSeat(db, eventId) {
  const [result] = await db.execute(
    'UPDATE event SET available_seats = available_seats + 1 WHERE event_id = ? AND available_seats < capacity',
    [eventId]
  );
  return result.affectedRows === 1;
}

async function remove(db, eventId) {
  const [result] = await db.execute('DELETE FROM event WHERE event_id = ?', [eventId]);
  return result.affectedRows;
}

module.exports = {
  findPublic, findPublicById, findById, findAllForAdmin, insert, update, takeSeat, releaseSeat, remove,
};
