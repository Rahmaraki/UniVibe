/**
 * Student controllers: profile (SDD 5.8) and event registrations
 * (SDD 5.9, 5.10, 5.18). The student id is always taken from the session.
 */
const profileService = require('../services/profileService');
const registrationService = require('../services/registrationService');
const { currentUser } = require('../middleware/auth');
const { AppError, parseId } = require('../utils/http');
const { MESSAGES } = require('../utils/constants');

async function getProfile(req, res) {
  res.json({ profile: await profileService.getProfile(currentUser(req).id) });
}

async function updateProfile(req, res) {
  const user = currentUser(req);
  const profile = await profileService.updateProfile(user.id, req.body || {});
  req.session.user.name = profile.name; // keep the navigation bar in sync
  res.json({ message: 'Profile updated successfully.', profile });
}

async function changePassword(req, res) {
  await profileService.changePassword(currentUser(req).id, req.body || {});
  res.json({ message: 'Password changed successfully.' });
}

async function registerForEvent(req, res) {
  const eventId = parseId(req.body && req.body.eventId);
  if (!eventId) throw new AppError(404, MESSAGES.EVENT_NOT_AVAILABLE);
  const result = await registrationService.register(currentUser(req).id, eventId);
  res.status(201).json({
    message: `You are registered for "${result.title}". It now appears in My Registered Events.`,
    registrationId: result.registrationId,
  });
}

async function cancelRegistration(req, res) {
  const registrationId = parseId(req.params.registrationId);
  if (!registrationId) throw new AppError(404, 'This registration was not found in your account.');
  const result = await registrationService.cancel(currentUser(req).id, registrationId);
  res.json({ message: `Your registration for "${result.title}" has been cancelled.` });
}

async function myRegistrations(req, res) {
  res.json({ registrations: await registrationService.listForStudent(currentUser(req).id) });
}

module.exports = { getProfile, updateProfile, changePassword, registerForEvent, cancelRegistration, myRegistrations };
