/**
 * HTTP helpers: an application error type and an async wrapper for Express
 * route handlers.
 */

/**
 * An expected, user-facing error. `status` becomes the HTTP status code and
 * `message` is shown to the user. `errors` optionally maps form field names to
 * field-specific messages (FR-STU-REG-11, FR-ADM-ADD-10).
 */
class AppError extends Error {
  constructor(status, message, errors) {
    super(message);
    this.name = 'AppError';
    this.status = status;
    if (errors && Object.keys(errors).length) this.errors = errors;
  }
}

/**
 * Wraps an async route handler so rejected promises reach the error handler.
 * `failMessage` is the message shown when an unexpected (system or database)
 * error occurs in this specific operation, e.g. "The account could not be created."
 */
function handle(fn, failMessage) {
  return (req, res, next) => {
    req.failMessage = failMessage;
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

/** Parses a positive integer route/query parameter; returns null when invalid. */
function parseId(value) {
  if (typeof value === 'number' && Number.isInteger(value) && value > 0) return value;
  if (typeof value !== 'string' || !/^\d{1,10}$/.test(value)) return null;
  const id = Number(value);
  return id > 0 ? id : null;
}

module.exports = { AppError, handle, parseId };
