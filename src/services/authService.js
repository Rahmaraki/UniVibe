/**
 * AuthService – Student Registration, Student Login and Admin Login
 * (SDD 5.6, 5.7, 5.15).
 */
const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const userRepository = require('../repositories/userRepository');
const { AppError } = require('../utils/http');
const { ROLES, MESSAGES } = require('../utils/constants');
const { validateRegistration, validateLogin } = require('../utils/validation');

const BCRYPT_ROUNDS = 10;
// Compared against when no account exists, so a wrong email takes about as
// long as a wrong password and the response time reveals nothing.
const DUMMY_HASH = bcrypt.hashSync('univibe-dummy-password', BCRYPT_ROUNDS);

function hashPassword(password) {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

function verifyPassword(password, passwordHash) {
  return bcrypt.compare(password, passwordHash);
}

/**
 * Creates a Student account (FR-STU-REG-01 to FR-STU-REG-12).
 * The role is always Student; any `role` sent by the client is ignored.
 */
async function registerStudent(body) {
  const { value, errors } = validateRegistration(body);
  if (Object.keys(errors).length) {
    throw new AppError(400, 'Please correct the highlighted fields.', errors);
  }

  if (await userRepository.findByEmail(pool, value.email)) {
    throw new AppError(409, 'This email address is already registered.', {
      email: 'This email address is already registered.',
    });
  }

  const passwordHash = await hashPassword(value.password);
  try {
    const userId = await userRepository.createUser(pool, {
      name: value.name,
      email: value.email,
      passwordHash,
      role: ROLES.STUDENT,
    });
    return { userId, name: value.name, email: value.email };
  } catch (error) {
    // Two sign-ups with the same email at the same moment: the UNIQUE key wins.
    if (error.code === 'ER_DUP_ENTRY') {
      throw new AppError(409, 'This email address is already registered.', {
        email: 'This email address is already registered.',
      });
    }
    throw error;
  }
}

/**
 * Verifies credentials for the given role. Every failure – unknown email,
 * wrong password or wrong role – gives the same message (FR-STU-LOG-05,
 * FR-ADM-LOG-06).
 */
async function authenticate(body, requiredRole) {
  const { value, errors } = validateLogin(body);
  if (Object.keys(errors).length) {
    throw new AppError(400, MESSAGES.LOGIN_FIELDS_REQUIRED, errors);
  }

  const user = await userRepository.findByEmail(pool, value.email);
  const passwordMatches = await verifyPassword(value.password, user ? user.password_hash : DUMMY_HASH);

  if (!user || !passwordMatches || user.role !== requiredRole) {
    throw new AppError(401, MESSAGES.INVALID_CREDENTIALS);
  }
  return { userId: user.user_id, name: user.name, email: user.email, role: user.role };
}

const loginStudent = (body) => authenticate(body, ROLES.STUDENT);
const loginAdmin = (body) => authenticate(body, ROLES.ADMIN);

module.exports = { registerStudent, loginStudent, loginAdmin, hashPassword, verifyPassword };
