/**
 * Shared constants: roles, statuses, the predefined event category list and
 * the exact user-facing messages required by the SRS.
 */

const ROLES = Object.freeze({ STUDENT: 'Student', ADMIN: 'Administrator' });

const REGISTRATION_STATUS = Object.freeze({ REGISTERED: 'Registered', CANCELLED: 'Cancelled' });

// One fixed list used by Add Event, Edit Event and Filter Events (SDD 8.3, FR-ADM-ADD-04).
const EVENT_CATEGORIES = Object.freeze(['Academic', 'Workshops', 'Cultural', 'Sports', 'Social', 'Other']);

// Messages whose exact wording is specified in the SRS.
const MESSAGES = Object.freeze({
  INVALID_CREDENTIALS: 'Invalid email or password',
  LOGIN_FIELDS_REQUIRED: 'Please enter your email address and password.',
  ALREADY_REGISTERED: 'You are already registered for this event.',
  EVENT_FULL: 'This event is full.',
  REGISTRATION_CLOSED: 'Registration is closed for this event.',
  CANCELLATION_NOT_ALLOWED: 'Cancellation is not allowed for this event.',
  EVENT_HAS_ACTIVE_REGISTRATIONS: 'This event has active registrations and cannot be deleted.',
  EVENT_NOT_AVAILABLE: 'This event is no longer available.',
  EVENT_NOT_FOUND_ADMIN: 'This event no longer exists. The events list has been refreshed.',
  LOGIN_REQUIRED: 'Please log in to continue.',
  ACCESS_DENIED: 'Access denied. This page is available to administrators only.',
  DATABASE_UNAVAILABLE: 'The database service is unavailable right now. Please try again later.',
});

module.exports = { ROLES, REGISTRATION_STATUS, EVENT_CATEGORIES, MESSAGES };
