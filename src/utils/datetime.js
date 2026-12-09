/**
 * Date and time helpers. Event dates/times are stored as MySQL DATE and TIME
 * and are interpreted in the server's local time zone (the university campus).
 */

const pad = (n) => String(n).padStart(2, '0');

/** Formats a JS Date as "YYYY-MM-DD" in local time. */
function toDateString(date) {
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Formats a JS Date as "HH:MM:SS" in local time. */
function toTimeString(date) {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

/** Formats a JS Date as a MySQL DATETIME string "YYYY-MM-DD HH:MM:SS". */
function toDateTimeString(date = new Date()) {
  return `${toDateString(date)} ${toTimeString(date)}`;
}

/** Normalizes "HH:MM" or "HH:MM:SS" to "HH:MM:SS". */
function normalizeTime(time) {
  return time.length === 5 ? `${time}:00` : time;
}

/** Builds a local Date for an event's start from its DATE and TIME strings. */
function eventStart(eventDate, eventTime) {
  const [y, m, d] = eventDate.split('-').map(Number);
  const [hh, mm, ss = 0] = normalizeTime(eventTime).split(':').map(Number);
  return new Date(y, m - 1, d, hh, mm, ss);
}

/** True when the event's start date and time have been reached or passed. */
function hasStarted(eventDate, eventTime, now = new Date()) {
  return eventStart(eventDate, eventTime).getTime() <= now.getTime();
}

module.exports = { toDateString, toTimeString, toDateTimeString, normalizeTime, eventStart, hasStarted };
