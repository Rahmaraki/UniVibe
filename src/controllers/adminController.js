/**
 * Administrator controllers for Manage Student Registrations (SDD 5.2) and
 * Generate Reports and Statistics with Excel export (SDD 5.3).
 */
const registrationService = require('../services/registrationService');
const reportService = require('../services/reportService');
const { AppError, parseId } = require('../utils/http');
const { MESSAGES } = require('../utils/constants');

async function registrations(req, res) {
  let eventId = null;
  if (req.query.eventId) {
    eventId = parseId(req.query.eventId);
    if (!eventId) throw new AppError(404, MESSAGES.EVENT_NOT_FOUND_ADMIN);
  }
  res.json(await registrationService.listForAdmin(eventId));
}

async function report(req, res) {
  res.json(await reportService.generateEventReport());
}

async function exportReport(req, res) {
  const data = await reportService.generateEventReport();
  if (!data.events.length) {
    throw new AppError(404, 'No data is available for the report, so there is nothing to export.');
  }

  let buffer;
  try {
    buffer = await reportService.buildExcelReport(data);
  } catch (error) {
    console.error('[export] Excel generation failed', error);
    throw new AppError(500, 'The report could not be exported to Excel. Please try again.');
  }

  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${reportService.reportFileName()}"`);
  res.send(Buffer.from(buffer));
}

module.exports = { registrations, report, exportReport };
