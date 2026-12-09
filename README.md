# UniVibe – University Events Management System

UniVibe is a web platform for **Imam Abdulrahman bin Faisal University (IAU)** that brings all university events together in one place. It has two portals:

- **Student portal:** anyone can browse, search and filter events and view event details. Students who log in can also register for events, cancel registrations, see My Registered Events and update their profile.
- **Administrator portal:** authorized staff add, edit and delete events, view student registrations per event, and generate reports and statistics with export to Excel.

CSC 305 · Semester 1 · 2026/2027. This implementation follows the approved **SRS**, **SDD** and **STS**.

---

## 1. Technology (SDD §2.4, §8.3)

| Tier | Technology |
|---|---|
| Presentation | HTML, CSS and JavaScript (ES modules) in separate files (NFR-MNT-04), responsive design |
| Application | Node.js and Express.js, with express-session for server-side sessions |
| Data | MySQL (mysql2 driver, parameterized queries, transactions) |
| Security | bcrypt password hashing (bcryptjs), role-based access control, 30-minute session timeout |
| Reports | ExcelJS (.xlsx export) |

---

## 2. Setup and running

### Prerequisites
- **Node.js 18 or newer** (https://nodejs.org)
- **MySQL 8** (MySQL Server and, optionally, MySQL Workbench), running locally

### Steps
```bash
# 1. Install the dependencies
npm install

# 2. Configure the database connection
cp .env.example .env        # on Windows: copy .env.example .env
#    then open .env and set DB_USER / DB_PASSWORD (and SESSION_SECRET)

# 3. Create the database, the tables and the demo data
npm run db:setup

# 4. Start the server
npm start
```

Then open:
- Student portal: **http://localhost:3000**
- Administrator portal: **http://localhost:3000/admin/login.html**

`npm run dev` starts the server and restarts it automatically when a file changes.

> `npm run db:setup` **drops and re-creates** the three tables. You can also run `database/schema.sql` yourself in MySQL Workbench and then run `npm run seed`.

### Sample accounts (dummy data)

| Role | Email | Password |
|---|---|---|
| Administrator | `admin@univibe.com` | `Admin12345` |
| Student A | `studentA@univibe.com` | `Student123` |
| Student B / C | `studentB@univibe.com`, `studentC@univibe.com` | `Student123` |
| Student | `student@univibe.com` | `Student123` |

Administrator accounts are created in advance by the seed script. No form can create them (FR-ADM-LOG-07).

### Troubleshooting
| Problem | Solution |
|---|---|
| `ECONNREFUSED` / "database cannot be reached" | Start the MySQL service and check `DB_HOST` and `DB_PORT` in `.env`. |
| `ER_ACCESS_DENIED_ERROR` | Wrong `DB_USER` or `DB_PASSWORD` in `.env`. |
| `ER_BAD_DB_ERROR` | The database does not exist yet. Run `npm run db:setup`. |
| Port 3000 in use | Set `PORT=3001` in `.env`. |

If MySQL stops while the server is running, every page shows a clear "database unavailable" message instead of failing silently (NFR-AVL-02).

---

## 3. Testing (STS)

```bash
npm run test:unit        # unit tests of the validation rules (no database needed)

npm run seed:test        # load the exact STS test data (Section 7: EV-01..EV-09, TD-EM-01..06)
npm start                # in a second terminal
npm test                 # unit tests + 56 API/system tests named after the STS test case IDs
```

`tests/api.test.js` covers the test cases of all 16 features, including the concurrency case TC-EREG-11 (two students racing for the last seat). It changes data, so run `npm run seed:test` again before each run.

The database-failure cases ("MySQL service stopped", e.g. TC-BE-07, TC-EREG-15) are run by hand, as the STS describes: stop MySQL and repeat the action. The page shows an error message and nothing changes.

---

## 4. Project structure

```
univibe/
├── database/schema.sql          MySQL schema (SDD §6.4.4): user, event, registration
├── scripts/seed.js              creates the schema and loads demo or STS test data
├── src/
│   ├── server.js                entry point
│   ├── app.js                   Express app: security headers, sessions, API, page guards, static files
│   ├── config/                  env.js (.env loader), db.js (pool + withTransaction)
│   ├── middleware/              auth.js (RBAC), pageGuards.js, errorHandler.js, security.js
│   ├── routes/api.js            every HTTP endpoint (SDD Table 61)
│   ├── controllers/             HTTP layer: auth, event, student, admin
│   ├── services/                business rules: auth, profile, event, registration, report
│   ├── repositories/            all SQL: user, event, registration (Data Access Layer)
│   └── utils/                   validation, constants (exact SRS messages), datetime, http
├── public/                      Presentation tier
│   ├── index.html, event.html, login.html, register.html, my-events.html, profile.html
│   ├── admin/                   login.html, events.html, registrations.html, reports.html
│   ├── css/styles.css           design system
│   └── js/                      api.js, ui.js, validation.js, one script per page (+ js/admin/)
└── tests/                       validation.test.js, api.test.js
```

The layers match the SDD component diagram: **Web Interface → Controllers → Services → Repositories (Data Access Layer) → MySQL**.

---

## 5. Requirements traceability

| SRS function | Where it is implemented | Key rules |
|---|---|---|
| 3.1.1 Student Registration | `authService.registerStudent`, `register.html` | all fields, email format, ≥ 8 chars, match, unique email, bcrypt hash, role always Student |
| 3.1.2 Student Login | `authService.loginStudent`, `middleware/auth.js` | "Invalid email or password", session regenerated, 30-min timeout, logout |
| 3.1.3 Update Student Profile | `profileService`, `profile.html` | read-only email, phone digits with optional +, current-password check |
| 3.1.4 / 3.1.13 / 3.1.14 Filter, Browse, Search | `eventService.listPublicEvents`, `index.html` | no login; category + date + keyword (title or description); no-results message |
| 3.1.5 View Event Details | `eventService.getPublicEvent`, `event.html` | title, description, date, time, location, category; back to list |
| 3.1.6 Register for Event | `registrationService.register` | one transaction with `SELECT … FOR UPDATE`; checks for existence, start time, duplicate and full; seat count never shown |
| 3.1.7 Cancel Registration | `registrationService.cancel`, `my-events.html` | confirmation dialog; checks ownership and active status; status set to Cancelled (record kept); seat +1, atomic |
| 3.1.8 View Registered Events | `registrationService.listForStudent` | only own "Registered" rows; empty state |
| 3.1.9 Admin Login | `authService.loginAdmin`, `pageGuards.js` | role check; students get 403 on admin pages; no admin sign-up |
| 3.1.10 Add Event | `eventService.createEvent` | 7 required fields, no past date/time, fixed category list, capacity a whole number > 0; seats = capacity |
| 3.1.11 Edit Event | `eventService.updateEvent` | pre-filled form; date checked only if changed; capacity ≥ Registered; seats recalculated |
| 3.1.12 Delete Event | `eventService.deleteEvent` | confirmation with title; refused while there are Registered registrations; deletes Cancelled rows with the event |
| 3.1.15 Manage Student Registrations | `registrationService.listForAdmin`, `admin/registrations.html` | per event; student name and email; read-only |
| 3.1.16 Reports and Statistics | `reportService`, `admin/reports.html` | counts Registered only; totals; charts; Excel export with no personal data |

**Non-functional requirements:**
- **Security:** bcrypt hashes (NFR-SEC-01) and server-side RBAC on every API route and admin page (SEC-02, SEC-03). Parameterized SQL, HTML escaping and a strict Content-Security-Policy (SEC-04). HttpOnly session cookie that is destroyed on logout or after 30 minutes idle (SEC-05).
- **Reliability:** transactions with rollback, and a CHECK constraint keeping 0 ≤ seats ≤ capacity (REL-01, REL-02). Clear messages on every error (REL-03).
- **Portability:** responsive layout from 360 px phones to desktops (PRT-02), and runs on localhost (PRT-03).

---

## 6. Design decisions and notes

- **Event categories:** Academic, Workshops, Cultural, Sports, Social, Other (SDD §8.3). The same list is used by Add, Edit and Filter.
- **Events list:** shows upcoming events by default. "Show past events" also lists events that have started; registration for those is closed.
- **Failed-login limiting:** this is **not** implemented. SDD §5.15 mentions it, but SDD §8.3 states it "is not part of this design"; §8.3 was followed.
- **Profile email:** read-only, as in the SRS (STS §3.1 wording that suggests updating it was not followed).
- **bcryptjs** is a pure-JavaScript implementation of bcrypt. It installs on Windows without build tools.
