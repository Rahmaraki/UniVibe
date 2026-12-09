/**
 * Entry point: checks the database connection and starts the web server.
 * Run with `npm start`, then open http://localhost:3000
 */
const createApp = require('./app');
const config = require('./config/env');
const db = require('./config/db');

async function start() {
  try {
    await db.ping();
    console.log(`[db] Connected to MySQL database "${config.db.database}" on ${config.db.host}:${config.db.port}`);
  } catch (error) {
    // The server still starts, and every request explains that the database
    // is unavailable (NFR-AVL-02), so the problem is visible in the browser.
    console.error(`[db] Could not connect to MySQL (${error.code || error.message}).`);
    console.error('[db] Check that MySQL is running and that .env has the right credentials, then run "npm run db:setup".');
  }

  const app = createApp();
  app.listen(config.port, () => {
    console.log(`UniVibe is running at http://localhost:${config.port}`);
    console.log(`Administrator portal: http://localhost:${config.port}/admin/login.html`);
  });
}

start();
