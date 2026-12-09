/**
 * EventController – public discovery endpoints and administrator event
 * management endpoints.
 */
const eventService = require('../services/eventService');
const registrationService = require('../services/registrationService');
const { currentUser } = require('../middleware/auth');
const { AppError, parseId } = require('../utils/http');
const { EVENT_CATEGORIES, MESSAGES, ROLES } = require('../utils/constants');

function requireEventId(req, notFoundMessage) {
  const eventId = parseId(req.params.eventId);
  if (!eventId) throw new AppError(404, notFoundMessage);
  return eventId;
}

// ----- Public -----

async function list(req, res) {
  const events = await eventService.listPublicEvents(req.query);
  res.json({ events });
}

async function details(req, res) {
  const eventId = requireEventId(req, MESSAGES.EVENT_NOT_AVAILABLE);
  const event = await eventService.getPublicEvent(eventId);

  // Tell a logged-in student whether they are already registered.
  const user = currentUser(req);
  let viewer = null;
  if (user && user.role === ROLES.STUDENT) {
    const registrationId = await registrationService.findActiveForEvent(user.id, eventId);
    viewer = { registered: Boolean(registrationId), registrationId };
  }
  res.json({ event, viewer });
}

function categories(req, res) {
  res.json({ categories: EVENT_CATEGORIES });
}

// ----- Administrator -----

async function adminList(req, res) {
  res.json({ events: await eventService.listAdminEvents(), categories: EVENT_CATEGORIES });
}

async function adminGet(req, res) {
  const eventId = requireEventId(req, MESSAGES.EVENT_NOT_FOUND_ADMIN);
  res.json({ event: await eventService.getAdminEvent(eventId) });
}

async function adminCreate(req, res) {
  const event = await eventService.createEvent(currentUser(req).id, req.body || {});
  res.status(201).json({ message: `The event "${event.title}" was added successfully.`, event });
}

async function adminUpdate(req, res) {
  const eventId = requireEventId(req, MESSAGES.EVENT_NOT_FOUND_ADMIN);
  const event = await eventService.updateEvent(eventId, req.body || {});
  res.json({ message: `The event "${event.title}" was updated successfully.`, event });
}

async function adminDelete(req, res) {
  const eventId = requireEventId(req, MESSAGES.EVENT_NOT_FOUND_ADMIN);
  const deleted = await eventService.deleteEvent(eventId);
  res.json({ message: `The event "${deleted.title}" was deleted.`, event: deleted });
}

module.exports = { list, details, categories, adminList, adminGet, adminCreate, adminUpdate, adminDelete };
