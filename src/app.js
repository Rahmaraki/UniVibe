/**
 * Builds the Express application: security headers, JSON parsing, sessions,
 * the API, page guards and static files (Presentation tier).
 */
const path = require('path');
const express = require('express');
const session = require('express-session');
const config = require('./config/env');
const securityHeaders = require('./middleware/security');
const pageGuards = require('./middleware/pageGuards');
const { errorHandler, notFound } = require('./middleware/errorHandler');
const apiRoutes = require('./routes/api');

function createApp() {
  const app = express();
  app.disable('x-powered-by');

  app.use(securityHeaders);
  app.use(express.json({ limit: '100kb' }));

  // Server-side sessions (NFR-SEC-05). `rolling` renews the cookie on every
  // request, so the session ends after N minutes of inactivity.
  app.use(session({
    name: 'univibe.sid',
    secret: config.sessionSecret,
    resave: false,
    saveUninitialized: false,
    rolling: true,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: config.isProduction,
      maxAge: config.sessionTimeoutMinutes * 60 * 1000,
    },
  }));

  app.use('/api', apiRoutes);
  app.use('/api', notFound);

  app.use(pageGuards);
  app.use(express.static(path.join(__dirname, '..', 'public'), { extensions: ['html'] }));
  app.use(notFound);

  app.use(errorHandler);
  return app;
}

module.exports = createApp;
