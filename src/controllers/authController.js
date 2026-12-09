/**
 * AuthController – HTTP layer for Student Registration, Student Login,
 * Admin Login, Logout and the current-session lookup.
 */
const authService = require('../services/authService');
const { startSession, endSession, currentUser } = require('../middleware/auth');

async function register(req, res) {
  const account = await authService.registerStudent(req.body || {});
  res.status(201).json({
    message: 'Account created successfully. Please log in.',
    redirect: `/login.html?registered=1&email=${encodeURIComponent(account.email)}`,
  });
}

async function loginStudent(req, res) {
  const user = await authService.loginStudent(req.body || {});
  await startSession(req, user);
  res.json({ message: `Welcome back, ${user.name}!`, user: { name: user.name, role: user.role } });
}

async function loginAdmin(req, res) {
  const user = await authService.loginAdmin(req.body || {});
  await startSession(req, user);
  res.json({
    message: `Welcome, ${user.name}.`,
    user: { name: user.name, role: user.role },
    redirect: '/admin/events.html',
  });
}

async function logout(req, res) {
  const user = currentUser(req);
  await endSession(req);
  res.clearCookie('univibe.sid');
  res.json({ message: 'You have been logged out.', redirect: user && user.role === 'Administrator' ? '/admin/login.html' : '/' });
}

/** Lets the pages know who is logged in (used to build the navigation bar). */
function session(req, res) {
  const user = currentUser(req);
  res.json({ user: user ? { name: user.name, role: user.role } : null });
}

module.exports = { register, loginStudent, loginAdmin, logout, session };
