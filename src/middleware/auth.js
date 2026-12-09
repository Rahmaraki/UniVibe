/**
 * Authentication & Session Service – session helpers and Role-Based Access
 * Control (RBAC) middleware (SDD 4.2, 5.7.2, 5.15; NFR-SEC-02, NFR-SEC-03).
 *
 * The session stores only the user id, the role and the name. Every protected
 * API route and page is checked on the server, not only in the browser.
 */
const { ROLES, MESSAGES } = require('../utils/constants');

const STUDENT_LOGIN_PAGE = '/login.html';
const ADMIN_LOGIN_PAGE = '/admin/login.html';

function currentUser(req) {
  return req.session && req.session.user ? req.session.user : null;
}

/**
 * Starts a new authenticated session. regenerate() issues a new session id,
 * which prevents session fixation (SDD 5.7.2 step 8).
 */
function startSession(req, user) {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) return reject(error);
      req.session.user = { id: user.userId, role: user.role, name: user.name };
      req.session.save((saveError) => (saveError ? reject(saveError) : resolve()));
    });
  });
}

/** Destroys the session on the server so access ends immediately (NFR-SEC-05). */
function endSession(req) {
  return new Promise((resolve) => {
    if (!req.session) return resolve();
    req.session.destroy(() => resolve());
  });
}

/** API guard for student-only functions (FR-STU-LOG-07). */
function requireStudent(req, res, next) {
  const user = currentUser(req);
  if (!user || user.role !== ROLES.STUDENT) {
    return res.status(401).json({ message: MESSAGES.LOGIN_REQUIRED, redirect: STUDENT_LOGIN_PAGE });
  }
  return next();
}

/**
 * API guard for administrator functions (FR-ADM-LOG-08, FR-ADM-LOG-09):
 * not logged in -> 401 and the admin login page; logged-in student -> 403.
 */
function requireAdmin(req, res, next) {
  const user = currentUser(req);
  if (!user) {
    return res.status(401).json({ message: MESSAGES.LOGIN_REQUIRED, redirect: ADMIN_LOGIN_PAGE });
  }
  if (user.role !== ROLES.ADMIN) {
    return res.status(403).json({ message: MESSAGES.ACCESS_DENIED });
  }
  return next();
}

module.exports = {
  currentUser, startSession, endSession, requireStudent, requireAdmin, STUDENT_LOGIN_PAGE, ADMIN_LOGIN_PAGE,
};
