/**
 * UserRepository – all SQL for the `user` table.
 * Every function takes `db` (the pool or a transaction connection) first.
 * The password hash is only selected where it is needed for verification and
 * is never returned to the browser.
 */

async function findByEmail(db, email) {
  const [rows] = await db.execute(
    'SELECT user_id, name, email, password_hash, phone_number, role FROM `user` WHERE email = ?',
    [email]
  );
  return rows[0] || null;
}

async function findById(db, userId) {
  const [rows] = await db.execute(
    'SELECT user_id, name, email, phone_number, role FROM `user` WHERE user_id = ?',
    [userId]
  );
  return rows[0] || null;
}

async function findPasswordHash(db, userId) {
  const [rows] = await db.execute('SELECT password_hash FROM `user` WHERE user_id = ?', [userId]);
  return rows[0] ? rows[0].password_hash : null;
}

/** Inserts a new account. The role is always supplied by the server. */
async function createUser(db, { name, email, passwordHash, role, phoneNumber = null }) {
  const [result] = await db.execute(
    'INSERT INTO `user` (name, email, password_hash, phone_number, role) VALUES (?, ?, ?, ?, ?)',
    [name, email, passwordHash, phoneNumber, role]
  );
  return result.insertId;
}

/** Updates only the name and phone number; the email can never change (FR-STU-PRF-04). */
async function updateProfile(db, userId, { name, phoneNumber }) {
  const [result] = await db.execute(
    'UPDATE `user` SET name = ?, phone_number = ? WHERE user_id = ?',
    [name, phoneNumber || null, userId]
  );
  return result.affectedRows;
}

async function updatePasswordHash(db, userId, passwordHash) {
  const [result] = await db.execute('UPDATE `user` SET password_hash = ? WHERE user_id = ?', [passwordHash, userId]);
  return result.affectedRows;
}

module.exports = { findByEmail, findById, findPasswordHash, createUser, updateProfile, updatePasswordHash };
