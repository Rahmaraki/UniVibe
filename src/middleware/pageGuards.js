/**
 * Server-side guards for the HTML pages, so protected pages are never served
 * to the wrong user – even if JavaScript is disabled or the URL is typed in.
 *
 *  - Student pages (My Registered Events, Profile): redirect to the student
 *    login page when there is no student session (FR-STU-LOG-07).
 *  - Administrator pages: redirect to the administrator login page when not
 *    logged in (FR-ADM-LOG-08); show the access-denied page to a logged-in
 *    student (FR-ADM-LOG-09).
 */
const path = require('path');
const { ROLES } = require('../utils/constants');
const { currentUser, STUDENT_LOGIN_PAGE, ADMIN_LOGIN_PAGE } = require('./auth');

const PUBLIC_DIR = path.join(__dirname, '..', '..', 'public');
const STUDENT_PAGES = new Set(['/my-events.html', '/profile.html']);
const ADMIN_PUBLIC_PAGES = new Set(['/admin/login.html']);

function withNext(loginPage, originalUrl) {
  return `${loginPage}?next=${encodeURIComponent(originalUrl)}`;
}

function pageGuards(req, res, next) {
  if (req.method !== 'GET') return next();
  let pagePath = req.path;
  if (pagePath === '/admin' || pagePath === '/admin/') pagePath = '/admin/events.html';

  const user = currentUser(req);

  if (STUDENT_PAGES.has(pagePath)) {
    if (!user || user.role !== ROLES.STUDENT) return res.redirect(withNext(STUDENT_LOGIN_PAGE, req.originalUrl));
    return next();
  }

  if (pagePath.startsWith('/admin/') && pagePath.endsWith('.html') && !ADMIN_PUBLIC_PAGES.has(pagePath)) {
    if (!user) return res.redirect(withNext(ADMIN_LOGIN_PAGE, pagePath));
    if (user.role !== ROLES.ADMIN) {
      return res.status(403).sendFile(path.join(PUBLIC_DIR, 'access-denied.html'));
    }
    if (pagePath !== req.path) return res.redirect(pagePath);
  }

  return next();
}

module.exports = pageGuards;
