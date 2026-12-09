/**
 * Administrator – Event Management page: Add Event (FR-ADM-ADD-01..11),
 * Edit Event (FR-ADM-EDT-01..12) and Delete Event (FR-ADM-DEL-01..08).
 */
import { api } from '../api.js';
import {
  initPage, renderAdminShell, escapeHtml, icon, formatDate, formatTime, categoryChip, setFieldErrors,
  clearFieldErrors, showAlert, clearAlert, setLoading, toast, confirmDialog, formValues,
} from '../ui.js';
import { validateEventForm } from '../validation.js';

const els = {
  body: document.getElementById('events-body'),
  state: document.getElementById('table-state'),
  kpis: document.getElementById('kpis'),
  pageAlert: document.getElementById('page-alert'),
  search: document.getElementById('table-search'),
  category: document.getElementById('table-category'),
  when: document.getElementById('table-when'),
  addBtn: document.getElementById('add-event-btn'),
  dialog: document.getElementById('event-dialog'),
  form: document.getElementById('event-form'),
  formAlert: document.getElementById('form-alert'),
  dialogTitle: document.getElementById('event-dialog-title'),
  submit: document.getElementById('event-submit'),
  capacityHint: document.getElementById('capacity-hint'),
};

let events = [];
let categories = [];
let editing = null; // the event being edited, or null when adding

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------
function renderKpis() {
  const upcoming = events.filter((e) => !e.hasStarted).length;
  const registrations = events.reduce((sum, e) => sum + e.registeredCount, 0);
  const seats = events.filter((e) => !e.hasStarted).reduce((sum, e) => sum + e.availableSeats, 0);
  const kpi = (iconName, color, value, label) => `
    <div class="kpi"><div class="kpi-icon ${color}">${icon(iconName)}</div>
      <div><div class="kpi-value">${value}</div><div class="kpi-label">${label}</div></div></div>`;
  els.kpis.innerHTML = kpi('calendar', 'teal', events.length, 'Total events')
    + kpi('sparkle', 'indigo', upcoming, 'Upcoming events')
    + kpi('users', 'amber', registrations, 'Active registrations')
    + kpi('ticket', 'rose', seats, 'Open seats (upcoming)');
}

function meter(registered, capacity) {
  const pct = capacity ? Math.round((registered / capacity) * 100) : 0;
  return `<div class="meter"><div class="meter-track"><div class="meter-fill${pct >= 90 ? ' high' : ''}" data-width="${pct}"></div></div>
    <span class="meter-text">${registered} / ${capacity}</span></div>`;
}

function applyMeterWidths(root) {
  // Widths are set through the DOM (not inline style attributes) to respect the CSP.
  root.querySelectorAll('[data-width]').forEach((el) => { el.style.width = `${Math.min(100, Number(el.dataset.width))}%`; });
}

function filteredEvents() {
  const term = els.search.value.trim().toLowerCase();
  return events.filter((e) => {
    if (els.category.value && e.category !== els.category.value) return false;
    if (els.when.value === 'upcoming' && e.hasStarted) return false;
    if (els.when.value === 'past' && !e.hasStarted) return false;
    if (term && !`${e.title} ${e.location}`.toLowerCase().includes(term)) return false;
    return true;
  });
}

function renderTable() {
  const rows = filteredEvents();
  els.state.innerHTML = '';
  if (!events.length) {
    els.body.innerHTML = '';
    els.state.innerHTML = `<div class="state"><div class="state-icon">${icon('calendar', 'icon icon-lg')}</div>
      <h3>No events yet</h3><p>Add the first university event so students can discover and register for it.</p>
      <button class="btn btn-primary" type="button" data-add>${icon('plus')}Add Event</button></div>`;
    els.state.querySelector('[data-add]').addEventListener('click', openAdd);
    return;
  }
  if (!rows.length) {
    els.body.innerHTML = '';
    els.state.innerHTML = `<div class="state"><div class="state-icon">${icon('search', 'icon icon-lg')}</div><h3>No matching events</h3><p>Change the search text or filters.</p></div>`;
    return;
  }
  els.body.innerHTML = rows.map((e) => `
    <tr>
      <td class="title-cell"><strong>${escapeHtml(e.title)}</strong>${e.hasStarted ? '<span class="badge badge-closed">Started / past</span>' : ''}</td>
      <td class="nowrap"><span class="title-cell"><strong>${escapeHtml(formatDate(e.date))}</strong><span>${escapeHtml(formatTime(e.time))}</span></span></td>
      <td>${escapeHtml(e.location)}</td>
      <td>${categoryChip(e.category)}</td>
      <td class="num">${e.capacity}</td>
      <td>${meter(e.registeredCount, e.capacity)}</td>
      <td>
        <div class="row-actions">
          <a class="btn btn-ghost btn-icon" href="/admin/registrations.html?eventId=${e.id}" title="View registrations" aria-label="View registrations for ${escapeHtml(e.title)}">${icon('users')}</a>
          <button class="btn btn-secondary btn-sm" type="button" data-edit="${e.id}">${icon('edit', 'icon icon-sm')}Edit</button>
          <button class="btn btn-danger-outline btn-sm" type="button" data-delete="${e.id}">${icon('trash', 'icon icon-sm')}Delete</button>
        </div>
      </td>
    </tr>`).join('');
  applyMeterWidths(els.body);
}

async function loadEvents() {
  try {
    const data = await api.get('/api/admin/events');
    events = data.events;
    if (!categories.length) {
      categories = data.categories;
      const options = categories.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('');
      els.category.insertAdjacentHTML('beforeend', options);
      els.form.category.insertAdjacentHTML('beforeend', options);
    }
    renderKpis();
    renderTable();
  } catch (error) {
    els.body.innerHTML = '';
    els.state.innerHTML = `<div class="state error" role="alert"><div class="state-icon">${icon('alert', 'icon icon-lg')}</div>
      <h3>Events could not be loaded</h3><p></p><button class="btn btn-secondary" type="button" data-retry>Try again</button></div>`;
    els.state.querySelector('p').textContent = error.message;
    els.state.querySelector('[data-retry]').addEventListener('click', loadEvents);
  }
}

// ---------------------------------------------------------------------------
// Add / Edit dialog
// ---------------------------------------------------------------------------
function resetForm() {
  els.form.reset();
  clearFieldErrors(els.form);
  clearAlert(els.formAlert);
}

function openAdd() {
  editing = null;
  resetForm();
  els.dialogTitle.textContent = 'Add Event';
  els.submit.textContent = 'Add Event';
  els.capacityHint.textContent = 'Maximum number of students who can register.';
  const today = new Date();
  els.form.eventDate.min = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
  els.dialog.showModal();
  els.form.title.focus();
}

async function openEdit(eventId) {
  clearAlert(els.pageAlert);
  try {
    // Always read the latest values from the server (FR-ADM-EDT-02).
    const { event } = await api.get(`/api/admin/events/${eventId}`);
    editing = event;
    resetForm();
    els.dialogTitle.textContent = 'Edit Event';
    els.submit.textContent = 'Save Changes';
    els.form.eventDate.removeAttribute('min');
    els.form.title.value = event.title;
    els.form.description.value = event.description;
    els.form.eventDate.value = event.date;
    els.form.eventTime.value = event.time.slice(0, 5);
    els.form.location.value = event.location;
    els.form.category.value = event.category;
    els.form.capacity.value = event.capacity;
    els.capacityHint.textContent = event.registeredCount
      ? `${event.registeredCount} student${event.registeredCount === 1 ? ' is' : 's are'} registered, so the capacity cannot be lower than ${event.registeredCount}.`
      : 'No students are registered yet.';
    els.dialog.showModal();
    els.form.title.focus();
  } catch (error) {
    showAlert(els.pageAlert, error.message);
    if (error.status === 404) loadEvents(); // the event no longer exists (FR-ADM-EDT-11)
  }
}

function closeDialog() {
  els.dialog.close();
  editing = null;
}

els.dialog.querySelectorAll('[data-close]').forEach((btn) => btn.addEventListener('click', closeDialog));

els.form.addEventListener('submit', async (event) => {
  event.preventDefault();
  clearFieldErrors(els.form);
  clearAlert(els.formAlert);

  const values = formValues(els.form);
  const dateOrTimeChanged = !editing || values.eventDate !== editing.date || values.eventTime !== editing.time.slice(0, 5);
  const errors = validateEventForm(values, categories, { checkDateTime: dateOrTimeChanged });
  if (Object.keys(errors).length) {
    showAlert(els.formAlert, editing ? 'The changes were not saved. Please correct the highlighted fields.' : 'The event was not created. Please correct the highlighted fields.');
    setFieldErrors(els.form, errors);
    return;
  }

  const restore = setLoading(els.submit, editing ? 'Saving…' : 'Adding…');
  try {
    const data = editing
      ? await api.put(`/api/admin/events/${editing.id}`, values)
      : await api.post('/api/admin/events', values);
    restore();
    closeDialog();
    showAlert(els.pageAlert, data.message, 'success');
    toast(data.message);
    await loadEvents();
  } catch (error) {
    restore();
    if (error.status === 404) {
      // Deleted by someone else meanwhile: return to the events list (FR-ADM-EDT-11).
      closeDialog();
      showAlert(els.pageAlert, error.message);
      await loadEvents();
      return;
    }
    showAlert(els.formAlert, error.message);
    setFieldErrors(els.form, error.errors);
  }
});

// ---------------------------------------------------------------------------
// Delete
// ---------------------------------------------------------------------------
async function deleteEvent(eventId, button) {
  const target = events.find((e) => e.id === eventId);
  if (!target) return;
  clearAlert(els.pageAlert);

  const confirmed = await confirmDialog({
    title: 'Delete this event?',
    message: 'The event will be removed from all student pages. This cannot be undone.',
    detail: target.title,
    confirmLabel: 'Delete event',
    cancelLabel: 'Cancel',
  });
  if (!confirmed) return; // declined: nothing changes (FR-ADM-DEL-03)

  const restore = setLoading(button, 'Deleting…');
  try {
    const data = await api.del(`/api/admin/events/${eventId}`);
    showAlert(els.pageAlert, data.message, 'success');
    toast(data.message);
  } catch (error) {
    showAlert(els.pageAlert, error.message);
  } finally {
    restore();
    await loadEvents();
  }
}

els.body.addEventListener('click', (event) => {
  const editBtn = event.target.closest('[data-edit]');
  if (editBtn) return openEdit(Number(editBtn.dataset.edit));
  const deleteBtn = event.target.closest('[data-delete]');
  if (deleteBtn) return deleteEvent(Number(deleteBtn.dataset.delete), deleteBtn);
  return null;
});

els.addBtn.addEventListener('click', openAdd);
[els.search, els.category, els.when].forEach((el) => el.addEventListener('input', renderTable));

initPage();
renderAdminShell('events');
loadEvents();
