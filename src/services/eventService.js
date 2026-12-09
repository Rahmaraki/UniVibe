/**
 * EventService – public event discovery (Browse, Search, Filter, View Event
 * Details) and administrator event management (Add, Edit, Delete).
 * SDD 5.1, 5.4, 5.5, 5.11, 5.12, 5.13, 5.16.
 */
const { pool, withTransaction } = require('../config/db');
const eventRepository = require('../repositories/eventRepository');
const registrationRepository = require('../repositories/registrationRepository');
const { AppError } = require('../utils/http');
const { MESSAGES } = require('../utils/constants');
const { validateEvent, validateEventQuery } = require('../utils/validation');
const { toDateString, hasStarted, normalizeTime } = require('../utils/datetime');

// ---------------------------------------------------------------------------
// Public (no login required)
// ---------------------------------------------------------------------------

/** Shapes an event row for student pages. Never contains seat numbers. */
function toPublicEvent(row) {
  const started = hasStarted(row.event_date, row.event_time);
  return {
    id: row.event_id,
    title: row.title,
    description: row.description,
    date: row.event_date,
    time: row.event_time,
    location: row.location,
    category: row.category,
    // Non-numeric availability label only (FR-STU-EREG-12).
    status: started ? 'closed' : Number(row.is_full) ? 'full' : 'open',
  };
}

/**
 * Browse / Search / Filter (FR-BE-02, FR-SE-03, FR-FE-01 to 03).
 * By default only upcoming events are listed; `includePast` shows all.
 */
async function listPublicEvents(query) {
  const { value, errors } = validateEventQuery(query);
  if (Object.keys(errors).length) throw new AppError(400, Object.values(errors)[0], errors);

  const rows = await eventRepository.findPublic(pool, {
    search: value.search,
    category: value.category,
    date: value.date,
    fromDate: value.includePast || value.date ? null : toDateString(new Date()),
  });
  return rows.map(toPublicEvent);
}

/** View Event Details (FR-VED-01 to 04). */
async function getPublicEvent(eventId) {
  const row = await eventRepository.findPublicById(pool, eventId);
  if (!row) throw new AppError(404, MESSAGES.EVENT_NOT_AVAILABLE);
  return toPublicEvent(row);
}

// ---------------------------------------------------------------------------
// Administrator
// ---------------------------------------------------------------------------

function toAdminEvent(row) {
  return {
    id: row.event_id,
    title: row.title,
    description: row.description,
    date: row.event_date,
    time: row.event_time,
    location: row.location,
    category: row.category,
    capacity: row.capacity,
    availableSeats: row.available_seats,
    registeredCount: row.registered_count !== undefined ? Number(row.registered_count) : undefined,
    hasStarted: hasStarted(row.event_date, row.event_time),
  };
}

async function listAdminEvents() {
  const rows = await eventRepository.findAllForAdmin(pool);
  return rows.map(toAdminEvent);
}

async function getAdminEvent(eventId) {
  const row = await eventRepository.findById(pool, eventId);
  if (!row) throw new AppError(404, MESSAGES.EVENT_NOT_FOUND_ADMIN);
  const registeredCount = await registrationRepository.countRegistered(pool, eventId);
  return toAdminEvent({ ...row, registered_count: registeredCount });
}

/** Add Event (FR-ADM-ADD-01 to 11). */
async function createEvent(adminId, body) {
  const { value, errors } = validateEvent(body, { checkDateTime: true });
  if (Object.keys(errors).length) {
    throw new AppError(400, 'The event was not created. Please correct the highlighted fields.', errors);
  }
  const eventId = await eventRepository.insert(pool, { ...value, createdBy: adminId });
  return getAdminEvent(eventId);
}

/**
 * Edit Event (FR-ADM-EDT-01 to 12), following SDD 5.1.4:
 * validate, then in one transaction lock the event, count Registered
 * registrations, reject a capacity below that count, update the event and
 * recalculate available_seats. Registrations are never modified.
 */
async function updateEvent(eventId, body) {
  const current = await eventRepository.findById(pool, eventId);
  if (!current) throw new AppError(404, MESSAGES.EVENT_NOT_FOUND_ADMIN);

  // Rule V4: the past-date check applies only when the date or time changed.
  const submittedDate = String(body.eventDate ?? '').trim();
  const submittedTime = String(body.eventTime ?? '').trim();
  const dateOrTimeChanged = submittedDate !== current.event_date
    || (submittedTime.length === 5 ? normalizeTime(submittedTime) : submittedTime) !== current.event_time;

  const { value, errors } = validateEvent(body, { checkDateTime: dateOrTimeChanged });
  if (Object.keys(errors).length) {
    throw new AppError(400, 'The changes were not saved. Please correct the highlighted fields.', errors);
  }

  await withTransaction(async (conn) => {
    const locked = await eventRepository.findById(conn, eventId, { forUpdate: true });
    if (!locked) throw new AppError(404, MESSAGES.EVENT_NOT_FOUND_ADMIN);

    const registeredCount = await registrationRepository.countRegistered(conn, eventId);
    if (value.capacity < registeredCount) {
      const message = `The capacity cannot be lower than the number of registered students (${registeredCount}).`;
      throw new AppError(400, message, { capacity: message });
    }

    await eventRepository.update(conn, eventId, {
      ...value,
      availableSeats: value.capacity - registeredCount,
    });
  });

  return getAdminEvent(eventId);
}

/**
 * Delete Event (FR-ADM-DEL-01 to 08), following SDD 5.5.3: refuse when any
 * Registered registration exists; otherwise delete the Cancelled
 * registrations and the event in one transaction.
 */
async function deleteEvent(eventId) {
  return withTransaction(async (conn) => {
    const event = await eventRepository.findById(conn, eventId, { forUpdate: true });
    if (!event) throw new AppError(404, MESSAGES.EVENT_NOT_FOUND_ADMIN);

    const registeredCount = await registrationRepository.countRegistered(conn, eventId);
    if (registeredCount > 0) throw new AppError(409, MESSAGES.EVENT_HAS_ACTIVE_REGISTRATIONS);

    await registrationRepository.deleteCancelledForEvent(conn, eventId);
    await eventRepository.remove(conn, eventId);
    return { id: eventId, title: event.title };
  });
}

module.exports = {
  listPublicEvents, getPublicEvent, listAdminEvents, getAdminEvent, createEvent, updateEvent, deleteEvent,
};
