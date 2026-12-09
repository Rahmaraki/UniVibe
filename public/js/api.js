/**
 * Small wrapper around fetch() for calling the UniVibe API.
 *
 * Every response is JSON. On failure an ApiError is thrown carrying the
 * HTTP status, the server's message and any field errors, so pages can show
 * them next to the right inputs. When the server says the user must log in,
 * the browser is sent to the right login page (FR-STU-LOG-07, FR-ADM-LOG-08).
 */

export class ApiError extends Error {
  constructor(status, message, errors = {}, redirect = null) {
    super(message);
    this.status = status;
    this.errors = errors || {};
    this.redirect = redirect;
  }
}

const NETWORK_MESSAGE = 'The server could not be reached. Check that UniVibe is running and try again.';

export async function request(method, url, body, { redirectOnAuth = true } = {}) {
  let response;
  try {
    response = await fetch(url, {
      method,
      credentials: 'same-origin',
      headers: body !== undefined ? { 'Content-Type': 'application/json', Accept: 'application/json' } : { Accept: 'application/json' },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (networkError) {
    throw new ApiError(0, NETWORK_MESSAGE);
  }

  let data = {};
  const type = response.headers.get('Content-Type') || '';
  if (type.includes('application/json')) {
    try { data = await response.json(); } catch { data = {}; }
  }

  if (!response.ok) {
    const error = new ApiError(response.status, data.message || `Request failed (${response.status}).`, data.errors, data.redirect);
    if (response.status === 401 && data.redirect && redirectOnAuth) {
      const next = encodeURIComponent(window.location.pathname + window.location.search);
      window.location.href = `${data.redirect}?next=${next}`;
    }
    throw error;
  }
  return data;
}

export const api = {
  get: (url, options) => request('GET', url, undefined, options),
  post: (url, body, options) => request('POST', url, body ?? {}, options),
  put: (url, body, options) => request('PUT', url, body ?? {}, options),
  del: (url, options) => request('DELETE', url, undefined, options),
};

/**
 * Downloads a binary file (the Excel report). The file is only saved when the
 * server returns it successfully; otherwise the server's message is thrown
 * and no file is downloaded (STS TC-REP-09).
 */
export async function downloadFile(url, fallbackName) {
  let response;
  try {
    response = await fetch(url, { credentials: 'same-origin' });
  } catch {
    throw new ApiError(0, NETWORK_MESSAGE);
  }
  const type = response.headers.get('Content-Type') || '';
  if (!response.ok || type.includes('application/json')) {
    let data = {};
    try { data = await response.json(); } catch { data = {}; }
    if (response.status === 401 && data.redirect) window.location.href = data.redirect;
    throw new ApiError(response.status, data.message || 'The file could not be downloaded.');
  }
  const blob = await response.blob();
  const disposition = response.headers.get('Content-Disposition') || '';
  const match = disposition.match(/filename="?([^"]+)"?/);
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.download = match ? match[1] : fallbackName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}
