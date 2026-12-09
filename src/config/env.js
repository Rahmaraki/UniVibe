/**
 * Loads configuration from environment variables (and an optional .env file).
 *
 * A tiny .env reader is used instead of an extra dependency. Values already set
 * in the real environment always win over the file.
 */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const ENV_FILE = path.join(__dirname, '..', '..', '.env');

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const lines = fs.readFileSync(filePath, 'utf8').split(/\r?\n/);
  for (const line of lines) {
    const match = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
    if (!match) continue; // blank line or comment
    let value = match[2];
    if (/^(['"]).*\1$/.test(value)) value = value.slice(1, -1); // strip quotes
    if (process.env[match[1]] === undefined) process.env[match[1]] = value;
  }
}

loadEnvFile(ENV_FILE);

let sessionSecret = process.env.SESSION_SECRET;
if (!sessionSecret) {
  // Fallback for first runs: sessions will not survive a server restart.
  sessionSecret = crypto.randomBytes(32).toString('hex');
  console.warn('[config] SESSION_SECRET is not set; using a random secret for this run.');
}

module.exports = {
  port: Number(process.env.PORT) || 3000,
  db: {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'univibe',
  },
  sessionSecret,
  sessionTimeoutMinutes: Number(process.env.SESSION_TIMEOUT_MINUTES) || 30,
  isProduction: process.env.NODE_ENV === 'production',
};
