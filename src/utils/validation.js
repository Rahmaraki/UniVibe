/**
 * Server-side input validation and sanitization (NFR-SEC-04).
 *
 * Every validator returns an `errors` object that maps a field name to a
 * message. An empty object means the input is valid. The browser runs the
 * same rules for immediate feedback (public/js/validation.js), but the server
 * is always the final authority.
 */
const { EVENT_CATEGORIES } = require('./constants');
const { toDateString, normalizeTime, hasStarted } = require('./datetime');

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_PATTERN = /^\+?\d{7,15}$/; // digits only, optional leading "+" (FR-STU-PRF-05)
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;
const MIN_PASSWORD_LENGTH = 8;
const MAX_CAPACITY = 100000;

/**
 * Converts any input value to a trimmed string and removes control characters.
 * Output is always HTML-escaped by the browser before display, so stored text
 * such as "<script>" is shown as plain text and never executed.
 */
function clean(value) {
  if (value === undefined || value === null) return '';
  // eslint-disable-next-line no-control-regex
  return String(value).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '').trim();
}

/** Like clean() but keeps the value exactly (passwords may contain spaces). */
function raw(value) {
  return value === undefined || value === null ? '' : String(value);
}

function normalizeEmail(value) {
  return clean(value).toLowerCase();
}

function isValidEmail(email) {
  return email.length <= 150 && EMAIL_PATTERN.test(email);
}

/** Checks that a YYYY-MM-DD string is a real calendar date. */
function isValidDate(value) {
  if (!DATE_PATTERN.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

function isValidTime(value) {
  return TIME_PATTERN.test(value);
}

// ---------------------------------------------------------------------------
// Student account
// ---------------------------------------------------------------------------

/** Student Registration (FR-STU-REG-02 to FR-STU-REG-05, FR-STU-REG-11). */
function validateRegistration(body) {
  const value = {
    name: clean(body.name),
    email: normalizeEmail(body.email),
    password: raw(body.password),
    confirmPassword: raw(body.confirmPassword),
  };
  const errors = {};

  if (!value.name) errors.name = 'Name is required.';
  else if (value.name.length > 100) errors.name = 'Name must be 100 characters or fewer.';

  if (!value.email) errors.email = 'Email is required.';
  else if (!isValidEmail(value.email)) errors.email = 'Please enter a valid email address.';

  if (!value.password) errors.password = 'Password is required.';
  else if (value.password.length < MIN_PASSWORD_LENGTH) errors.password = 'Password must be at least 8 characters.';
  else if (value.password.length > 72) errors.password = 'Password must be 72 characters or fewer.';

  if (!value.confirmPassword) errors.confirmPassword = 'Confirm Password is required.';
  else if (value.password && value.password !== value.confirmPassword) errors.confirmPassword = 'Passwords do not match.';

  return { value, errors };
}

/** Student and administrator login (FR-STU-LOG-02, FR-ADM-LOG-02). */
function validateLogin(body) {
  const value = { email: normalizeEmail(body.email), password: raw(body.password) };
  const errors = {};
  if (!value.email) errors.email = 'Email is required.';
  if (!value.password) errors.password = 'Password is required.';
  return { value, errors };
}

/** Update name and phone number (FR-STU-PRF-05). The email is never read. */
function validateProfile(body) {
  const value = {
    name: clean(body.name),
    phoneNumber: clean(body.phoneNumber).replace(/\s+/g, ''),
  };
  const errors = {};
  if (!value.name) errors.name = 'Name is required.';
  else if (value.name.length > 100) errors.name = 'Name must be 100 characters or fewer.';

  if (value.phoneNumber && !PHONE_PATTERN.test(value.phoneNumber)) {
    errors.phoneNumber = 'Phone number may contain digits only, with an optional leading +.';
  }
  return { value, errors };
}

/** Change password (FR-STU-PRF-07, FR-STU-PRF-09). */
function validatePasswordChange(body) {
  const value = {
    currentPassword: raw(body.currentPassword),
    newPassword: raw(body.newPassword),
    confirmNewPassword: raw(body.confirmNewPassword),
  };
  const errors = {};
  if (!value.currentPassword) errors.currentPassword = 'Current password is required.';
  if (!value.newPassword) errors.newPassword = 'New password is required.';
  else if (value.newPassword.length < MIN_PASSWORD_LENGTH) errors.newPassword = 'New password must be at least 8 characters.';
  else if (value.newPassword.length > 72) errors.newPassword = 'New password must be 72 characters or fewer.';
  if (!value.confirmNewPassword) errors.confirmNewPassword = 'Please confirm the new password.';
  else if (value.newPassword && value.newPassword !== value.confirmNewPassword) errors.confirmNewPassword = 'New passwords do not match.';
  return { value, errors };
}

// ---------------------------------------------------------------------------
// Events
// ---------------------------------------------------------------------------

/**
 * Add Event / Edit Event validation (FR-ADM-ADD-03 to 06, FR-ADM-EDT-04).
 *
 * @param body        request body
 * @param options.checkDateTime  whether the date/time must not be in the past.
 *        Always true for Add Event; for Edit Event only when the date or the
 *        time was changed (SDD 5.1.3 rule V4).
 */
function validateEvent(body, { checkDateTime = true, now = new Date() } = {}) {
  const value = {
    title: clean(body.title),
    description: clean(body.description),
    eventDate: clean(body.eventDate),
    eventTime: clean(body.eventTime),
    location: clean(body.location),
    category: clean(body.category),
    capacity: clean(body.capacity),
  };
  const errors = {};

  if (!value.title) errors.title = 'Title is required.';
  else if (value.title.length > 150) errors.title = 'Title must be 150 characters or fewer.';

  if (!value.description) errors.description = 'Description is required.';
  else if (value.description.length > 5000) errors.description = 'Description must be 5000 characters or fewer.';

  if (!value.eventDate) errors.eventDate = 'Date is required.';
  else if (!isValidDate(value.eventDate)) errors.eventDate = 'Please enter a valid date.';

  if (!value.eventTime) errors.eventTime = 'Time is required.';
  else if (!isValidTime(value.eventTime)) errors.eventTime = 'Please enter a valid time.';
  else value.eventTime = normalizeTime(value.eventTime);

  if (!value.location) errors.location = 'Location is required.';
  else if (value.location.length > 150) errors.location = 'Location must be 150 characters or fewer.';

  if (!value.category) errors.category = 'Please select a category.';
  else if (!EVENT_CATEGORIES.includes(value.category)) errors.category = 'Please select a category from the list.';

  if (!value.capacity) {
    errors.capacity = 'Capacity is required.';
  } else if (!/^\d+$/.test(value.capacity)) {
    errors.capacity = 'Capacity must be a whole number greater than zero.';
  } else {
    const capacity = Number(value.capacity);
    if (capacity < 1) errors.capacity = 'Capacity must be a whole number greater than zero.';
    else if (capacity > MAX_CAPACITY) errors.capacity = `Capacity cannot be more than ${MAX_CAPACITY}.`;
    else value.capacity = capacity;
  }

  // The date and time must not be earlier than the current date and time.
  if (checkDateTime && !errors.eventDate && !errors.eventTime) {
    const today = toDateString(now);
    if (value.eventDate < today) {
      errors.eventDate = 'The event date is not valid: it cannot be earlier than today.';
    } else if (hasStarted(value.eventDate, value.eventTime, now)) {
      errors.eventTime = 'The event time is not valid: it cannot be earlier than the current time.';
    }
  }

  return { value, errors };
}

/** Filter/search query validation for GET /api/events (SDD 5.12.6). */
function validateEventQuery(query) {
  const value = {
    search: clean(query.search).slice(0, 100),
    category: clean(query.category),
    date: clean(query.date),
    includePast: query.includePast === 'true' || query.includePast === '1',
  };
  const errors = {};
  if (value.category && !EVENT_CATEGORIES.includes(value.category)) errors.category = 'Please select a valid category.';
  if (value.date && !isValidDate(value.date)) errors.date = 'Please select a valid date.';
  return { value, errors };
}

module.exports = {
  clean,
  normalizeEmail,
  isValidEmail,
  isValidDate,
  isValidTime,
  validateRegistration,
  validateLogin,
  validateProfile,
  validatePasswordChange,
  validateEvent,
  validateEventQuery,
  MIN_PASSWORD_LENGTH,
};
