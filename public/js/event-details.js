/**
 * Event Details page – View Event Details (FR-VED-01..05) and Register for
 * Event (FR-STU-EREG-01..13). Viewing needs no login; registering does.
 * The numeric seat count is never shown (FR-STU-EREG-12).
 */
import { api } from './api.js';
import {
  initPage, renderSiteHeader, escapeHtml, icon, formatLongDate, formatTime, categoryClass, categoryChip,
  statusBadge, getParam, showAlert, setLoading, toast,
} from './ui.js';

const container = document.getElementById('details-container');
const backLink = document.getElementById('back-link');
const eventId = getParam('id');
let currentUser = null;

// Return to the filtered list the user came from, if any (FR-VED-05).
if (document.referrer) {
  try {
    const ref = new URL(document.referrer);
    if (ref.origin === window.location.origin && (ref.pathname === '/' || ref.pathname === '/index.html')) {
      backLink.href = `/${ref.search}`;
    } else if (ref.origin === window.location.origin && ref.pathname === '/my-events.html') {
      backLink.href = '/my-events.html';
      backLink.lastChild.textContent = ' Back to My Registered Events';
    }
  } catch { /* ignore */ }
}

function infoItem(iconName, label, value) {
  return `<li><span class="info-icon">${icon(iconName)}</span><div><span class="info-label">${label}</span><span class="info-value">${escapeHtml(value)}</span></div></li>`;
}

/** The registration panel depends on who is viewing and on the event status. */
function actionPanel(event, viewer) {
  if (viewer && viewer.registered) {
    return `
      <div class="alert alert-success">${icon('checkCircle')}<p>You are registered for this event.</p></div>
      <a class="btn btn-secondary btn-block" href="/my-events.html">${icon('ticket')}View My Registered Events</a>
      ${event.status !== 'closed' ? '<p class="small muted note-below">You can cancel from My Registered Events before the event starts.</p>' : ''}`;
  }
  if (event.status === 'closed') {
    return `<div class="alert alert-warning">${icon('clock')}<p>Registration is closed for this event.</p></div>`;
  }
  if (currentUser && currentUser.role === 'Administrator') {
    return `<div class="alert alert-info">${icon('info')}<p>You are signed in as an administrator. Only student accounts can register for events.</p></div>`;
  }
  const fullNote = event.status === 'full'
    ? `<div class="alert alert-warning">${icon('alert')}<p>This event is currently fully booked. Seats may open up if someone cancels.</p></div>` : '';
  const loginNote = !currentUser
    ? `<p class="small muted note-below">You will be asked to log in or create an account first.</p>` : '';
  return `${fullNote}
    <button class="btn btn-primary btn-lg btn-block" type="button" id="register-btn">${icon('ticket')}Register for this event</button>
    ${loginNote}`;
}

function render(event, viewer) {
  document.title = `${event.title} · UniVibe`;
  container.innerHTML = `
    <div class="details-layout">
      <article>
        <div class="details-hero ${categoryClass(event.category)}">
          <div class="row-between">${categoryChip(event.category)}${statusBadge(event.status)}</div>
          <h1></h1>
        </div>
        <div class="card card-pad">
          <h2>About this event</h2>
          <p class="description"></p>
        </div>
      </article>
      <aside class="sticky-card">
        <div class="card card-pad">
          <ul class="info-list">
            ${infoItem('calendar', 'Date', formatLongDate(event.date))}
            ${infoItem('clock', 'Time', formatTime(event.time))}
            ${infoItem('pin', 'Location', event.location)}
            ${infoItem('tag', 'Category', event.category)}
          </ul>
          <hr class="divider">
          <div id="register-result" aria-live="polite"></div>
          <div id="action-panel">${actionPanel(event, viewer)}</div>
        </div>
      </aside>
    </div>`;
  container.querySelector('h1').textContent = event.title;
  container.querySelector('.description').textContent = event.description;

  const button = document.getElementById('register-btn');
  if (button) button.addEventListener('click', () => register(button));
}

async function register(button) {
  const result = document.getElementById('register-result');
  // Not signed in: go to the login page and come back here (FR-STU-EREG-02).
  if (!currentUser) {
    window.location.href = `/login.html?next=${encodeURIComponent(`/event.html?id=${eventId}`)}`;
    return;
  }
  const restore = setLoading(button, 'Registering…');
  try {
    const data = await api.post('/api/registrations', { eventId: Number(eventId) });
    toast(data.message);
    await load(false); // refresh the panel: it now says "You are registered"
  } catch (error) {
    restore();
    showAlert(result, error.message, 'error');
    if (error.status === 404) button.disabled = true;
  }
}

function renderNotFound(message, isError) {
  container.innerHTML = `
    <div class="state ${isError ? 'error' : ''}" role="alert">
      <div class="state-icon">${icon(isError ? 'alert' : 'calendar', 'icon icon-lg')}</div>
      <h3>${isError ? 'Event details could not be loaded' : 'Event not available'}</h3>
      <p></p>
      <a class="btn btn-primary" href="/">${icon('arrowLeft')}Back to events</a>
    </div>`;
  container.querySelector('p').textContent = message;
}

async function load(showSkeleton = true) {
  if (!eventId || !/^\d+$/.test(eventId)) {
    renderNotFound('This event is no longer available. It may have been removed.', false);
    return;
  }
  if (showSkeleton) container.innerHTML = '<div class="skeleton skeleton-details"></div>';
  try {
    const { event, viewer } = await api.get(`/api/events/${eventId}`);
    render(event, viewer);
  } catch (error) {
    renderNotFound(error.message, error.status !== 404);
  }
}

(async function init() {
  initPage();
  currentUser = await renderSiteHeader('events');
  load();
})();
