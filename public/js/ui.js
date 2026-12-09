/**
 * Shared user-interface helpers: icons, safe HTML escaping, date/time
 * formatting, the navigation bar, the admin sidebar, toasts, form error
 * display and the confirmation dialog.
 *
 * All text that comes from the server is passed through escapeHtml() (or set
 * with textContent) before it is placed in the page, so user-entered text such
 * as "<script>" is always shown as plain text (NFR-SEC-04, STS TC-ADD-26).
 */
import { api } from './api.js';

// ---------------------------------------------------------------------------
// Icons (inline SVG, stroke style)
// ---------------------------------------------------------------------------
const ICON_PATHS = {
  logo: '<path d="M6.5 5.5v6.5a5.5 5.5 0 0 0 11 0V8.5" stroke="#fff" stroke-width="2.4"/><circle cx="12" cy="12" r="1.7" fill="#1fc8a6" stroke="none"/><circle cx="17.5" cy="4.6" r="2.6" fill="#1fc8a6" stroke="none"/>',
  calendar: '<rect x="3" y="4.5" width="18" height="16" rx="2.5"/><path d="M3 9.5h18M8 2.5v4M16 2.5v4"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  pin: '<path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21Z"/><circle cx="12" cy="9.5" r="2.5"/>',
  tag: '<path d="M3 12V4h8l10 10-8 8L3 12Z"/><circle cx="7.5" cy="7.5" r="1.5"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  arrowLeft: '<path d="M19 12H5M11 18l-6-6 6-6"/>',
  arrowRight: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 4.5-6 8-6s6.5 2 8 6"/>',
  logout: '<path d="M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 17l5-5-5-5M15 12H3"/>',
  ticket: '<path d="M3 8a2 2 0 0 0 2-2h14a2 2 0 0 0 2 2v2a2 2 0 0 0 0 4v2a2 2 0 0 0-2 2H5a2 2 0 0 0-2-2v-2a2 2 0 0 0 0-4V8Z"/><path d="M14 6v12" stroke-dasharray="2 2.5"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  checkCircle: '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 3 3 5-6"/>',
  alert: '<circle cx="12" cy="12" r="9"/><path d="M12 7.5v5.5M12 16.5v.5"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.5"/>',
  x: '<path d="M6 6l12 12M18 6 6 18"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  edit: '<path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16v4Z"/><path d="m13.5 6.5 4 4"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 12a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2l1-12M9 7V4h6v3"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c1-3.5 3.5-5.5 6.5-5.5s5.5 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.5c2 .8 3.2 2.6 3.8 5.5"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M4 20h16"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff: '<path d="M3 3l18 18M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.8 9.8 0 0 0 4.4-1"/><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  shield: '<path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6l-8-3Z"/><path d="m9 12 2 2 4-4"/>',
  sparkle: '<path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6"/>',
  filter: '<path d="M4 5h16l-6 8v5l-4 2v-7L4 5Z"/>',
  external: '<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  inbox: '<path d="M3 13h5l1.5 3h5L16 13h5"/><path d="M5 5h14l2 8v6H3v-6l2-8Z"/>',
  trophy: '<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4ZM7 6H4a3 3 0 0 0 3 4M17 6h3a3 3 0 0 1-3 4"/>',
  percent: '<path d="M19 5 5 19"/><circle cx="7" cy="7" r="2.5"/><circle cx="17" cy="17" r="2.5"/>',
  phone: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z"/>',
  mail: '<rect x="3" y="5" width="18" height="14" rx="2.5"/><path d="m4 7 8 6 8-6"/>',
};

export function icon(name, cls = 'icon') {
  return `<svg class="${cls}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[name] || ''}</svg>`;
}

// ---------------------------------------------------------------------------
// Escaping and formatting
// ---------------------------------------------------------------------------
const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (ch) => ESCAPES[ch]);
}

function parseDate(dateString) {
  const [y, m, d] = String(dateString).split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function formatDate(dateString, options = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!dateString) return '';
  return parseDate(dateString).toLocaleDateString('en-GB', options);
}

export function formatLongDate(dateString) {
  return formatDate(dateString, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
}

export function formatTime(timeString) {
  if (!timeString) return '';
  const [h, m] = timeString.split(':').map(Number);
  const suffix = h >= 12 ? 'PM' : 'AM';
  const hour = h % 12 === 0 ? 12 : h % 12;
  return `${hour}:${String(m).padStart(2, '0')} ${suffix}`;
}

export function formatDateTime(dateTimeString) {
  if (!dateTimeString) return '';
  const [datePart, timePart = ''] = dateTimeString.split(' ');
  return `${formatDate(datePart, { day: 'numeric', month: 'short', year: 'numeric' })}, ${formatTime(timePart)}`;
}

export function dateTile(dateString) {
  const date = parseDate(dateString);
  return `<div class="date-tile" aria-hidden="true">
    <span class="m">${date.toLocaleDateString('en-GB', { month: 'short' })}</span>
    <span class="d">${date.getDate()}</span>
    <span class="w">${date.toLocaleDateString('en-GB', { weekday: 'short' })}</span>
  </div>`;
}

export function categoryClass(category) {
  return `cat-${String(category || 'other').toLowerCase().replace(/[^a-z]/g, '')}`;
}

export function categoryChip(category) {
  return `<span class="cat ${categoryClass(category)}">${escapeHtml(category)}</span>`;
}

const STATUS_BADGES = {
  open: '<span class="badge badge-open">Registration open</span>',
  full: '<span class="badge badge-full">Fully booked</span>',
  closed: '<span class="badge badge-closed">Registration closed</span>',
};
export function statusBadge(status) {
  return STATUS_BADGES[status] || '';
}

export function initials(name) {
  return String(name || '?').trim().split(/\s+/).slice(0, 2).map((p) => p[0]).join('').toUpperCase();
}

export function getParam(name) {
  return new URLSearchParams(window.location.search).get(name);
}

/** Only allow redirects to pages on this site (prevents open redirects). */
export function safeNext(fallback) {
  const next = getParam('next');
  return next && next.startsWith('/') && !next.startsWith('//') ? next : fallback;
}

// ---------------------------------------------------------------------------
// Toasts
// ---------------------------------------------------------------------------
function toastRegion() {
  let region = document.querySelector('.toast-region');
  if (!region) {
    region = document.createElement('div');
    region.className = 'toast-region';
    region.setAttribute('role', 'status');
    region.setAttribute('aria-live', 'polite');
    document.body.appendChild(region);
  }
  return region;
}

export function toast(message, type = 'success', timeout = 4500) {
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  const iconName = type === 'error' ? 'alert' : type === 'info' ? 'info' : 'checkCircle';
  el.innerHTML = `${icon(iconName)}<span></span><button type="button" aria-label="Dismiss">${icon('x', 'icon icon-sm')}</button>`;
  el.querySelector('span').textContent = message;
  el.querySelector('button').addEventListener('click', () => el.remove());
  toastRegion().appendChild(el);
  setTimeout(() => el.remove(), timeout);
}

/** Toasts that must survive a page redirect (e.g. "Account created"). */
export function flashNext(message, type = 'success') {
  try { sessionStorage.setItem('univibe.flash', JSON.stringify({ message, type })); } catch { /* storage unavailable */ }
}
function showFlash() {
  try {
    const raw = sessionStorage.getItem('univibe.flash');
    if (raw) {
      sessionStorage.removeItem('univibe.flash');
      const { message, type } = JSON.parse(raw);
      toast(message, type);
    }
  } catch { /* ignore */ }
}

// ---------------------------------------------------------------------------
// Alerts inside a page
// ---------------------------------------------------------------------------
export function showAlert(container, message, type = 'error') {
  if (!container) return;
  const iconName = type === 'success' ? 'checkCircle' : type === 'info' ? 'info' : 'alert';
  container.innerHTML = `<div class="alert alert-${type}" role="${type === 'error' ? 'alert' : 'status'}">${icon(iconName)}<p></p></div>`;
  container.querySelector('p').textContent = message;
  container.classList.remove('hidden');
}

export function clearAlert(container) {
  if (container) container.innerHTML = '';
}

// ---------------------------------------------------------------------------
// Form helpers
// ---------------------------------------------------------------------------
export function formValues(form) {
  return Object.fromEntries(new FormData(form).entries());
}

export function clearFieldErrors(form) {
  form.querySelectorAll('.field.has-error').forEach((field) => field.classList.remove('has-error'));
  form.querySelectorAll('.field-error').forEach((el) => { el.textContent = ''; });
  form.querySelectorAll('[aria-invalid]').forEach((el) => el.removeAttribute('aria-invalid'));
}

/** Shows one message under each invalid field (FR-STU-REG-11, FR-ADM-ADD-10). */
export function setFieldErrors(form, errors = {}) {
  let first = null;
  Object.entries(errors).forEach(([name, message]) => {
    const input = form.elements.namedItem(name);
    const field = input && (input.closest ? input.closest('.field') : null);
    if (!field) return;
    field.classList.add('has-error');
    input.setAttribute('aria-invalid', 'true');
    let errorEl = field.querySelector('.field-error');
    if (!errorEl) {
      errorEl = document.createElement('div');
      errorEl.className = 'field-error';
      field.appendChild(errorEl);
    }
    errorEl.innerHTML = `${icon('alert', 'icon icon-sm')}<span></span>`;
    errorEl.querySelector('span').textContent = message;
    if (!first) first = input;
  });
  if (first) first.focus();
}

/** Puts a button into a loading state and returns a function that restores it. */
export function setLoading(button, label = 'Please wait…') {
  if (!button) return () => {};
  const original = button.innerHTML;
  button.disabled = true;
  button.classList.add('is-loading');
  button.innerHTML = `<span class="spinner" aria-hidden="true"></span><span>${escapeHtml(label)}</span>`;
  return () => {
    button.disabled = false;
    button.classList.remove('is-loading');
    button.innerHTML = original;
  };
}

/** Adds show/hide buttons to password inputs marked with data-reveal. */
export function enablePasswordReveal(root = document) {
  root.querySelectorAll('input[data-reveal]').forEach((input) => {
    const wrap = document.createElement('div');
    wrap.className = 'input-group';
    input.parentNode.insertBefore(wrap, input);
    wrap.appendChild(input);
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-ghost btn-icon reveal';
    btn.setAttribute('aria-label', 'Show password');
    btn.innerHTML = icon('eye');
    btn.addEventListener('click', () => {
      const show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      btn.innerHTML = icon(show ? 'eyeOff' : 'eye');
      btn.setAttribute('aria-label', show ? 'Hide password' : 'Show password');
    });
    wrap.appendChild(btn);
  });
}

// ---------------------------------------------------------------------------
// Confirmation dialog (used before cancelling a registration and deleting an
// event: FR-STU-CREG-02, FR-ADM-DEL-02)
// ---------------------------------------------------------------------------
export function confirmDialog({ title, message, detail = '', confirmLabel = 'Confirm', cancelLabel = 'Keep it', danger = true }) {
  return new Promise((resolve) => {
    const dialog = document.createElement('dialog');
    dialog.className = 'modal';
    dialog.setAttribute('aria-labelledby', 'confirm-title');
    dialog.innerHTML = `
      <div class="modal-body">
        <div class="confirm-icon ${danger ? '' : 'neutral'}">${icon(danger ? 'alert' : 'info', 'icon icon-lg')}</div>
        <h2 id="confirm-title"></h2>
        <p class="confirm-message muted"></p>
        <p class="confirm-detail"></p>
      </div>
      <div class="modal-foot">
        <button type="button" class="btn btn-secondary" data-action="cancel"></button>
        <button type="button" class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-action="confirm"></button>
      </div>`;
    dialog.querySelector('#confirm-title').textContent = title;
    dialog.querySelector('.confirm-message').textContent = message;
    const detailEl = dialog.querySelector('.confirm-detail');
    if (detail) { detailEl.innerHTML = '<strong></strong>'; detailEl.firstChild.textContent = detail; } else detailEl.remove();
    dialog.querySelector('[data-action="cancel"]').textContent = cancelLabel;
    dialog.querySelector('[data-action="confirm"]').textContent = confirmLabel;

    const close = (answer) => { dialog.close(); dialog.remove(); resolve(answer); };
    dialog.querySelector('[data-action="cancel"]').addEventListener('click', () => close(false));
    dialog.querySelector('[data-action="confirm"]').addEventListener('click', () => close(true));
    dialog.addEventListener('cancel', (event) => { event.preventDefault(); close(false); });
    document.body.appendChild(dialog);
    dialog.showModal();
    dialog.querySelector('[data-action="cancel"]').focus();
  });
}

// ---------------------------------------------------------------------------
// Session and navigation
// ---------------------------------------------------------------------------
let sessionPromise = null;
export function getSession() {
  if (!sessionPromise) {
    sessionPromise = api.get('/api/auth/session').then((data) => data.user).catch(() => null);
  }
  return sessionPromise;
}

export async function logout() {
  try {
    const data = await api.post('/api/auth/logout');
    flashNext('You have been logged out.', 'info');
    window.location.href = data.redirect || '/';
  } catch (error) {
    toast(error.message, 'error');
  }
}

const brandHtml = `<a class="brand" href="/">
  <span class="brand-mark">${icon('logo')}</span>
  <span>UniVibe<small>Be Part of Campus Life.</small></span>
</a>`;

/** Renders the student-portal header with links for the current user. */
export async function renderSiteHeader(active) {
  const header = document.getElementById('site-header');
  if (!header) return null;
  const user = await getSession();
  const link = (href, label, key, iconName) =>
    `<a href="${href}"${active === key ? ' aria-current="page"' : ''}>${icon(iconName)}${label}</a>`;

  let links = link('/', 'Events', 'events', 'calendar');
  if (user && user.role === 'Student') {
    links += link('/my-events.html', 'My Registered Events', 'my-events', 'ticket');
    links += link('/profile.html', 'Profile', 'profile', 'user');
    links += `<span class="user-chip"><span class="avatar">${escapeHtml(initials(user.name))}</span><span class="uname"></span></span>`;
    links += `<button type="button" class="nav-link" data-logout>${icon('logout')}Log out</button>`;
  } else if (user && user.role === 'Administrator') {
    links += link('/admin/events.html', 'Admin portal', 'admin', 'grid');
    links += `<button type="button" class="nav-link" data-logout>${icon('logout')}Log out</button>`;
  } else {
    links += link('/login.html', 'Log in', 'login', 'lock');
    links += `<a class="btn btn-primary btn-sm" href="/register.html">Create account</a>`;
  }

  header.className = 'site-header';
  header.innerHTML = `<div class="container">
      ${brandHtml}
      <button class="btn btn-ghost btn-icon nav-toggle" type="button" aria-label="Open menu" aria-expanded="false">${icon('menu')}</button>
      <nav class="nav" aria-label="Main">${links}</nav>
    </div>`;
  const uname = header.querySelector('.uname');
  if (uname) uname.textContent = user.name;

  const toggle = header.querySelector('.nav-toggle');
  const nav = header.querySelector('.nav');
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  header.querySelectorAll('[data-logout]').forEach((btn) => btn.addEventListener('click', logout));
  return user;
}

export function renderFooter() {
  const footer = document.getElementById('site-footer');
  if (!footer) return;
  footer.className = 'site-footer';
  footer.innerHTML = `<div class="container">
    <span>© ${new Date().getFullYear()} UniVibe · Imam Abdulrahman bin Faisal University</span>
    <span><a href="/">Events</a> · <a href="/admin/login.html">Administrator portal</a></span>
  </div>`;
}

/** Renders the administrator sidebar and mobile top bar. */
export async function renderAdminShell(active) {
  const user = await getSession();
  const sidebar = document.getElementById('admin-sidebar');
  const link = (href, label, key, iconName) =>
    `<a href="${href}"${active === key ? ' aria-current="page"' : ''}>${icon(iconName)}${label}</a>`;

  sidebar.className = 'admin-sidebar';
  sidebar.innerHTML = `
    <a class="brand" href="/admin/events.html"><span class="brand-mark">${icon('logo')}</span><span>UniVibe<small>Administrator portal</small></span></a>
    <div class="side-label">Manage</div>
    <nav class="side-nav" aria-label="Administrator">
      ${link('/admin/events.html', 'Event Management', 'events', 'calendar')}
      ${link('/admin/registrations.html', 'Student Registrations', 'registrations', 'users')}
      ${link('/admin/reports.html', 'Reports & Statistics', 'reports', 'chart')}
    </nav>
    <div class="side-foot">
      <div class="side-user"><span class="avatar">${escapeHtml(initials(user && user.name))}</span><div><strong class="side-name"></strong><span>Administrator</span></div></div>
      <button type="button" class="btn btn-sm btn-block" data-logout>${icon('logout')}Log out</button>
      <a class="view-site" href="/" target="_blank" rel="noopener">View student site ↗</a>
    </div>`;
  sidebar.querySelector('.side-name').textContent = user ? user.name : '';
  sidebar.querySelector('[data-logout]').addEventListener('click', logout);

  const topbar = document.getElementById('admin-topbar');
  if (topbar) {
    topbar.className = 'admin-topbar';
    topbar.innerHTML = `<button type="button" class="btn btn-ghost btn-icon" aria-label="Open menu">${icon('menu')}</button>
      <span class="brand"><span class="brand-mark">${icon('logo')}</span>UniVibe Admin</span>`;
    topbar.querySelector('button').addEventListener('click', () => {
      sidebar.classList.add('open');
      const backdrop = document.createElement('div');
      backdrop.className = 'sidebar-backdrop';
      backdrop.addEventListener('click', () => { sidebar.classList.remove('open'); backdrop.remove(); });
      document.body.appendChild(backdrop);
    });
  }
  return user;
}

/** Runs on every page. */
export function initPage() {
  renderFooter();
  showFlash();
}
