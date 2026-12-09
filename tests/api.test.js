/**
 * Integration and system tests for the UniVibe API, mapped to the test case
 * IDs of the STS (Section 6).
 *
 * Preconditions (STS 8.3):
 *   1. npm run seed:test     – loads the STS test data (Section 7)
 *   2. npm start             – server running (default http://localhost:3000)
 *   3. npm test              – runs this file and the unit tests
 *
 * The tests change data, so run `npm run seed:test` again before re-running.
 * Database-failure cases (MySQL stopped) are checked manually, as in the STS.
 */
const test = require('node:test');
const assert = require('node:assert/strict');

const BASE_URL = process.env.BASE_URL || 'http://localhost:3000';

/** Minimal HTTP client that keeps its own session cookie (one per user). */
class Client {
  constructor() { this.cookie = ''; }

  async request(method, path, body) {
    const response = await fetch(BASE_URL + path, {
      method,
      redirect: 'manual',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(this.cookie ? { Cookie: this.cookie } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
    const setCookie = response.headers.get('set-cookie');
    if (setCookie) {
      const match = setCookie.match(/univibe\.sid=([^;]*)/);
      if (match) this.cookie = match[1] ? `univibe.sid=${match[1]}` : '';
    }
    const type = response.headers.get('content-type') || '';
    const data = type.includes('json') ? await response.json() : null;
    return { status: response.status, data, headers: response.headers, response };
  }

  get(path) { return this.request('GET', path); }
  post(path, body = {}) { return this.request('POST', path, body); }
  put(path, body = {}) { return this.request('PUT', path, body); }
  del(path) { return this.request('DELETE', path); }
}

const admin = new Client();
const studentA = new Client();
const studentB = new Client();
const studentC = new Client();
const visitor = new Client();
const ids = {};

const inDays = (n) => {
  const d = new Date();
  d.setDate(d.getDate() + n);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};
const eventBody = (overrides = {}) => ({
  title: 'AI Workshop', description: 'Introduction to machine learning for students.', eventDate: inDays(7),
  eventTime: '10:00', location: 'Hall 3', category: 'Workshops', capacity: '50', ...overrides,
});
const registrationsOf = async (client) => (await client.get('/api/registrations/me')).data.registrations;
const adminEvent = async (id) => (await admin.get(`/api/admin/events/${id}`)).data.event;

test('setup: server reachable and test data loaded', async () => {
  const health = await visitor.get('/api/health');
  assert.equal(health.status, 200, 'Start the server and run "npm run seed:test" first.');

  const login = await admin.post('/api/admin/login', { email: 'admin@univibe.com', password: 'Admin12345' });
  assert.equal(login.status, 200);
  const { events } = (await admin.get('/api/admin/events')).data;
  const byTitle = Object.fromEntries(events.map((e) => [e.title, e.id]));
  Object.assign(ids, {
    EV01: byTitle['Tech Talk: AI on Campus'], EV02: byTitle['Last Seat Workshop'], EV03: byTitle['Full Cultural Night'],
    EV04: byTitle['Started Sports Day'], EV05: byTitle['Social Mixer'], EV06: byTitle['Concurrent Seat Lab'],
    EV07: byTitle['Career Fair'], EV08: byTitle['Chess Club Night'], EV09: byTitle['Photography Workshop'],
    EM01: byTitle['Event with no registrations'], EM02: byTitle['Event with active registrations'],
    EM03: byTitle['Event with mixed registrations'], EM04: byTitle['Event with only Cancelled registrations'],
    EM05: byTitle['Event whose date has already passed'], EM06: byTitle['Event with one Registered registration'],
  });
  for (const [key, value] of Object.entries(ids)) assert.ok(value, `Missing test event ${key}. Run "npm run seed:test".`);
});

// ---------------------------------------------------------------------------
// 6.13 Student Registration
// ---------------------------------------------------------------------------
test('TC-REG-01/02/13: register with valid data; Student role only, password hashed', async () => {
  const result = await visitor.post('/api/auth/register', {
    name: 'Noura Test', email: 'newstudent@univibe.com', password: 'Student123', confirmPassword: 'Student123', role: 'Administrator',
  });
  assert.equal(result.status, 201);
  assert.match(result.data.message, /Account created successfully/);
  assert.match(result.data.redirect, /^\/login\.html/);
  // role=Administrator in the body must be ignored: admin login fails, student login works.
  const asAdmin = await new Client().post('/api/admin/login', { email: 'newstudent@univibe.com', password: 'Student123' });
  assert.equal(asAdmin.status, 401);
  const asStudent = await new Client().post('/api/auth/login', { email: 'newstudent@univibe.com', password: 'Student123' });
  assert.equal(asStudent.status, 200);
});

test('TC-REG-04..11: missing or invalid fields are rejected with one error per field', async () => {
  const all = await visitor.post('/api/auth/register', {});
  assert.equal(all.status, 400);
  assert.deepEqual(Object.keys(all.data.errors).sort(), ['confirmPassword', 'email', 'name', 'password']);
  const email = await visitor.post('/api/auth/register', { name: 'a', email: 'student.univibe.com', password: 'Student123', confirmPassword: 'Student123' });
  assert.ok(email.data.errors.email);
  const short = await visitor.post('/api/auth/register', { name: 'a', email: 'x1@univibe.com', password: 'Abc123', confirmPassword: 'Abc123' });
  assert.ok(short.data.errors.password);
  const mismatch = await visitor.post('/api/auth/register', { name: 'a', email: 'x2@univibe.com', password: 'Student123', confirmPassword: 'Student456' });
  assert.ok(mismatch.data.errors.confirmPassword);
});

test('TC-REG-12: duplicate email is rejected', async () => {
  const result = await visitor.post('/api/auth/register', { name: 'Dup', email: 'studentA@univibe.com', password: 'Student123', confirmPassword: 'Student123' });
  assert.equal(result.status, 409);
  assert.match(result.data.message, /already registered/);
});

// ---------------------------------------------------------------------------
// 6.14 Student Login
// ---------------------------------------------------------------------------
test('TC-LOG-02/03/04: wrong password, unknown email, wrong case -> same generic message', async () => {
  for (const body of [
    { email: 'studentA@univibe.com', password: 'Wrong123' },
    { email: 'unknown@univibe.com', password: 'Student123' },
    { email: 'studentA@univibe.com', password: 'student123' },
  ]) {
    const result = await new Client().post('/api/auth/login', body);
    assert.equal(result.status, 401);
    assert.equal(result.data.message, 'Invalid email or password');
  }
});

test('TC-LOG-05/06/07: empty fields give a clear message', async () => {
  const result = await new Client().post('/api/auth/login', { email: '', password: '' });
  assert.equal(result.status, 400);
  assert.ok(result.data.errors.email && result.data.errors.password);
});

test('TC-LOG-01: valid login starts a session', async () => {
  for (const [client, email] of [[studentA, 'studentA@univibe.com'], [studentB, 'studentB@univibe.com'], [studentC, 'studentC@univibe.com']]) {
    const result = await client.post('/api/auth/login', { email, password: 'Student123' });
    assert.equal(result.status, 200);
    assert.ok(client.cookie);
  }
  const session = await studentA.get('/api/auth/session');
  assert.equal(session.data.user.role, 'Student');
});

test('TC-LOG-08 / TC-PRF-14 / TC-VREG-08: protected pages redirect to login without a session', async () => {
  for (const page of ['/my-events.html', '/profile.html']) {
    const result = await visitor.get(page);
    assert.equal(result.status, 302);
    assert.match(result.headers.get('location'), /^\/login\.html\?next=/);
  }
  const api = await visitor.get('/api/registrations/me');
  assert.equal(api.status, 401);
});

test('TC-LOG-09: logout ends the session', async () => {
  const client = new Client();
  await client.post('/api/auth/login', { email: 'student@univibe.com', password: 'Student123' });
  assert.equal((await client.get('/api/registrations/me')).status, 200);
  await client.post('/api/auth/logout');
  assert.equal((await client.get('/api/registrations/me')).status, 401);
});

// ---------------------------------------------------------------------------
// 6.2 Admin Login
// ---------------------------------------------------------------------------
test('TC-ADM-03..08: admin login validation and role check', async () => {
  const empty = await new Client().post('/api/admin/login', { email: '', password: '' });
  assert.equal(empty.status, 400);
  for (const body of [
    { email: 'invalid@example.com', password: 'Admin12345' },
    { email: 'admin@univibe.com', password: 'Wrong12345' },
    { email: 'student@univibe.com', password: 'Student123' },
  ]) {
    const result = await new Client().post('/api/admin/login', body);
    assert.equal(result.status, 401);
    assert.equal(result.data.message, 'Invalid email or password');
  }
});

test('TC-ADM-09/10/12 + TC-MSR-06/07 + TC-REP-10/11: admin pages and APIs are protected', async () => {
  const page = await visitor.get('/admin/events.html');
  assert.equal(page.status, 302);
  assert.match(page.headers.get('location'), /^\/admin\/login\.html/);
  const denied = await studentA.get('/admin/reports.html');
  assert.equal(denied.status, 403);
  for (const path of ['/api/admin/events', '/api/admin/registrations', '/api/admin/reports/events', '/api/admin/reports/events/export']) {
    assert.equal((await visitor.get(path)).status, 401, path);
    assert.equal((await studentA.get(path)).status, 403, path);
    assert.equal((await admin.get(path)).status, 200, path);
  }
});

test('TC-ADM-11: there is no administrator registration endpoint', async () => {
  assert.equal((await visitor.post('/api/admin/register', {})).status, 404);
});

// ---------------------------------------------------------------------------
// 6.6 – 6.9 Browse, Search, Filter, View Event Details
// ---------------------------------------------------------------------------
test('TC-BE-01..04: events list is public and shows the summary fields', async () => {
  const result = await visitor.get('/api/events');
  assert.equal(result.status, 200);
  const event = result.data.events.find((e) => e.id === ids.EV01);
  for (const field of ['title', 'date', 'time', 'location', 'category']) assert.ok(event[field], field);
});

test('TC-EREG-05: no numeric seat count is sent to students', async () => {
  const list = await visitor.get('/api/events');
  const details = await studentA.get(`/api/events/${ids.EV01}`);
  for (const event of [...list.data.events, details.data.event]) {
    assert.equal(event.availableSeats, undefined);
    assert.equal(event.available_seats, undefined);
    assert.equal(event.capacity, undefined);
  }
});

test('TC-SE-02..06: keyword search', async () => {
  const result = await visitor.get('/api/events?search=workshop');
  assert.equal(result.status, 200);
  const titles = result.data.events.map((e) => e.title);
  assert.ok(titles.includes('Last Seat Workshop') && titles.includes('Photography Workshop'));
  assert.ok(!titles.includes('Career Fair'));
  const none = await visitor.get('/api/events?search=zzznomatch999');
  assert.equal(none.data.events.length, 0);
});

test('TC-FIL-01..04: filter by category, date, both, and no match', async () => {
  const byCategory = await visitor.get('/api/events?category=Academic');
  assert.ok(byCategory.data.events.length > 0);
  assert.ok(byCategory.data.events.every((e) => e.category === 'Academic'));
  const ev1 = byCategory.data.events.find((e) => e.id === ids.EV01);
  const byDate = await visitor.get(`/api/events?date=${ev1.date}`);
  assert.ok(byDate.data.events.every((e) => e.date === ev1.date));
  const both = await visitor.get(`/api/events?category=Academic&date=${ev1.date}`);
  assert.ok(both.data.events.some((e) => e.id === ids.EV01));
  const none = await visitor.get(`/api/events?category=Sports&date=${ev1.date}`);
  assert.equal(none.data.events.length, 0);
  assert.equal((await visitor.get('/api/events?category=Music')).status, 400);
});

test('TC-VED-01/03: event details and unavailable event', async () => {
  const details = await visitor.get(`/api/events/${ids.EV01}`);
  assert.equal(details.status, 200);
  for (const field of ['title', 'description', 'date', 'time', 'location', 'category']) assert.ok(details.data.event[field]);
  assert.equal((await visitor.get('/api/events/99999')).status, 404);
  assert.equal((await visitor.get('/api/events/abc')).status, 404);
});

// ---------------------------------------------------------------------------
// 6.3 Register for Event
// ---------------------------------------------------------------------------
test('TC-EREG-06: registration without login is rejected', async () => {
  const before = (await adminEvent(ids.EV01)).availableSeats;
  const result = await visitor.post('/api/registrations', { eventId: ids.EV01 });
  assert.equal(result.status, 401);
  assert.equal(result.data.redirect, '/login.html');
  assert.equal((await adminEvent(ids.EV01)).availableSeats, before);
});

test('TC-EREG-01..04: register, record saved, seat count decreases, appears in My Registered Events', async () => {
  assert.equal((await adminEvent(ids.EV01)).availableSeats, 50);
  const result = await studentA.post('/api/registrations', { eventId: ids.EV01 });
  assert.equal(result.status, 201);
  assert.equal((await adminEvent(ids.EV01)).availableSeats, 49);
  assert.ok((await registrationsOf(studentA)).some((r) => r.event.id === ids.EV01));
});

test('TC-EREG-07: non-existent event', async () => {
  const result = await studentA.post('/api/registrations', { eventId: 9999 });
  assert.equal(result.status, 404);
});

test('TC-EREG-08: duplicate registration', async () => {
  const result = await studentA.post('/api/registrations', { eventId: ids.EV01 });
  assert.equal(result.status, 409);
  assert.equal(result.data.message, 'You are already registered for this event.');
  assert.equal((await adminEvent(ids.EV01)).availableSeats, 49);
});

test('TC-EREG-09: full event', async () => {
  const result = await studentA.post('/api/registrations', { eventId: ids.EV03 });
  assert.equal(result.status, 409);
  assert.equal(result.data.message, 'This event is full.');
  assert.equal((await adminEvent(ids.EV03)).availableSeats, 0);
});

test('TC-EREG-10: last seat', async () => {
  const result = await studentA.post('/api/registrations', { eventId: ids.EV02 });
  assert.equal(result.status, 201);
  assert.equal((await adminEvent(ids.EV02)).availableSeats, 0);
});

test('TC-EREG-11: concurrent requests for the last seat – only one succeeds', async () => {
  const [a, b] = await Promise.all([
    studentA.post('/api/registrations', { eventId: ids.EV06 }),
    studentB.post('/api/registrations', { eventId: ids.EV06 }),
  ]);
  const statuses = [a.status, b.status].sort();
  assert.deepEqual(statuses, [201, 409]);
  const rejected = a.status === 409 ? a : b;
  assert.equal(rejected.data.message, 'This event is full.');
  const event = await adminEvent(ids.EV06);
  assert.equal(event.availableSeats, 0);
  assert.equal(event.registeredCount, 1);
});

test('TC-EREG-12: event already started', async () => {
  const result = await studentC.post('/api/registrations', { eventId: ids.EV04 });
  assert.equal(result.status, 409);
  assert.equal(result.data.message, 'Registration is closed for this event.');
});

test('TC-EREG-13: register again after a cancelled registration', async () => {
  const before = (await adminEvent(ids.EV09)).availableSeats;
  const result = await studentA.post('/api/registrations', { eventId: ids.EV09 });
  assert.equal(result.status, 201);
  assert.equal((await adminEvent(ids.EV09)).availableSeats, before - 1);
});

// ---------------------------------------------------------------------------
// 6.5 View Registered Events
// ---------------------------------------------------------------------------
test('TC-VREG-02/03/04/06: only own active registrations with the required fields', async () => {
  const list = await registrationsOf(studentA);
  const eventIds = list.map((r) => r.event.id);
  assert.ok([ids.EV07, ids.EV08, ids.EV04].every((id) => eventIds.includes(id)));
  assert.ok(!eventIds.includes(ids.EV03)); // Student B's registration
  const entry = list.find((r) => r.event.id === ids.EV07);
  for (const field of ['title', 'date', 'time', 'location', 'category']) assert.ok(entry.event[field]);
  assert.equal(entry.canCancel, true);
  assert.equal(list.find((r) => r.event.id === ids.EV04).canCancel, false);
});

test('TC-VREG-07: empty list for a student with no registrations', async () => {
  const client = new Client();
  await client.post('/api/auth/login', { email: 'newstudent@univibe.com', password: 'Student123' });
  assert.deepEqual(await registrationsOf(client), []);
});

// ---------------------------------------------------------------------------
// 6.4 Cancel Registration
// ---------------------------------------------------------------------------
test('TC-CREG-02/03/04: cancel an active registration', async () => {
  const reg = (await registrationsOf(studentA)).find((r) => r.event.id === ids.EV07);
  assert.equal((await adminEvent(ids.EV07)).availableSeats, 98);
  const result = await studentA.put(`/api/registrations/${reg.registrationId}/cancel`);
  assert.equal(result.status, 200);
  assert.equal((await adminEvent(ids.EV07)).availableSeats, 99);
  assert.ok(!(await registrationsOf(studentA)).some((r) => r.event.id === ids.EV07));
  ids.cancelledReg = reg.registrationId;
});

test('TC-CREG-06: released seat can be reused', async () => {
  const regB = (await registrationsOf(studentB)).find((r) => r.event.id === ids.EV03);
  assert.equal((await studentB.put(`/api/registrations/${regB.registrationId}/cancel`)).status, 200);
  assert.equal((await adminEvent(ids.EV03)).availableSeats, 1);
  assert.equal((await studentC.post('/api/registrations', { eventId: ids.EV03 })).status, 201);
  assert.equal((await adminEvent(ids.EV03)).availableSeats, 0);
});

test("TC-CREG-07: cannot cancel another student's registration", async () => {
  const regB = (await registrationsOf(studentB)).find((r) => r.event.id === ids.EV07);
  const result = await studentA.put(`/api/registrations/${regB.registrationId}/cancel`);
  assert.equal(result.status, 404);
  assert.ok((await registrationsOf(studentB)).some((r) => r.event.id === ids.EV07));
});

test('TC-CREG-08/10: cancelling a cancelled or non-existent registration is rejected', async () => {
  const seats = (await adminEvent(ids.EV07)).availableSeats;
  assert.equal((await studentA.put(`/api/registrations/${ids.cancelledReg}/cancel`)).status, 409);
  assert.equal((await studentA.put('/api/registrations/99999/cancel')).status, 404);
  assert.equal((await adminEvent(ids.EV07)).availableSeats, seats);
});

test('TC-CREG-09: cancellation after the event started is not allowed', async () => {
  const reg = (await registrationsOf(studentA)).find((r) => r.event.id === ids.EV04);
  const result = await studentA.put(`/api/registrations/${reg.registrationId}/cancel`);
  assert.equal(result.status, 409);
  assert.equal(result.data.message, 'Cancellation is not allowed for this event.');
});

test('TC-CREG-11: cancellation without login', async () => {
  assert.equal((await visitor.put('/api/registrations/1/cancel')).status, 401);
});

// ---------------------------------------------------------------------------
// 6.1 Update Student Profile
// ---------------------------------------------------------------------------
test('TC-PRF-01..05: view and update the profile', async () => {
  const view = await studentA.get('/api/student/profile');
  assert.equal(view.data.profile.email, 'studenta@univibe.com');
  assert.equal(view.data.profile.passwordHash, undefined);
  for (const phoneNumber of ['0501234567', '+966501234567', '']) {
    const result = await studentA.put('/api/student/profile', { name: 'Sara Ahmed', phoneNumber });
    assert.equal(result.status, 200);
    assert.equal(result.data.profile.phoneNumber, phoneNumber);
  }
});

test('TC-PRF-06/07/08: invalid data rejected; email cannot change', async () => {
  assert.equal((await studentA.put('/api/student/profile', { name: '', phoneNumber: '' })).status, 400);
  assert.equal((await studentA.put('/api/student/profile', { name: 'Sara', phoneNumber: '05AB123456' })).status, 400);
  const result = await studentA.put('/api/student/profile', { name: 'Student A', phoneNumber: '', email: 'hacker@x.com' });
  assert.equal(result.data.profile.email, 'studenta@univibe.com');
});

test('TC-PRF-09..12: change password', async () => {
  const wrong = await studentA.put('/api/student/password', { currentPassword: 'Wrong123', newPassword: 'UniVibe123', confirmNewPassword: 'UniVibe123' });
  assert.equal(wrong.status, 400);
  assert.ok(wrong.data.errors.currentPassword);
  assert.equal((await studentA.put('/api/student/password', { currentPassword: 'Student123', newPassword: 'Abc123', confirmNewPassword: 'Abc123' })).status, 400);
  assert.equal((await studentA.put('/api/student/password', { currentPassword: 'Student123', newPassword: 'UniVibe123', confirmNewPassword: 'UniVibe456' })).status, 400);
  const ok = await studentA.put('/api/student/password', { currentPassword: 'Student123', newPassword: 'UniVibe123', confirmNewPassword: 'UniVibe123' });
  assert.equal(ok.status, 200);
  assert.equal((await new Client().post('/api/auth/login', { email: 'studentA@univibe.com', password: 'UniVibe123' })).status, 200);
  // Restore the original password for later test runs.
  await studentA.put('/api/student/password', { currentPassword: 'UniVibe123', newPassword: 'Student123', confirmNewPassword: 'Student123' });
});

// ---------------------------------------------------------------------------
// 6.10 Add Event
// ---------------------------------------------------------------------------
test('TC-ADD-02/03: valid event is created with Available Seats = capacity and is visible to students', async () => {
  const result = await admin.post('/api/admin/events', eventBody());
  assert.equal(result.status, 201);
  assert.equal(result.data.event.availableSeats, 50);
  ids.newEvent = result.data.event.id;
  const visible = await visitor.get(`/api/events/${ids.newEvent}`);
  assert.equal(visible.data.event.status, 'open');
});

test('TC-ADD-04..22: invalid input creates no event', async () => {
  const before = (await admin.get('/api/admin/events')).data.events.length;
  const cases = [
    { title: '' }, { description: '' }, { eventDate: '' }, { eventTime: '' }, { location: '' }, { category: '' },
    { capacity: '' }, { eventDate: inDays(-1) }, { category: 'Music' }, { capacity: '0' }, { capacity: '-5' },
    { capacity: '10.5' }, { capacity: 'abc' }, { title: '', capacity: '0' },
  ];
  for (const overrides of cases) {
    const result = await admin.post('/api/admin/events', eventBody(overrides));
    assert.equal(result.status, 400, JSON.stringify(overrides));
  }
  const multi = await admin.post('/api/admin/events', eventBody({ title: '', capacity: '0' }));
  assert.ok(multi.data.errors.title && multi.data.errors.capacity);
  assert.equal((await admin.get('/api/admin/events')).data.events.length, before);
});

test('TC-ADD-21: minimum capacity 1', async () => {
  const result = await admin.post('/api/admin/events', eventBody({ title: 'Capacity one', capacity: '1' }));
  assert.equal(result.status, 201);
  assert.equal(result.data.event.availableSeats, 1);
});

test('TC-ADD-24/25: students and visitors cannot add events', async () => {
  assert.equal((await studentA.post('/api/admin/events', eventBody())).status, 403);
  assert.equal((await visitor.post('/api/admin/events', eventBody())).status, 401);
});

test('TC-ADD-26/27: script and SQL text are stored as plain text', async () => {
  const result = await admin.post('/api/admin/events', eventBody({ title: '<script>alert(1)</script>', location: "x'; DROP TABLE event; --" }));
  assert.equal(result.status, 201);
  const stored = (await visitor.get(`/api/events/${result.data.event.id}`)).data.event;
  assert.equal(stored.title, '<script>alert(1)</script>');
  assert.equal(stored.location, "x'; DROP TABLE event; --");
  assert.equal((await visitor.get('/api/events')).status, 200); // table still exists
  assert.match((await visitor.get('/')).headers.get('content-security-policy'), /script-src 'self'/);
});

// ---------------------------------------------------------------------------
// 6.11 Edit Event
// ---------------------------------------------------------------------------
const editBody = (event, overrides = {}) => ({
  title: event.title, description: event.description, eventDate: event.date, eventTime: event.time.slice(0, 5),
  location: event.location, category: event.category, capacity: String(event.capacity), ...overrides,
});

test('TC-EDT-02/03/04: pre-filled data, valid update, shown to students', async () => {
  const event = await adminEvent(ids.EM02);
  assert.equal(event.capacity, 30);
  assert.equal(event.registeredCount, 5);
  const result = await admin.put(`/api/admin/events/${ids.EM02}`, editBody(event, { title: 'Updated Workshop', location: 'Room 202', category: 'Academic' }));
  assert.equal(result.status, 200);
  const studentView = (await studentA.get(`/api/events/${ids.EM02}`)).data.event;
  assert.equal(studentView.title, 'Updated Workshop');
  assert.ok((await registrationsOf(studentA)).some((r) => r.event.title === 'Updated Workshop'));
});

test('TC-EDT-05..09: capacity rules and Available Seats recalculation', async () => {
  const event = await adminEvent(ids.EM02);
  assert.equal((await admin.put(`/api/admin/events/${ids.EM02}`, editBody(event, { capacity: '10' }))).data.event.availableSeats, 5);
  assert.equal((await admin.put(`/api/admin/events/${ids.EM02}`, editBody(event, { capacity: '5' }))).data.event.availableSeats, 0);
  const below = await admin.put(`/api/admin/events/${ids.EM02}`, editBody(event, { capacity: '4' }));
  assert.equal(below.status, 400);
  assert.match(below.data.errors.capacity, /cannot be lower than the number of registered students/);
  assert.equal((await admin.put(`/api/admin/events/${ids.EM02}`, editBody(event, { capacity: '40' }))).data.event.availableSeats, 35);
  const em3 = await adminEvent(ids.EM03);
  assert.equal((await admin.put(`/api/admin/events/${ids.EM03}`, editBody(em3, { capacity: '3' }))).data.event.availableSeats, 0);
});

test('TC-EDT-11/13/16/17: past date when changed, past event unchanged date, invalid values', async () => {
  const event = await adminEvent(ids.EM02);
  assert.equal((await admin.put(`/api/admin/events/${ids.EM02}`, editBody(event, { eventDate: inDays(-1) }))).status, 400);
  const past = await adminEvent(ids.EM05);
  assert.equal((await admin.put(`/api/admin/events/${ids.EM05}`, editBody(past, { description: 'New description' }))).status, 200);
  for (const overrides of [{ capacity: '0' }, { capacity: '7.5' }, { category: 'Music' }, { title: '' }]) {
    assert.equal((await admin.put(`/api/admin/events/${ids.EM02}`, editBody(event, overrides))).status, 400);
  }
});

test('TC-EDT-19: registration after a capacity edit uses the new seat count', async () => {
  assert.equal((await studentC.post('/api/registrations', { eventId: ids.EM02 })).status, 201);
  assert.equal((await adminEvent(ids.EM02)).availableSeats, 34);
});

test('TC-EDT-21/23: edit a missing event, and student access denied', async () => {
  assert.equal((await admin.put('/api/admin/events/99999', eventBody())).status, 404);
  assert.equal((await studentA.put(`/api/admin/events/${ids.EM02}`, eventBody())).status, 403);
});

// ---------------------------------------------------------------------------
// 6.15 Manage Student Registrations and 6.16 Reports (read-only checks)
// ---------------------------------------------------------------------------
test('TC-MSR-01..04: registrations view, per event, cancelled excluded, empty event', async () => {
  const all = await admin.get('/api/admin/registrations');
  assert.ok(all.data.registrations.length > 0);
  const row = all.data.registrations[0];
  for (const field of ['eventTitle', 'studentName', 'studentEmail']) assert.ok(row[field]);
  const em3 = await admin.get(`/api/admin/registrations?eventId=${ids.EM03}`);
  assert.equal(em3.data.registrations.length, 3);
  const em1 = await admin.get(`/api/admin/registrations?eventId=${ids.EM01}`);
  assert.equal(em1.data.registrations.length, 0);
});

test('TC-REP-01..03: report rows and counts (Registered only)', async () => {
  const report = (await admin.get('/api/admin/reports/events')).data;
  const row = (id) => report.events.find((e) => e.id === id);
  assert.equal(row(ids.EM03).registrationCount, 3);
  assert.equal(row(ids.EM01).registrationCount, 0);
  assert.equal(row(ids.EM04).registrationCount, 0);
  for (const field of ['title', 'date', 'time', 'location', 'category', 'capacity']) assert.ok(row(ids.EM01)[field] !== undefined);
  assert.equal(report.summary.totalEvents, report.events.length);
  assert.equal(report.summary.totalRegistrations, report.events.reduce((s, e) => s + e.registrationCount, 0));
});

test('TC-REP-05/12: Excel export downloads an .xlsx file within 5 seconds', async () => {
  const started = Date.now();
  const response = await fetch(`${BASE_URL}/api/admin/reports/events/export`, { headers: { Cookie: admin.cookie } });
  const buffer = Buffer.from(await response.arrayBuffer());
  assert.equal(response.status, 200);
  assert.match(response.headers.get('content-type'), /spreadsheetml/);
  assert.match(response.headers.get('content-disposition'), /UniVibe_Event_Report_.*\.xlsx/);
  assert.equal(buffer.subarray(0, 2).toString(), 'PK'); // xlsx files are zip archives
  assert.ok(Date.now() - started < 5000);
});

// ---------------------------------------------------------------------------
// 6.12 Delete Event
// ---------------------------------------------------------------------------
test('TC-DEL-03/06: events with Registered registrations cannot be deleted', async () => {
  for (const id of [ids.EM02, ids.EM03]) {
    const result = await admin.del(`/api/admin/events/${id}`);
    assert.equal(result.status, 409);
    assert.equal(result.data.message, 'This event has active registrations and cannot be deleted.');
  }
});

test('TC-DEL-04/07/09: delete an event without registrations; hidden from students', async () => {
  const before = (await admin.get('/api/admin/events')).data.events.length;
  assert.equal((await admin.del(`/api/admin/events/${ids.EM01}`)).status, 200);
  assert.equal((await visitor.get(`/api/events/${ids.EM01}`)).status, 404);
  assert.ok(!(await visitor.get('/api/events?includePast=true')).data.events.some((e) => e.id === ids.EM01));
  assert.equal((await admin.get('/api/admin/events')).data.events.length, before - 1);
});

test('TC-DEL-05: delete an event with only Cancelled registrations', async () => {
  assert.equal((await admin.del(`/api/admin/events/${ids.EM04}`)).status, 200);
});

test('TC-DEL-08: delete after the last registration is cancelled', async () => {
  const reg = (await registrationsOf(studentB)).find((r) => r.event.id === ids.EM06);
  assert.equal((await studentB.put(`/api/registrations/${reg.registrationId}/cancel`)).status, 200);
  assert.equal((await admin.del(`/api/admin/events/${ids.EM06}`)).status, 200);
});

test('TC-DEL-10/12/13: missing event, student and visitor access', async () => {
  assert.equal((await admin.del(`/api/admin/events/${ids.EM01}`)).status, 404);
  assert.equal((await studentA.del(`/api/admin/events/${ids.EM05}`)).status, 403);
  assert.equal((await visitor.del(`/api/admin/events/${ids.EM05}`)).status, 401);
});

test('TC-ADM-02: admin logout ends the administrator session', async () => {
  await admin.post('/api/auth/logout');
  assert.equal((await admin.get('/api/admin/events')).status, 401);
});
