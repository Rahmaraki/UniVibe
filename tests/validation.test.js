/**
 * Unit tests for the server-side validation rules (STS Section 5: Unit testing).
 * Run with:  npm run test:unit   (no database needed)
 */
const test = require('node:test');
const assert = require('node:assert/strict');
const v = require('../src/utils/validation');
const { hasStarted, toDateString } = require('../src/utils/datetime');

const inDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return toDateString(d); };
const validEvent = () => ({
  title: 'AI Workshop', description: 'Introduction to machine learning for students.', eventDate: inDays(7),
  eventTime: '10:00', location: 'Hall 3', category: 'Workshops', capacity: '50',
});

test('Student registration: valid data has no errors (TC-REG-01)', () => {
  const { errors, value } = v.validateRegistration({ name: ' Noura Test ', email: 'NewStudent@UniVibe.com', password: 'Student123', confirmPassword: 'Student123' });
  assert.deepEqual(errors, {});
  assert.equal(value.name, 'Noura Test');
  assert.equal(value.email, 'newstudent@univibe.com');
});

test('Student registration: 8-character password is accepted (TC-REG-03)', () => {
  const { errors } = v.validateRegistration({ name: 'Lama Test', email: 'lama@univibe.com', password: 'Abcd1234', confirmPassword: 'Abcd1234' });
  assert.deepEqual(errors, {});
});

test('Student registration: every empty field gets its own error (TC-REG-04..08)', () => {
  const { errors } = v.validateRegistration({});
  assert.deepEqual(Object.keys(errors).sort(), ['confirmPassword', 'email', 'name', 'password']);
});

test('Student registration: invalid email, short password, mismatch (TC-REG-09..11)', () => {
  assert.ok(v.validateRegistration({ name: 'a', email: 'student.univibe.com', password: 'Student123', confirmPassword: 'Student123' }).errors.email);
  assert.match(v.validateRegistration({ name: 'a', email: 'a@b.com', password: 'Abc123', confirmPassword: 'Abc123' }).errors.password, /at least 8/);
  assert.match(v.validateRegistration({ name: 'a', email: 'a@b.com', password: 'Student123', confirmPassword: 'Student456' }).errors.confirmPassword, /do not match/);
});

test('Login: both fields required (TC-LOG-05..07)', () => {
  assert.deepEqual(Object.keys(v.validateLogin({}).errors).sort(), ['email', 'password']);
  assert.ok(v.validateLogin({ email: 'a@b.com' }).errors.password);
});

test('Profile: phone rules and optional phone (TC-PRF-03..07)', () => {
  assert.deepEqual(v.validateProfile({ name: 'Sara Ahmed', phoneNumber: '0501234567' }).errors, {});
  assert.deepEqual(v.validateProfile({ name: 'Sara Ahmed', phoneNumber: '+966501234567' }).errors, {});
  assert.deepEqual(v.validateProfile({ name: 'Sara Ahmed', phoneNumber: '' }).errors, {});
  assert.ok(v.validateProfile({ name: 'Sara Ahmed', phoneNumber: '05AB123456' }).errors.phoneNumber);
  assert.ok(v.validateProfile({ name: 'Sara Ahmed', phoneNumber: '05-0123-4567' }).errors.phoneNumber);
  assert.ok(v.validateProfile({ name: '', phoneNumber: '' }).errors.name);
});

test('Password change rules (TC-PRF-11, TC-PRF-12)', () => {
  assert.ok(v.validatePasswordChange({ currentPassword: 'x', newPassword: 'Abc123', confirmNewPassword: 'Abc123' }).errors.newPassword);
  assert.ok(v.validatePasswordChange({ currentPassword: 'x', newPassword: 'UniVibe123', confirmNewPassword: 'UniVibe456' }).errors.confirmNewPassword);
  assert.deepEqual(v.validatePasswordChange({ currentPassword: 'x', newPassword: 'UniVibe123', confirmNewPassword: 'UniVibe123' }).errors, {});
});

test('Add Event: valid event passes and capacity becomes a number (TC-ADD-02)', () => {
  const { errors, value } = v.validateEvent(validEvent());
  assert.deepEqual(errors, {});
  assert.equal(value.capacity, 50);
  assert.equal(value.eventTime, '10:00:00');
});

test('Add Event: each missing field is reported (TC-ADD-04..11)', () => {
  const { errors } = v.validateEvent({});
  assert.deepEqual(Object.keys(errors).sort(), ['capacity', 'category', 'description', 'eventDate', 'eventTime', 'location', 'title']);
});

test('Add Event: past date and past time today are rejected (TC-ADD-12, TC-ADD-13)', () => {
  assert.ok(v.validateEvent({ ...validEvent(), eventDate: inDays(-1) }).errors.eventDate);
  const now = new Date(2026, 11, 9, 15, 0, 0);
  const pastToday = v.validateEvent({ ...validEvent(), eventDate: '2026-12-09', eventTime: '14:00' }, { now });
  assert.ok(pastToday.errors.eventTime);
  const laterToday = v.validateEvent({ ...validEvent(), eventDate: '2026-12-09', eventTime: '16:00' }, { now });
  assert.deepEqual(laterToday.errors, {}); // TC-ADD-14
});

test('Add Event: category must be from the predefined list (TC-ADD-15, TC-ADD-16)', () => {
  for (const category of ['Academic', 'Workshops', 'Cultural', 'Sports', 'Social', 'Other']) {
    assert.deepEqual(v.validateEvent({ ...validEvent(), category }).errors, {});
  }
  assert.ok(v.validateEvent({ ...validEvent(), category: 'Music' }).errors.category);
});

test('Add Event: capacity must be a whole number greater than zero (TC-ADD-17..21)', () => {
  for (const capacity of ['0', '-5', '10.5', 'abc']) {
    assert.ok(v.validateEvent({ ...validEvent(), capacity }).errors.capacity, `capacity ${capacity}`);
  }
  assert.deepEqual(v.validateEvent({ ...validEvent(), capacity: '1' }).errors, {});
});

test('Edit Event: past date allowed when the date/time check is off (TC-EDT-13)', () => {
  assert.deepEqual(v.validateEvent({ ...validEvent(), eventDate: inDays(-5) }, { checkDateTime: false }).errors, {});
});

test('Event query: invalid category or date is rejected', () => {
  assert.ok(v.validateEventQuery({ category: 'Music' }).errors.category);
  assert.ok(v.validateEventQuery({ date: '2026-02-30' }).errors.date);
  assert.deepEqual(v.validateEventQuery({ category: 'Academic', date: '2026-12-20', search: 'workshop' }).errors, {});
});

test('clean() trims text and removes control characters', () => {
  assert.equal(v.clean('  hello\u0000 '), 'hello');
  assert.equal(v.clean(undefined), '');
});

test('hasStarted(): start time reached or passed', () => {
  const now = new Date(2026, 11, 9, 10, 0, 0);
  assert.equal(hasStarted('2026-12-09', '10:00:00', now), true);
  assert.equal(hasStarted('2026-12-09', '10:01:00', now), false);
  assert.equal(hasStarted('2026-12-08', '23:00:00', now), true);
});
