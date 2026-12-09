/**
 * Events page – Browse Events, Search Events and Filter Events
 * (FR-BE-01..07, FR-SE-01..07, FR-FE-01..04). No login is required.
 *
 * Search and filters are kept in the URL (?search=&category=&date=) so a
 * filtered list can be bookmarked and the Back button works from event details.
 */
import { api } from './api.js';
import {
  initPage, renderSiteHeader, escapeHtml, icon, formatDate, formatTime, dateTile, categoryClass,
  categoryChip, statusBadge,
} from './ui.js';

const state = { search: '', category: '', date: '', includePast: false };
const els = {
  form: document.getElementById('search-form'),
  search: document.getElementById('search-input'),
  chips: document.getElementById('category-chips'),
  date: document.getElementById('date-filter'),
  includePast: document.getElementById('include-past'),
  clear: document.getElementById('clear-filters'),
  container: document.getElementById('events-container'),
  title: document.getElementById('results-title'),
  count: document.getElementById('results-count'),
};

let requestId = 0;

function readStateFromUrl() {
  const params = new URLSearchParams(window.location.search);
  state.search = params.get('search') || '';
  state.category = params.get('category') || '';
  state.date = params.get('date') || '';
  state.includePast = params.get('includePast') === 'true';
  els.search.value = state.search;
  els.date.value = state.date;
  els.includePast.checked = state.includePast;
}

function writeStateToUrl() {
  const params = new URLSearchParams();
  if (state.search) params.set('search', state.search);
  if (state.category) params.set('category', state.category);
  if (state.date) params.set('date', state.date);
  if (state.includePast) params.set('includePast', 'true');
  const query = params.toString();
  history.replaceState(null, '', query ? `/?${query}` : '/');
  return params;
}

function renderChips(categories) {
  const all = [''].concat(categories);
  els.chips.innerHTML = all.map((category) => `
    <button type="button" class="chip-btn" data-category="${escapeHtml(category)}" aria-pressed="${state.category === category}">
      ${category ? `<span class="swatch ${categoryClass(category)}"></span>${escapeHtml(category)}` : 'All categories'}
    </button>`).join('');
}

function updateChipState() {
  els.chips.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.setAttribute('aria-pressed', String(btn.dataset.category === state.category));
  });
}

function renderSkeleton() {
  els.container.innerHTML = `<div class="event-grid">${'<div class="skeleton skeleton-card"></div>'.repeat(6)}</div>`;
}

function eventCard(event) {
  return `
    <a class="event-card ${categoryClass(event.category)}" href="/event.html?id=${event.id}" aria-label="${escapeHtml(event.title)}, ${escapeHtml(formatDate(event.date))}">
      <div class="event-card-top">
        ${dateTile(event.date)}
        ${statusBadge(event.status)}
      </div>
      <div class="event-card-body">
        <div>${categoryChip(event.category)}</div>
        <h3>${escapeHtml(event.title)}</h3>
        <div class="event-meta">
          <span>${icon('calendar')}${escapeHtml(formatDate(event.date))}</span>
          <span>${icon('clock')}${escapeHtml(formatTime(event.time))}</span>
          <span>${icon('pin')}${escapeHtml(event.location)}</span>
        </div>
        <div class="event-card-foot">
          <span class="more">View details ${icon('arrowRight', 'icon icon-sm')}</span>
        </div>
      </div>
    </a>`;
}

function hasCriteria() {
  return Boolean(state.search || state.category || state.date);
}

function describeCriteria() {
  const parts = [];
  if (state.search) parts.push(`matching “${state.search}”`);
  if (state.category) parts.push(`in ${state.category}`);
  if (state.date) parts.push(`on ${formatDate(state.date)}`);
  return parts.join(' ');
}

function renderEmpty() {
  const filtered = hasCriteria();
  els.container.innerHTML = `
    <div class="state">
      <div class="state-icon">${icon(filtered ? 'search' : 'calendar', 'icon icon-lg')}</div>
      <h3>${filtered ? 'No events found' : 'No events are available right now'}</h3>
      <p>${filtered
        ? `No events match ${escapeHtml(describeCriteria())}. Try a different keyword, category or date.`
        : 'There are no upcoming university events at the moment. Please check back soon.'}</p>
      ${filtered ? '<button class="btn btn-secondary" type="button" data-clear>Clear search and filters</button>' : ''}
    </div>`;
  const clearBtn = els.container.querySelector('[data-clear]');
  if (clearBtn) clearBtn.addEventListener('click', clearFilters);
}

function renderError(message) {
  els.container.innerHTML = `
    <div class="state error" role="alert">
      <div class="state-icon">${icon('alert', 'icon icon-lg')}</div>
      <h3>Events could not be loaded</h3>
      <p></p>
      <button class="btn btn-secondary" type="button" data-retry>Try again</button>
    </div>`;
  els.container.querySelector('p').textContent = message;
  els.container.querySelector('[data-retry]').addEventListener('click', loadEvents);
}

async function loadEvents() {
  const current = ++requestId;
  const params = writeStateToUrl();
  els.title.textContent = state.search ? 'Search results' : hasCriteria() ? 'Filtered events' : state.includePast ? 'All events' : 'Upcoming events';
  els.count.textContent = '';
  renderSkeleton();

  try {
    const { events } = await api.get(`/api/events?${params.toString()}`);
    if (current !== requestId) return; // a newer request has started
    if (!events.length) {
      els.count.textContent = '0 events';
      renderEmpty();
      return;
    }
    els.count.textContent = `${events.length} event${events.length === 1 ? '' : 's'}${hasCriteria() ? ` ${describeCriteria()}` : ''}`;
    els.container.innerHTML = `<div class="event-grid">${events.map(eventCard).join('')}</div>`;
  } catch (error) {
    if (current !== requestId) return;
    els.count.textContent = '';
    renderError(error.message);
  }
}

function clearFilters() {
  state.search = '';
  state.category = '';
  state.date = '';
  els.search.value = '';
  els.date.value = '';
  updateChipState();
  loadEvents();
}

async function init() {
  initPage();
  renderSiteHeader('events');
  readStateFromUrl();

  try {
    const { categories } = await api.get('/api/categories');
    renderChips(categories);
  } catch {
    renderChips(['Academic', 'Workshops', 'Cultural', 'Sports', 'Social', 'Other']);
  }

  els.form.addEventListener('submit', (event) => {
    event.preventDefault();
    state.search = els.search.value.trim();
    loadEvents();
  });
  // Clearing the search box (the "x" in the field) shows the full list again.
  els.search.addEventListener('search', () => {
    if (!els.search.value && state.search) { state.search = ''; loadEvents(); }
  });
  els.chips.addEventListener('click', (event) => {
    const btn = event.target.closest('.chip-btn');
    if (!btn) return;
    state.category = btn.dataset.category;
    updateChipState();
    loadEvents();
  });
  els.date.addEventListener('change', () => { state.date = els.date.value; loadEvents(); });
  els.includePast.addEventListener('change', () => { state.includePast = els.includePast.checked; loadEvents(); });
  els.clear.addEventListener('click', clearFilters);

  loadEvents();
}

init();
