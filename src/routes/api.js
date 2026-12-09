/**
 * All HTTP API endpoints of UniVibe (SDD Table 61). Each route names the
 * message shown if a system or database error stops it.
 */
const express = require('express');
const { handle } = require('../utils/http');
const { requireStudent, requireAdmin } = require('../middleware/auth');
const auth = require('../controllers/authController');
const events = require('../controllers/eventController');
const student = require('../controllers/studentController');
const admin = require('../controllers/adminController');
const db = require('../config/db');

const router = express.Router();

// ----- Health check (NFR-AVL-02) -----
router.get('/health', handle(async (req, res) => {
  await db.ping();
  res.json({ status: 'ok' });
}, 'The service is not available right now.'));

// ----- Authentication (public) -----
router.post('/auth/register', handle(auth.register, 'The account could not be created. Please try again later.'));
router.post('/auth/login', handle(auth.loginStudent, 'Login could not be processed. Please try again later.'));
router.post('/auth/logout', handle(auth.logout, 'Logout could not be completed.'));
router.get('/auth/session', auth.session);
router.post('/admin/login', handle(auth.loginAdmin, 'Login could not be processed. Please try again later.'));

// ----- Event discovery (public, no login: NFR-SEC-03) -----
router.get('/categories', events.categories);
router.get('/events', handle(events.list, 'The events could not be loaded. Please try again later.'));
router.get('/events/:eventId', handle(events.details, 'The event details could not be loaded. Please try again later.'));

// ----- Student-only -----
router.get('/student/profile', requireStudent, handle(student.getProfile, 'Your profile could not be loaded. Please try again later.'));
router.put('/student/profile', requireStudent, handle(student.updateProfile, 'The profile could not be saved. Please try again later.'));
router.put('/student/password', requireStudent, handle(student.changePassword, 'The password could not be changed. Please try again later.'));
router.post('/registrations', requireStudent, handle(student.registerForEvent, 'The registration could not be completed. No changes were made. Please try again later.'));
router.put('/registrations/:registrationId/cancel', requireStudent, handle(student.cancelRegistration, 'The cancellation could not be completed. Your registration is unchanged. Please try again later.'));
router.get('/registrations/me', requireStudent, handle(student.myRegistrations, 'Your registered events could not be loaded. Please try again later.'));

// ----- Administrator-only (RBAC: NFR-SEC-02) -----
router.get('/admin/events', requireAdmin, handle(events.adminList, 'The events could not be loaded. Please try again later.'));
router.get('/admin/events/:eventId', requireAdmin, handle(events.adminGet, 'The event could not be loaded. Please try again later.'));
router.post('/admin/events', requireAdmin, handle(events.adminCreate, 'The event could not be saved. No event was created. Please try again later.'));
router.put('/admin/events/:eventId', requireAdmin, handle(events.adminUpdate, 'The changes could not be saved. The event is unchanged. Please try again later.'));
router.delete('/admin/events/:eventId', requireAdmin, handle(events.adminDelete, 'The event could not be deleted. Nothing was changed. Please try again later.'));
router.get('/admin/registrations', requireAdmin, handle(admin.registrations, 'The registration records could not be retrieved. Please try again later.'));
router.get('/admin/reports/events', requireAdmin, handle(admin.report, 'The report could not be generated. Please try again later.'));
router.get('/admin/reports/events/export', requireAdmin, handle(admin.exportReport, 'The report could not be exported to Excel. Please try again later.'));

module.exports = router;
