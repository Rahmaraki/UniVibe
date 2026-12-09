/**
 * Administrator – Manage Student Registrations (FR-ADM-REG-01..05).
 * Read-only: shows Registered registrations for all events or for the
 * selected event, with each student's name and email.
 */
import { api } from '../api.js';
import {
  initPage, renderAdminShell, escapeHtml, icon, formatDate, formatTime, formatDateTime, getParam, showAlert, clearAlert,
} from '../ui.js';

const els = {
  select: document.getElementById('event-select'),
  search: document.getElementById('student-search'),
  body: document.getElementById('registrations-body'),
  state: document.getElementById('table-state'),
  selected: document.getElementById('selected-event'),
  count: document.getElementById('registrations-count'),
  pageAlert: document.getElementById('page-alert'),
};

let registrations = [];
let eventsLoaded = false;

function renderRows() {
  const term = els.search.value.trim().toLowerCase();
  const rows = registrations.filter((r) => !term || `${r.studentName} ${r.studentEmail}`.toLowerCase().includes(term));
  els.state.innerHTML = '';

  if (!registrations.length) {
    els.body.innerHTML = '';
    els.count.textContent = '';
    els.state.innerHTML = `<div class="state"><div class="state-icon">${icon('inbox', 'icon icon-lg')}</div>
      <h3>No registrations available</h3>
      <p>${els.select.value ? 'No students are currently registered for this event.' : 'No students are currently registered for any event.'}</p></div>`;
    return;
  }
  if (!rows.length) {
    els.body.innerHTML = '';
    els.state.innerHTML = `<div class="state"><div class="state-icon">${icon('search', 'icon icon-lg')}</div><h3>No matching students</h3><p>Try another name or email.</p></div>`;
  } else {
    els.body.innerHTML = rows.map((r) => `
      <tr>
        <td class="title-cell"><strong>${escapeHtml(r.studentName)}</strong></td>
        <td><a href="mailto:${escapeHtml(r.studentEmail)}">${escapeHtml(r.studentEmail)}</a></td>
        <td class="title-cell"><strong>${escapeHtml(r.eventTitle)}</strong><span>${escapeHtml(formatDate(r.eventDate))}</span></td>
        <td>${escapeHtml(formatDateTime(r.registeredAt))}</td>
      </tr>`).join('');
  }
  els.count.textContent = `${rows.length} of ${registrations.length} registered student record${registrations.length === 1 ? '' : 's'} shown.`;
}

function renderSelected(event) {
  if (!event) { els.selected.innerHTML = ''; return; }
  els.selected.innerHTML = `
    <div class="selected-event">
      <div><span class="filter-label mb-0">Selected event</span><h3></h3></div>
      <div class="event-meta">
        <span>${icon('calendar')}${escapeHtml(formatDate(event.date))}</span>
        <span>${icon('clock')}${escapeHtml(formatTime(event.time))}</span>
        <span>${icon('pin')}${escapeHtml(event.location)}</span>
        <span>${icon('users')}${registrations.length} of ${event.capacity} seats taken</span>
      </div>
    </div>`;
  els.selected.querySelector('h3').textContent = event.title;
}

async function load() {
  clearAlert(els.pageAlert);
  const eventId = els.select.value;
  const url = eventId ? `/api/admin/registrations?eventId=${encodeURIComponent(eventId)}` : '/api/admin/registrations';
  history.replaceState(null, '', eventId ? `?eventId=${eventId}` : window.location.pathname);
  els.body.innerHTML = '';
  els.state.innerHTML = '<div class="card-body"><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div></div>';

  try {
    const data = await api.get(url);
    if (!eventsLoaded) {
      els.select.insertAdjacentHTML('beforeend', data.events.map((e) =>
        `<option value="${e.id}">${escapeHtml(e.title)} · ${escapeHtml(formatDate(e.date))} (${e.registeredCount})</option>`).join(''));
      eventsLoaded = true;
      if (eventId) els.select.value = eventId;
    }
    registrations = data.registrations;
    renderSelected(data.selectedEvent);
    renderRows();
  } catch (error) {
    registrations = [];
    els.selected.innerHTML = '';
    els.count.textContent = '';
    els.state.innerHTML = `<div class="state error" role="alert"><div class="state-icon">${icon('alert', 'icon icon-lg')}</div>
      <h3>Registration records could not be retrieved</h3><p></p><button class="btn btn-secondary" type="button" data-retry>Try again</button></div>`;
    els.state.querySelector('p').textContent = error.message;
    els.state.querySelector('[data-retry]').addEventListener('click', load);
    if (error.status === 404) {
      showAlert(els.pageAlert, error.message);
      els.select.value = '';
    }
  }
}

els.select.addEventListener('change', load);
els.search.addEventListener('input', renderRows);

initPage();
renderAdminShell('registrations');
const preselected = getParam('eventId');
if (preselected && /^\d+$/.test(preselected)) {
  // Option list is not loaded yet: add a temporary option so the value sticks.
  els.select.insertAdjacentHTML('beforeend', `<option value="${preselected}" data-temp>Loading…</option>`);
  els.select.value = preselected;
}
load().then(() => {
  const temp = els.select.querySelector('[data-temp]');
  if (temp) { const value = els.select.value; temp.remove(); els.select.value = value === preselected && els.select.querySelector(`option[value="${preselected}"]`) ? preselected : ''; }
});
