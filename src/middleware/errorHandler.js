/**
 * Central error handling (NFR-REL-03, NFR-AVL-02).
 *
 *  - AppError: an expected outcome (validation, business rule) – its status
 *    and message are returned as they are.
 *  - Database unavailable: 503 with a message saying the service is down.
 *  - Anything else: 500 with the operation-specific failure message set by
 *    the route (e.g. "The account could not be created."). Internal details
 *    are logged on the server and never sent to the browser.
 */
const path = require('path');
const { AppError } = require('../utils/http');
const { MESSAGES } = require('../utils/constants');

const DB_UNAVAILABLE_CODES = new Set([
  'ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EHOSTUNREACH', 'PROTOCOL_CONNECTION_LOST',
  'ER_ACCESS_DENIED_ERROR', 'ER_BAD_DB_ERROR', 'ER_CON_COUNT_ERROR', 'POOL_CLOSED',
]);

function isDatabaseUnavailable(error) {
  return Boolean(error && (DB_UNAVAILABLE_CODES.has(error.code) || error.fatal));
}

function notFound(req, res) {
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ message: 'The requested resource was not found.' });
  }
  return res.status(404).sendFile(path.join(__dirname, '..', '..', 'public', '404.html'));
}

// eslint-disable-next-line no-unused-vars
function errorHandler(error, req, res, next) {
  if (error instanceof AppError) {
    return res.status(error.status).json({ message: error.message, errors: error.errors });
  }

  // Malformed JSON body sent to the API.
  if (error.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'The request could not be read. Please try again.' });
  }

  const failMessage = req.failMessage || 'The request could not be completed. Please try again later.';

  if (isDatabaseUnavailable(error)) {
    console.error(`[db] ${req.method} ${req.originalUrl}: ${error.code || error.message}`);
    const base = failMessage.replace(/\s*Please try again( later)?\.$/, '');
    return res.status(503).json({ message: `${base} ${MESSAGES.DATABASE_UNAVAILABLE}` });
  }

  console.error(`[error] ${req.method} ${req.originalUrl}`, error);
  return res.status(500).json({ message: failMessage });
}

module.exports = { errorHandler, notFound, isDatabaseUnavailable };
