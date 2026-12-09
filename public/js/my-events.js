/**
 * My Registered Events (FR-STU-VREG-01..09) and Cancel Registration
 * (FR-STU-CREG-01..12). Viewing the list never changes stored data.
 */
import { api } from './api.js';
import {
  initPage, renderSiteHeader, escapeHtml, icon, formatDate, formatTime, dateTile, categoryChip, categoryClass,
  formatDateTime, confirmDialog, showAlert, clearAlert, setLoading, toast,
} from './ui.js';

const container = document.getElementById('registrations-container');
const alertBox = document.getElementById('page-alert');

function item(reg) {
  const { event } = reg;
  return `
    <article class="reg-item ${categoryClass(event.category)}" data-id="${reg.registrationId}">
      ${dateTile(event.date)}
      <div>
        <div class="row-between mb-0"><h3><a href="/event.html?id=${event.id}">${escapeHtml(event.title)}</a></h3></div>
        <div class="event-meta">
          <span>${icon('calendar')}${escapeHtml(formatDate(event.date))}</span>
          <span>${icon('clock')}${escapeHtml(formatTime(event.time))}</span>
          <span>${icon('pin')}${escapeHtml(event.location)}</span>
          <span>${categoryChip(event.category)}</span>
        </div>
        <p class="small muted mb-0">Registered on ${escapeHtml(formatDateTime(reg.registeredAt))}</p>
      </div>
      <div class="reg-actions">
        <a class="btn btn-secondary btn-sm" href="/event.html?id=${event.id}">${icon('eye', 'icon icon-sm')}Details</a>
        ${reg.canCancel
          ? `<button class="btn btn-danger-outline btn-sm" type="button" data-cancel="${reg.registrationId}" data-title="${escapeHtml(event.title)}">${icon('x', 'icon icon-sm')}Cancel registration</button>`
          : '<span class="badge badge-closed" title="The event has started, so it can no longer be cancelled.">Event started</span>'}
      </div>
    </article>`;
}

function renderEmpty() {
  container.innerHTML = `
    <div class="state">
      <div class="state-icon">${icon('ticket', 'icon icon-lg')}</div>
      <h3>You have no registered events</h3>
      <p>When you register for an event it will appear here, so you can keep track of your plans.</p>
      <a class="btn btn-primary" href="/">${icon('search')}Find events</a>
    </div>`;
}

function renderError(message) {
  container.innerHTML = `
    <div class="state error" role="alert">
      <div class="state-icon">${icon('alert', 'icon icon-lg')}</div>
      <h3>Your registered events could not be loaded</h3>
      <p></p>
      <button class="btn btn-secondary" type="button" data-retry>Try again</button>
    </div>`;
  container.querySelector('p').textContent = message;
  container.querySelector('[data-retry]').addEventListener('click', load);
}

async function load() {
  container.innerHTML = '<div class="skeleton skeleton-row"></div>'.repeat(3);
  try {
    const { registrations } = await api.get('/api/registrations/me');
    if (!registrations.length) return renderEmpty();
    container.innerHTML = `
      <p class="result-count">${registrations.length} active registration${registrations.length === 1 ? '' : 's'}</p>
      <div class="reg-list">${registrations.map(item).join('')}</div>`;
  } catch (error) {
    if (error.status !== 401) renderError(error.message);
  }
}

container.addEventListener('click', async (event) => {
  const button = event.target.closest('[data-cancel]');
  if (!button) return;
  clearAlert(alertBox);

  // Ask for confirmation first; declining changes nothing (FR-STU-CREG-02).
  const confirmed = await confirmDialog({
    title: 'Cancel this registration?',
    message: 'Your seat will be released and the event will be removed from My Registered Events.',
    detail: button.dataset.title,
    confirmLabel: 'Yes, cancel registration',
    cancelLabel: 'Keep my registration',
  });
  if (!confirmed) return;

  const restore = setLoading(button, 'Cancelling…');
  try {
    const data = await api.put(`/api/registrations/${button.dataset.cancel}/cancel`);
    toast(data.message);
    showAlert(alertBox, data.message, 'success');
    await load();
  } catch (error) {
    restore();
    showAlert(alertBox, error.message, 'error');
    if (error.status === 404 || error.status === 409) await load();
  }
});

initPage();
renderSiteHeader('my-events');
load();
