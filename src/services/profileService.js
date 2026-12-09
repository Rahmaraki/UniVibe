/**
 * ProfileService – view and update the student profile (SDD 5.8).
 * The user id always comes from the session, never from the request.
 */
const { pool } = require('../config/db');
const userRepository = require('../repositories/userRepository');
const { hashPassword, verifyPassword } = require('./authService');
const { AppError } = require('../utils/http');
const { validateProfile, validatePasswordChange } = require('../utils/validation');

function toProfile(user) {
  return { name: user.name, email: user.email, phoneNumber: user.phone_number || '' };
}

/** Operation A – view the profile (FR-STU-PRF-01). */
async function getProfile(userId) {
  const user = await userRepository.findById(pool, userId);
  if (!user) throw new AppError(404, 'Your account could not be found. Please log in again.');
  return toProfile(user);
}

/** Operation B – update name and phone number (FR-STU-PRF-02 to 06, 11). */
async function updateProfile(userId, body) {
  const { value, errors } = validateProfile(body);
  if (Object.keys(errors).length) {
    throw new AppError(400, 'Your profile was not saved. Please correct the highlighted fields.', errors);
  }
  const changed = await userRepository.updateProfile(pool, userId, value);
  if (!changed) throw new AppError(404, 'Your account could not be found. Please log in again.');
  return getProfile(userId);
}

/** Operation C – change password (FR-STU-PRF-07 to 10). */
async function changePassword(userId, body) {
  const { value, errors } = validatePasswordChange(body);
  if (Object.keys(errors).length) {
    throw new AppError(400, 'Your password was not changed. Please correct the highlighted fields.', errors);
  }

  const storedHash = await userRepository.findPasswordHash(pool, userId);
  if (!storedHash) throw new AppError(404, 'Your account could not be found. Please log in again.');

  if (!(await verifyPassword(value.currentPassword, storedHash))) {
    throw new AppError(400, 'Current password is incorrect.', { currentPassword: 'Current password is incorrect.' });
  }

  await userRepository.updatePasswordHash(pool, userId, await hashPassword(value.newPassword));
}

module.exports = { getProfile, updateProfile, changePassword };
