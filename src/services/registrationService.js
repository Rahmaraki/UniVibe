/**
 * RegistrationService – Register for Event, Cancel Registration, View
 * Registered Events (SDD 5.9, 5.10, 5.18) and the administrator's read-only
 * Manage Student Registrations view (SDD 5.2).
 */
const { pool, withTransaction } = require('../config/db');
const eventRepository = require('../repositories/eventRepository');
const registrationRepository = require('../repositories/registrationRepository');
const { AppError } = require('../utils/http');
const { MESSAGES } = require('../utils/constants');
const { hasStarted, toDateTimeString } = require('../utils/datetime');

/**
 * Registers the student for an event (FR-STU-EREG-03 to 11, 13).
 *
 * Everything happens inside one transaction. The event row is locked first
 * (SELECT ... FOR UPDATE), so concurrent requests for the same event are
 * processed one after another and capacity can never be exceeded
 * (FR-STU-EREG-08). The registration insert and the seat decrement are
 * committed together or not at all (FR-STU-EREG-09).
 */
async function register(studentId, eventId) {
  return withTransaction(async (conn) => {
    const event = await eventRepository.findById(conn, eventId, { forUpdate: true });
    if (!event) throw new AppError(404, MESSAGES.EVENT_NOT_AVAILABLE);

    if (hasStarted(event.event_date, event.event_time)) {
      throw new AppError(409, MESSAGES.REGISTRATION_CLOSED);
    }
    if (await registrationRepository.findActive(conn, studentId, eventId)) {
      throw new AppError(409, MESSAGES.ALREADY_REGISTERED);
    }
    if (event.available_seats <= 0) {
      throw new AppError(409, MESSAGES.EVENT_FULL);
    }

    const registrationId = await registrationRepository.insert(conn, {
      studentId,
      eventId,
      registrationDatetime: toDateTimeString(new Date()),
    });

    // Decrement only if a seat is still free; otherwise roll everything back.
    if (!(await eventRepository.takeSeat(conn, eventId))) {
      throw new AppError(409, MESSAGES.EVENT_FULL);
    }

    return { registrationId, eventId, title: event.title };
  });
}

/**
 * Cancels the student's active registration (FR-STU-CREG-03 to 12).
 * Status change and seat release are committed together (FR-STU-CREG-07).
 */
async function cancel(studentId, registrationId) {
  return withTransaction(async (conn) => {
    const registration = await registrationRepository.findById(conn, registrationId, { forUpdate: true });

    // A registration of another student is treated as not found, so its
    // existence is not revealed (FR-STU-CREG-03).
    if (!registration || registration.student_id !== studentId) {
      throw new AppError(404, 'This registration was not found in your account.');
    }
    if (registration.status !== 'Registered') {
      throw new AppError(409, 'This registration is not active, so it cannot be cancelled.');
    }

    const event = await eventRepository.findById(conn, registration.event_id, { forUpdate: true });
    if (!event) throw new AppError(404, MESSAGES.EVENT_NOT_AVAILABLE);
    if (hasStarted(event.event_date, event.event_time)) {
      throw new AppError(409, MESSAGES.CANCELLATION_NOT_ALLOWED);
    }

    if (!(await registrationRepository.markCancelled(conn, registrationId))) {
      throw new AppError(409, 'This registration is not active, so it cannot be cancelled.');
    }
    if (!(await eventRepository.releaseSeat(conn, event.event_id))) {
      // Seat count already equals capacity: data is inconsistent, so undo.
      throw new Error(`Seat count of event ${event.event_id} could not be increased.`);
    }

    return { registrationId, eventId: event.event_id, title: event.title };
  });
}

/** My Registered Events – active registrations only (FR-STU-VREG-03, 04). */
async function listForStudent(studentId) {
  const rows = await registrationRepository.findActiveForStudent(pool, studentId);
  return rows.map((row) => {
    const started = hasStarted(row.event_date, row.event_time);
    return {
      registrationId: row.registration_id,
      registeredAt: row.registration_datetime,
      event: {
        id: row.event_id,
        title: row.title,
        date: row.event_date,
        time: row.event_time,
        location: row.location,
        category: row.category,
      },
      // The cancel button is offered only while cancellation is allowed (SRS 4.1.3).
      canCancel: !started,
    };
  });
}

/** Whether the student currently holds an active registration for the event. */
async function findActiveForEvent(studentId, eventId) {
  const row = await registrationRepository.findActive(pool, studentId, eventId);
  return row ? row.registration_id : null;
}

/**
 * Manage Student Registrations (FR-ADM-REG-01 to 05). Returns the event list
 * for the selection field and the Registered registrations, optionally for one
 * event. Nothing is modified.
 */
async function listForAdmin(eventId) {
  const events = await eventRepository.findAllForAdmin(pool);
  let selectedEvent = null;
  if (eventId) {
    selectedEvent = events.find((event) => event.event_id === eventId) || null;
    if (!selectedEvent) throw new AppError(404, MESSAGES.EVENT_NOT_FOUND_ADMIN);
  }
  const rows = await registrationRepository.findRegisteredForAdmin(pool, eventId);
  return {
    events: events.map((e) => ({
      id: e.event_id, title: e.title, date: e.event_date, registeredCount: Number(e.registered_count),
    })),
    selectedEvent: selectedEvent && {
      id: selectedEvent.event_id,
      title: selectedEvent.title,
      date: selectedEvent.event_date,
      time: selectedEvent.event_time,
      location: selectedEvent.location,
      capacity: selectedEvent.capacity,
    },
    registrations: rows.map((row) => ({
      registrationId: row.registration_id,
      registeredAt: row.registration_datetime,
      eventId: row.event_id,
      eventTitle: row.title,
      eventDate: row.event_date,
      studentName: row.student_name,
      studentEmail: row.student_email,
    })),
  };
}

module.exports = { register, cancel, listForStudent, findActiveForEvent, listForAdmin };
