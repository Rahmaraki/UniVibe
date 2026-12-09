/**
 * Administrator – Generate Reports and Statistics (FR-ADM-REP-01..06).
 * Shows event information with the number of Registered registrations per
 * event, summary statistics and charts, and exports the report to Excel.
 */
import { api, downloadFile } from '../api.js';
import {
  initPage, renderAdminShell, escapeHtml, icon, formatDate, formatTime, formatDateTime, categoryChip, categoryClass,
  showAlert, clearAlert, setLoading, toast,
} from '../ui.js';

const content = document.getElementById('report-content');
const pageAlert = document.getElementById('page-alert');
const exportBtn = document.getElementById('export-btn');
const refreshBtn = document.getElementById('refresh-btn');
const subtitle = document.getElementById('report-subtitle');

function kpi(iconName, color, value, label) {
  return `<div class="kpi"><div class="kpi-icon ${color}">${icon(iconName)}</div>
    <div><div class="kpi-value">${value}</div><div class="kpi-label">${label}</div></div></div>`;
}

function barRow(label, value, max, cls = '') {
  const pct = max ? Math.round((value / max) * 100) : 0;
  return `<div class="bar-row"><span class="bar-label" title="${escapeHtml(label)}">${escapeHtml(label)}</span>
    <div class="bar-track"><div class="bar-fill ${cls}" data-width="${pct}"></div></div>
    <span class="bar-value">${value}</span></div>`;
}

function render(report) {
  const { summary, events, byCategory } = report;
  subtitle.textContent = `Generated ${formatDateTime(report.generatedAt)} · counts include only active (Registered) registrations.`;

  const top = [...events].sort((a, b) => b.registrationCount - a.registrationCount).slice(0, 8);
  const maxTop = top.length ? top[0].registrationCount : 0;
  const maxCat = Math.max(0, ...byCategory.map((c) => c.registrations));

  content.innerHTML = `
    <div class="kpi-grid">
      ${kpi('calendar', 'teal', summary.totalEvents, 'Total events')}
      ${kpi('users', 'amber', summary.totalRegistrations, 'Total registrations')}
      ${kpi('chart', 'indigo', summary.averageRegistrations, 'Average registrations per event')}
      ${kpi('percent', 'rose', `${summary.overallFillRate}%`, 'Overall seats filled')}
    </div>

    <div class="report-grid">
      <section class="card">
        <div class="card-head"><h3>Registrations per event</h3><span class="muted small">Top ${top.length}</span></div>
        <div class="card-body bar-chart">
          ${maxTop ? top.map((e) => barRow(e.title, e.registrationCount, maxTop, categoryClass(e.category))).join('') : '<p class="muted mb-0">No registrations yet.</p>'}
        </div>
      </section>
      <section class="card">
        <div class="card-head"><h3>Registrations by category</h3></div>
        <div class="card-body bar-chart">
          ${byCategory.map((c) => barRow(`${c.category} (${c.events} event${c.events === 1 ? '' : 's'})`, c.registrations, maxCat, categoryClass(c.category))).join('')}
        </div>
        <div class="legend-note">
          ${summary.upcomingEvents} upcoming · ${summary.pastEvents} past
          ${summary.mostPopularEvent ? ` · Most popular: <strong></strong>` : ''}
        </div>
      </section>
    </div>

    <section class="card">
      <div class="card-head"><h3>Event report</h3><span class="muted small">${events.length} event${events.length === 1 ? '' : 's'}</span></div>
      <div class="table-wrap">
        <table class="data">
          <caption class="sr-only">Event report with registration counts</caption>
          <thead><tr>
            <th scope="col">Event title</th><th scope="col">Date</th><th scope="col">Time</th><th scope="col">Location</th>
            <th scope="col">Category</th><th scope="col" class="num">Capacity</th><th scope="col" class="num">Registration count</th><th scope="col">Seats filled</th>
          </tr></thead>
          <tbody>
            ${events.map((e) => `<tr>
              <td class="title-cell"><strong>${escapeHtml(e.title)}</strong></td>
              <td class="nowrap">${escapeHtml(formatDate(e.date, { day: 'numeric', month: 'short', year: 'numeric' }))}</td>
              <td class="nowrap">${escapeHtml(formatTime(e.time))}</td>
              <td>${escapeHtml(e.location)}</td>
              <td>${categoryChip(e.category)}</td>
              <td class="num">${e.capacity}</td>
              <td class="num"><strong>${e.registrationCount}</strong></td>
              <td><div class="meter"><div class="meter-track"><div class="meter-fill${e.fillRate >= 90 ? ' high' : ''}" data-width="${e.fillRate}"></div></div><span class="meter-text">${e.fillRate}%</span></div></td>
            </tr>`).join('')}
          </tbody>
          <tfoot><tr><td colspan="5">Totals: ${summary.totalEvents} events</td><td class="num">${events.reduce((s, e) => s + e.capacity, 0)}</td><td class="num">${summary.totalRegistrations}</td><td></td></tr></tfoot>
        </table>
      </div>
    </section>`;

  const popular = content.querySelector('.legend-note strong');
  if (popular) popular.textContent = `${summary.mostPopularEvent.title} (${summary.mostPopularEvent.registrationCount})`;
  // Set widths through the DOM (the CSP does not allow inline style attributes).
  requestAnimationFrame(() => content.querySelectorAll('[data-width]').forEach((el) => {
    el.style.width = `${Math.min(100, Number(el.dataset.width))}%`;
  }));
}

function renderNoData() {
  content.innerHTML = `<div class="state"><div class="state-icon">${icon('chart', 'icon icon-lg')}</div>
    <h3>No data available for the report</h3><p>There are no events in the system yet, so there is nothing to report. Add events from Event Management.</p>
    <a class="btn btn-primary" href="/admin/events.html">Go to Event Management</a></div>`;
}

async function load() {
  clearAlert(pageAlert);
  exportBtn.disabled = true;
  content.innerHTML = '<div class="kpi-grid"><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div><div class="skeleton skeleton-row"></div></div><div class="skeleton skeleton-details"></div>';
  try {
    const report = await api.get('/api/admin/reports/events');
    if (!report.events.length) {
      renderNoData();
      return;
    }
    render(report);
    exportBtn.disabled = false;
  } catch (error) {
    content.innerHTML = `<div class="state error" role="alert"><div class="state-icon">${icon('alert', 'icon icon-lg')}</div>
      <h3>The report could not be generated</h3><p></p><button class="btn btn-secondary" type="button" data-retry>Try again</button></div>`;
    content.querySelector('p').textContent = error.message;
    content.querySelector('[data-retry]').addEventListener('click', load);
  }
}

exportBtn.addEventListener('click', async () => {
  clearAlert(pageAlert);
  const restore = setLoading(exportBtn, 'Exporting…');
  try {
    await downloadFile('/api/admin/reports/events/export', 'UniVibe_Event_Report.xlsx');
    toast('The report was exported to Excel.');
  } catch (error) {
    showAlert(pageAlert, error.message);
  } finally {
    restore();
  }
});
refreshBtn.addEventListener('click', load);

initPage();
renderAdminShell('reports');
load();
