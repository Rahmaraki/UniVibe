/**
 * Creates the UniVibe database and loads sample data.
 *
 *   npm run db:setup     (same as npm run seed) – schema + realistic demo data
 *   npm run seed:test    – schema + the exact test data of the STS (Section 7)
 *
 * WARNING: both modes DROP and re-create the three tables.
 *
 * Event dates are calculated relative to today, so "future" events are always
 * in the future and "past" events are always in the past, whenever the script
 * is run (STS 7.5 preparation notes).
 */
const fs = require('fs');
const path = require('path');
const bcrypt = require('bcryptjs');
const mysql = require('mysql2/promise');
const config = require('../src/config/env');
const { toDateString, toDateTimeString } = require('../src/utils/datetime');

const mode = process.argv.includes('--test') ? 'test' : 'demo';

/** Date string `days` from today (negative = in the past). */
function day(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toDateString(date);
}

/** DATETIME string `days` from now. */
function stamp(days) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return toDateTimeString(date);
}

// ---------------------------------------------------------------------------
// Accounts (STS 7.2, 7.3, 7.12). Passwords are hashed below; never stored plain.
// ---------------------------------------------------------------------------
const ACCOUNTS = [
  { key: 'admin', name: 'Dr. Haya Al-Qahtani', email: 'admin@univibe.com', password: 'Admin12345', role: 'Administrator' },
  { key: 'admin2', name: 'Events Office', email: 'events.office@univibe.com', password: 'Admin12345', role: 'Administrator' },
  { key: 'A', name: 'Student A', email: 'studenta@univibe.com', password: 'Student123', role: 'Student', phone: '0501234567' },
  { key: 'B', name: 'Student B', email: 'studentb@univibe.com', password: 'Student123', role: 'Student' },
  { key: 'C', name: 'Student C', email: 'studentc@univibe.com', password: 'Student123', role: 'Student' },
  { key: 'S', name: 'Sara Ahmed', email: 'student@univibe.com', password: 'Student123', role: 'Student' },
  { key: 'D1', name: 'Noura Alghamdi', email: 'noura.alghamdi@univibe.com', password: 'Student123', role: 'Student' },
  { key: 'D2', name: 'Reem Alotaibi', email: 'reem.alotaibi@univibe.com', password: 'Student123', role: 'Student' },
  { key: 'D3', name: 'Lama Alzahrani', email: 'lama.alzahrani@univibe.com', password: 'Student123', role: 'Student' },
  { key: 'D4', name: 'Hessa Aldossary', email: 'hessa.aldossary@univibe.com', password: 'Student123', role: 'Student' },
  { key: 'D5', name: 'Maha Alshehri', email: 'maha.alshehri@univibe.com', password: 'Student123', role: 'Student' },
];

// ---------------------------------------------------------------------------
// Test data – STS Tables 39, 40 and 52
// ---------------------------------------------------------------------------
const TEST_EVENTS = [
  { key: 'EV-01', title: 'Tech Talk: AI on Campus', category: 'Academic', capacity: 50, date: day(10), time: '10:00:00', location: 'Main Hall', description: 'A talk about how artificial intelligence is used across the campus.' },
  { key: 'EV-02', title: 'Last Seat Workshop', category: 'Workshops', capacity: 1, date: day(12), time: '11:00:00', location: 'Lab 2', description: 'Workshop with a single seat (last-seat test).' },
  { key: 'EV-03', title: 'Full Cultural Night', category: 'Cultural', capacity: 1, date: day(14), time: '19:00:00', location: 'Cultural Center', description: 'Cultural night that is already full (Student B registered).' },
  { key: 'EV-04', title: 'Started Sports Day', category: 'Sports', capacity: 20, date: day(-8), time: '10:00:00', location: 'Sports Complex', description: 'Sports day whose start time has passed (inserted directly in the database).' },
  { key: 'EV-05', title: 'Social Mixer', category: 'Social', capacity: 30, date: day(15), time: '18:00:00', location: 'Student Lounge', description: 'Social mixer used for failure, error and response-time tests.' },
  { key: 'EV-06', title: 'Concurrent Seat Lab', category: 'Workshops', capacity: 1, date: day(16), time: '09:00:00', location: 'Lab 4', description: 'One-seat lab used for the concurrent registration test.' },
  { key: 'EV-07', title: 'Career Fair', category: 'Other', capacity: 100, date: day(20), time: '09:00:00', location: 'Exhibition Hall', description: 'Meet employers and explore internships and graduate jobs.' },
  { key: 'EV-08', title: 'Chess Club Night', category: 'Social', capacity: 25, date: day(18), time: '20:00:00', location: 'Library Hall', description: 'An evening of friendly chess games.' },
  { key: 'EV-09', title: 'Photography Workshop', category: 'Workshops', capacity: 40, date: day(22), time: '13:00:00', location: 'Media Lab', description: 'Learn composition, lighting and editing basics.' },
  { key: 'TD-EM-01', title: 'Event with no registrations', category: 'Academic', capacity: 50, date: day(25), time: '10:00:00', location: 'Room 101', description: 'Edit/Delete test event with no registrations.' },
  { key: 'TD-EM-02', title: 'Event with active registrations', category: 'Workshops', capacity: 30, date: day(26), time: '11:00:00', location: 'Room 102', description: 'Edit/Delete test event with five Registered registrations.' },
  { key: 'TD-EM-03', title: 'Event with mixed registrations', category: 'Cultural', capacity: 20, date: day(27), time: '12:00:00', location: 'Room 103', description: 'Three Registered and two Cancelled registrations.' },
  { key: 'TD-EM-04', title: 'Event with only Cancelled registrations', category: 'Social', capacity: 10, date: day(28), time: '13:00:00', location: 'Room 104', description: 'Two Cancelled registrations only.' },
  { key: 'TD-EM-05', title: 'Event whose date has already passed', category: 'Sports', capacity: 25, date: day(-5), time: '14:00:00', location: 'Room 105', description: 'Past event used to edit without changing the date and time.' },
  { key: 'TD-EM-06', title: 'Event with one Registered registration', category: 'Other', capacity: 15, date: day(29), time: '15:00:00', location: 'Room 106', description: 'One Registered registration (Student B).' },
];

// [student key, event key, status]
const TEST_REGISTRATIONS = [
  ['A', 'EV-07', 'Registered'], // TD-SEED-01
  ['B', 'EV-07', 'Registered'], // TD-SEED-02
  ['A', 'EV-08', 'Registered'], // TD-SEED-03
  ['A', 'EV-04', 'Registered'], // TD-SEED-04
  ['A', 'EV-09', 'Cancelled'], //  TD-SEED-05
  ['B', 'EV-03', 'Registered'], // TD-SEED-06
  ['A', 'TD-EM-02', 'Registered'], ['B', 'TD-EM-02', 'Registered'],
  ['D1', 'TD-EM-02', 'Registered'], ['D2', 'TD-EM-02', 'Registered'], ['D3', 'TD-EM-02', 'Registered'],
  ['D1', 'TD-EM-03', 'Registered'], ['D2', 'TD-EM-03', 'Registered'], ['D3', 'TD-EM-03', 'Registered'],
  ['D4', 'TD-EM-03', 'Cancelled'], ['D5', 'TD-EM-03', 'Cancelled'],
  ['D4', 'TD-EM-04', 'Cancelled'], ['D5', 'TD-EM-04', 'Cancelled'],
  ['B', 'TD-EM-06', 'Registered'],
];

// ---------------------------------------------------------------------------
// Demo data – realistic university events
// ---------------------------------------------------------------------------
const DEMO_EVENTS = [
  { key: 'd1', title: 'AI in Healthcare Symposium', category: 'Academic', capacity: 120, date: day(3), time: '10:00:00', location: 'Main Auditorium, Dammam Campus', description: 'Researchers from the College of Medicine and the College of Computer Science present how machine learning supports diagnosis, imaging and hospital operations. The session ends with an open Q&A panel.' },
  { key: 'd2', title: 'Python for Data Analysis Workshop', category: 'Workshops', capacity: 35, date: day(5), time: '13:00:00', location: 'CCSIT Building, Lab 2.14', description: 'A hands-on workshop covering pandas, data cleaning and charts with Matplotlib. Bring your laptop with Python 3 installed. Suitable for beginners.' },
  { key: 'd3', title: 'Saudi Heritage Evening', category: 'Cultural', capacity: 200, date: day(7), time: '19:00:00', location: 'Cultural Center Courtyard', description: 'Celebrate the traditions of the Kingdom with Arabic coffee, traditional crafts, poetry readings and an exhibition of regional heritage.' },
  { key: 'd4', title: 'Inter-College Volleyball Tournament', category: 'Sports', capacity: 64, date: day(9), time: '16:00:00', location: 'Sports Complex, Court A', description: 'Form a team with your college and compete in a friendly knockout tournament. Individual players are matched with teams on the day.' },
  { key: 'd5', title: 'New Students Welcome Gathering', category: 'Social', capacity: 150, date: day(4), time: '17:30:00', location: 'Student Activities Hall', description: 'Meet student clubs, make new friends and learn about campus life. Refreshments are served.' },
  { key: 'd6', title: 'Career Fair 2026', category: 'Other', capacity: 400, date: day(12), time: '09:00:00', location: 'Exhibition Hall, Dammam Campus', description: 'More than 40 employers from energy, healthcare, banking and technology meet students about internships, co-op training and graduate jobs. Bring printed copies of your CV.' },
  { key: 'd7', title: 'Research Poster Day', category: 'Academic', capacity: 80, date: day(15), time: '11:00:00', location: 'Central Library, Ground Floor', description: 'Undergraduate and graduate students present their research posters. Visitors can vote for the People’s Choice award.' },
  { key: 'd8', title: 'UX Design Bootcamp', category: 'Workshops', capacity: 30, date: day(18), time: '10:00:00', location: 'Innovation Hub, Room 3', description: 'A one-day bootcamp on user research, wireframing and usability testing, with a mini design sprint in teams.' },
  { key: 'd9', title: 'Arabic Calligraphy Workshop', category: 'Cultural', capacity: 25, date: day(10), time: '14:00:00', location: 'College of Design, Studio 1', description: 'Learn the basics of Naskh and Thuluth scripts with a professional calligrapher. All materials are provided.' },
  { key: 'd10', title: 'Campus Fun Run 5K', category: 'Sports', capacity: 300, date: day(21), time: '07:00:00', location: 'Main Gate, Dammam Campus', description: 'A morning 5 km run around the campus for all fitness levels. Water stations and medals for every finisher.' },
  { key: 'd11', title: 'Book Club: Monthly Meetup', category: 'Social', capacity: 20, date: day(6), time: '18:00:00', location: 'Central Library, Reading Room', description: 'This month we discuss a modern Arabic novel. New members are welcome; the reading list is shared after registration.' },
  { key: 'd12', title: 'Cybersecurity Awareness Talk', category: 'Academic', capacity: 2, date: day(8), time: '12:00:00', location: 'CCSIT Building, Hall 1', description: 'A short talk on phishing, password hygiene and protecting your university accounts. Limited seats.' },
  { key: 'd13', title: 'Volunteering Day at the Corniche', category: 'Other', capacity: 60, date: day(24), time: '08:00:00', location: 'Dammam Corniche (bus from Main Gate)', description: 'Join the community service club for a beach clean-up and awareness activities. Transport is arranged by the club.' },
  { key: 'd14', title: 'Orientation Week Opening', category: 'Social', capacity: 250, date: day(-10), time: '10:00:00', location: 'Main Auditorium, Dammam Campus', description: 'Opening ceremony of orientation week for new students.' },
  { key: 'd15', title: 'Excel Skills Workshop', category: 'Workshops', capacity: 40, date: day(-3), time: '13:00:00', location: 'CCSIT Building, Lab 1.08', description: 'Formulas, pivot tables and charts for coursework and research.' },
];

const DEMO_REGISTRATIONS = [
  ['A', 'd1', 'Registered'], ['A', 'd3', 'Registered'], ['A', 'd6', 'Registered'], ['A', 'd14', 'Registered'],
  ['A', 'd2', 'Cancelled'],
  ['B', 'd1', 'Registered'], ['B', 'd2', 'Registered'], ['B', 'd12', 'Registered'],
  ['S', 'd12', 'Registered'], ['S', 'd5', 'Registered'],
  ['D1', 'd1', 'Registered'], ['D1', 'd6', 'Registered'], ['D1', 'd7', 'Registered'], ['D1', 'd15', 'Registered'],
  ['D2', 'd1', 'Registered'], ['D2', 'd3', 'Registered'], ['D2', 'd9', 'Registered'],
  ['D3', 'd4', 'Registered'], ['D3', 'd6', 'Registered'], ['D3', 'd10', 'Registered'],
  ['D4', 'd5', 'Registered'], ['D4', 'd8', 'Registered'], ['D4', 'd6', 'Cancelled'],
  ['D5', 'd3', 'Registered'], ['D5', 'd10', 'Registered'], ['D5', 'd11', 'Registered'],
];

async function main() {
  const { host, port, user, password, database } = config.db;
  console.log(`Connecting to MySQL at ${host}:${port} as "${user}" ...`);
  const connection = await mysql.createConnection({ host, port, user, password, multipleStatements: true, allowPublicKeyRetrieval: true });

  // 1. Schema (the database name in schema.sql is replaced by DB_NAME).
  const schema = fs.readFileSync(path.join(__dirname, '..', 'database', 'schema.sql'), 'utf8')
    .replace(/\bunivibe\b(?=\s*(CHARACTER|;))/g, `\`${database}\``);
  await connection.query(schema);
  await connection.query(`USE \`${database}\``);
  console.log(`Database "${database}" and tables created.`);

  // 2. Accounts with bcrypt password hashes.
  const userIds = {};
  for (const account of ACCOUNTS) {
    const hash = await bcrypt.hash(account.password, 10);
    const [result] = await connection.execute(
      'INSERT INTO `user` (name, email, password_hash, phone_number, role) VALUES (?, ?, ?, ?, ?)',
      [account.name, account.email, hash, account.phone || null, account.role]
    );
    userIds[account.key] = result.insertId;
  }

  // 3. Events and registrations. available_seats = capacity - Registered.
  const events = mode === 'test' ? TEST_EVENTS : DEMO_EVENTS;
  const registrations = mode === 'test' ? TEST_REGISTRATIONS : DEMO_REGISTRATIONS;
  const eventIds = {};
  for (const event of events) {
    const registered = registrations.filter(([, key, status]) => key === event.key && status === 'Registered').length;
    const [result] = await connection.execute(
      `INSERT INTO event (created_by, title, description, event_date, event_time, location, category, capacity, available_seats)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [userIds.admin, event.title, event.description, event.date, event.time, event.location,
        event.category, event.capacity, event.capacity - registered]
    );
    eventIds[event.key] = result.insertId;
  }
  for (const [studentKey, eventKey, status] of registrations) {
    await connection.execute(
      'INSERT INTO registration (student_id, event_id, registration_datetime, status) VALUES (?, ?, ?, ?)',
      [userIds[studentKey], eventIds[eventKey], stamp(-2), status]
    );
  }

  await connection.end();

  console.log(`Loaded ${mode === 'test' ? 'STS test' : 'demo'} data: ${ACCOUNTS.length} accounts, ${events.length} events, ${registrations.length} registrations.`);
  if (mode === 'test') {
    console.log('Event ids:', Object.entries(eventIds).map(([k, v]) => `${k}=${v}`).join(', '));
  }
  console.log('\nSample accounts (dummy data):');
  console.log('  Administrator: admin@univibe.com / Admin12345');
  console.log('  Student:       studentA@univibe.com / Student123  (also studentB, studentC, student@univibe.com)');
}

main().catch((error) => {
  console.error('\nSeeding failed:', error.code || '', error.message);
  console.error('Check that MySQL is running and that the credentials in .env are correct.');
  process.exit(1);
});
