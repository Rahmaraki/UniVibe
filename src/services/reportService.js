/**
 * ReportService – Generate Reports and Statistics and Excel export (SDD 5.3).
 * Read-only: event and registration data are never modified.
 */
const ExcelJS = require('exceljs');
const { pool } = require('../config/db');
const registrationRepository = require('../repositories/registrationRepository');
const { EVENT_CATEGORIES } = require('../utils/constants');
const { hasStarted, toDateString, toDateTimeString } = require('../utils/datetime');

/**
 * Builds the report: one row per event with its number of Registered
 * registrations (Cancelled ones are not counted, FR-ADM-REP-03) and the
 * summary statistics (FR-ADM-REP-02).
 */
async function generateEventReport() {
  const rows = await registrationRepository.eventReportRows(pool);

  const events = rows.map((row) => ({
    id: row.event_id,
    title: row.title,
    date: row.event_date,
    time: row.event_time,
    location: row.location,
    category: row.category,
    capacity: Number(row.capacity),
    registrationCount: row.registration_count,
    fillRate: row.capacity > 0 ? Math.round((row.registration_count / row.capacity) * 100) : 0,
    upcoming: !hasStarted(row.event_date, row.event_time),
  }));

  const totalRegistrations = events.reduce((sum, e) => sum + e.registrationCount, 0);
  const totalCapacity = events.reduce((sum, e) => sum + e.capacity, 0);

  const byCategory = EVENT_CATEGORIES.map((category) => {
    const inCategory = events.filter((e) => e.category === category);
    return {
      category,
      events: inCategory.length,
      registrations: inCategory.reduce((sum, e) => sum + e.registrationCount, 0),
    };
  });

  const ranked = [...events].sort((a, b) => b.registrationCount - a.registrationCount);

  return {
    generatedAt: toDateTimeString(new Date()),
    events,
    summary: {
      totalEvents: events.length,
      totalRegistrations,
      upcomingEvents: events.filter((e) => e.upcoming).length,
      pastEvents: events.filter((e) => !e.upcoming).length,
      averageRegistrations: events.length ? Number((totalRegistrations / events.length).toFixed(1)) : 0,
      overallFillRate: totalCapacity ? Math.round((totalRegistrations / totalCapacity) * 100) : 0,
      mostPopularEvent: ranked.length && ranked[0].registrationCount > 0
        ? { title: ranked[0].title, registrationCount: ranked[0].registrationCount } : null,
    },
    byCategory,
  };
}

/**
 * Builds the Excel workbook from the same report data as the screen, so the
 * file always matches the displayed report (NFR-REL-04). Only event
 * information and counts are included – no student personal data.
 */
async function buildExcelReport(report) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'UniVibe';
  workbook.created = new Date();

  const sheet = workbook.addWorksheet('Event Report');
  sheet.columns = [
    { header: 'Event Title', key: 'title', width: 38 },
    { header: 'Date', key: 'date', width: 13 },
    { header: 'Time', key: 'time', width: 10 },
    { header: 'Location', key: 'location', width: 28 },
    { header: 'Category', key: 'category', width: 14 },
    { header: 'Capacity', key: 'capacity', width: 11 },
    { header: 'Registration Count', key: 'registrationCount', width: 19 },
  ];
  sheet.getRow(1).font = { bold: true };

  report.events.forEach((event) => {
    sheet.addRow({
      title: event.title,
      date: event.date,
      time: event.time.slice(0, 5),
      location: event.location,
      category: event.category,
      capacity: event.capacity,
      registrationCount: event.registrationCount,
    });
  });

  sheet.addRow([]);
  const totalEventsRow = sheet.addRow(['Total events', report.summary.totalEvents]);
  const totalRegsRow = sheet.addRow(['Total registrations', report.summary.totalRegistrations]);
  totalEventsRow.font = { bold: true };
  totalRegsRow.font = { bold: true };
  sheet.addRow(['Generated at', report.generatedAt]);

  const categorySheet = workbook.addWorksheet('By Category');
  categorySheet.columns = [
    { header: 'Category', key: 'category', width: 16 },
    { header: 'Events', key: 'events', width: 10 },
    { header: 'Registrations', key: 'registrations', width: 15 },
  ];
  categorySheet.getRow(1).font = { bold: true };
  report.byCategory.forEach((row) => categorySheet.addRow(row));

  return workbook.xlsx.writeBuffer();
}

function reportFileName() {
  return `UniVibe_Event_Report_${toDateString(new Date())}.xlsx`;
}

module.exports = { generateEventReport, buildExcelReport, reportFileName };
