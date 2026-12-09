/**
 * Data Access Layer – MySQL connection pool and transaction helper.
 *
 * All SQL in the application goes through this pool using parameterized
 * queries (placeholders "?"), so user input is never concatenated into SQL
 * (NFR-SEC-04).
 */
const mysql = require('mysql2/promise');
const config = require('./env');

const pool = mysql.createPool({
  host: config.db.host,
  port: config.db.port,
  user: config.db.user,
  password: config.db.password,
  database: config.db.database,
  allowPublicKeyRetrieval: true,
  waitForConnections: true,
  connectionLimit: 10,
  // Return DATE / TIME / DATETIME as plain strings ("2026-12-15", "10:00:00")
  // so no time-zone conversion happens between MySQL and Node.js.
  dateStrings: true,
});

/**
 * Runs `work(connection)` inside one database transaction.
 * Commits when `work` resolves; rolls back on any thrown error and re-throws it.
 * Used by every operation that must be atomic (FR-STU-EREG-09, FR-STU-CREG-07,
 * Edit Event and Delete Event).
 */
async function withTransaction(work) {
  const connection = await pool.getConnection();
  try {
    await connection.beginTransaction();
    const result = await work(connection);
    await connection.commit();
    return result;
  } catch (error) {
    try {
      await connection.rollback();
    } catch (rollbackError) {
      // The connection may already be broken (e.g. MySQL stopped); nothing else to undo.
    }
    throw error;
  } finally {
    connection.release();
  }
}

/** Quick connectivity check used at start-up and by the health endpoint. */
async function ping() {
  const [rows] = await pool.query('SELECT 1 AS ok');
  return rows[0].ok === 1;
}

module.exports = { pool, withTransaction, ping };
