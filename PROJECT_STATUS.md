# PROJECT_STATUS.md — BizPilot

Last updated: 2026-12-11. Update this file at the end of every work session.

## Current phase

**Phase 0 complete; roadmap approved 2026-12-11. Gate 0 done (baseline commit). Phase 1 next, waiting on a baseline server test run.**
No application code has been changed. The only files added are `CLAUDE.md` and this file.

How this audit was done: the code was read file by file. The server's Jest tests and `git status` could not be
run in this session, because the shell on the development machine would not start. The frontend tests were run
on a copy (results below).

## Repository and Git state

- One commit, from January 2026 ("Ready for Vercel deployment"), containing only the original Firebase
  frontend. Remote: `github.com/Rex-a25/Money-Biz` (check whether it is public).
- Not committed: the whole `server/` backend, `prisma/` (schema and 6 migrations), `scripts/`, `docs/`,
  `src/api/`, `src/__tests__/`, the portal views and every change since January. A disk failure loses it all.
- `Guide.txt` is tracked and holds real account emails and a shared password. It is in Git history.
- `.env`, `.env.production` and `.neon` are ignored by `.gitignore` (good). Their contents were not opened.
- `src/firebase.js` is tracked; Firebase web config keys are public by design but the project should be retired.
- `scripts/seed-development.js` and `scripts/reset-admin-password.js` hardcode a personal email address as the
  default admin (personal data in code, not a password).

## Tests

| Suite | Result | Notes |
| --- | --- | --- |
| Frontend `node --test src/__tests__` | 66 pass, 12 fail (run 2026-12-11 on a copy) | All 12 failures are the seed/reset script safety tests. The copy had no `node_modules`, so `@prisma/client` could not load; re-run on the dev machine to know whether they really fail. |
| Server Jest unit tests (~20 spec files) | Not run | Need `server/node_modules`. Finance and auth specs exist and are thorough, but they mock Prisma, so they cannot prove locking or SQL behaviour. |
| Server e2e (`test/app.e2e-spec.ts`) | Stale | Still the Nest template ("Hello World"); no real end-to-end tests. |
| Database integration tests | None | Needed for payment concurrency, constraints and tenant isolation. |

## Module status

| Module | Backend | Frontend | Status |
| --- | --- | --- | --- |
| Auth, sessions, refresh rotation | Done, good quality | Done (NestJS provider) | Works. Firebase fallback still in AuthContext. |
| Users (profile, theme) | Done | Done | Works. |
| School onboarding | Built | Signup screen | Broken: always refused (see B5). |
| Memberships and invitations | Built | Staff screen | Broken: invitation tokens never delivered (B4). |
| Academics (years, terms) | Done | Done | Works. |
| Classes, sections, subjects | Done | Done | Works. |
| Students, enrolments, parent links | Done | Done | Works, but read endpoints leak data (S1-S3). |
| Teachers and assignments | Done | Done | Works. |
| Attendance | Done | Done | Works; class-level reads leak (S3). |
| Assessments, results, report cards | Done | Gradebook, results | Calculation and publication bugs (B6-B8); remarks UI fake (B9). |
| Finance: fees, invoices, payments | Done (newest, strongest code) | Not connected | Admin page still Firebase; parent page placeholder. No void/refund, receipts, reports. |
| Platform administration | Missing (guard only, no endpoints) | Static screen | Dashboard shows hardcoded text. |
| Announcements, messaging, notifications | Schema only | Placeholders | Missing. |
| Inventory, expenses | Schema only | Placeholder | Missing. |
| Reporting and analytics | Missing | Missing | Missing. |
| Subscriptions and billing | Missing | Missing | Missing. |

Database: all 44 tables and all 20 enums in `schema.prisma` have matching `CREATE` statements in the migrations.
`prisma migrate diff` against a live database was not run.

## Security issues (fix in Phase 1)

| ID | Severity | Issue | Where |
| --- | --- | --- | --- |
| S1 | Critical | Parents and students can list every student in the school and open any student profile, including parents' names, emails and phones. Teachers can list every student, not only assigned classes. | `students.controller.ts` `GET students`, `GET students/:id`; `students.service.ts` |
| S2 | Critical | A student can send `studentIds` in the invoice query string and read other pupils' invoices; the DTO accepts it without validation. | `query-invoices.dto.ts`, `finance.controller.ts getInvoices` |
| S3 | High | Parents and students can read whole-class grades (including unpublished drafts), class attendance by date and class attendance summaries for any class. Students can list all enrolments. | `assessments.controller getGrades`, `attendance.controller` class endpoints, `students.controller getEnrollments` |
| S4 | High | Any teacher can calculate results for any subject and class, and edit remarks on any report card in the school, including PUBLISHED ones. | `assessments.service calculateSubjectResults`, `updateReportCardRemarks` |
| S5 | High | Credentials in Git history (`Guide.txt`). | repository |
| S6 | Medium | Parent-link requests have no role restriction; any member can file one for any student (still needs admin verification). | `students.controller createParentLink` |
| S7 | Medium | No `trust proxy`: behind a host's proxy every request shares one IP, so login throttling and audit IPs are wrong. | `main.ts` |
| S8 | Low | Teacher assignments and class masters can be listed by parents and students. | `teachers.controller` |

## Known bugs

| ID | Bug | Where |
| --- | --- | --- |
| B1 | Invoice void/cancel checks payments before its transaction with no lock; a payment can land on an invoice being voided. | `finance.service updateInvoice` |
| B2 | Fee-structure link stored as `[FS:id]` inside `notes`; editing notes drops it and allows double billing. Needs a `feeStructureId` column + partial unique index. | `finance.service` invoice creation, `updateInvoice` |
| B3 | Invoice numbers use the server's local year, receipts use the school's timezone; numbering can disagree around New Year. | `generateUniqueInvoiceNumber` |
| B4 | Invitations: raw token is neither emailed nor returned, so nobody can accept. | `memberships.service` |
| B5 | `ENABLE_PUBLIC_SCHOOL_REGISTRATION` is converted to a boolean by Joi but compared to the string `'true'`, so registration is always refused. `POST /schools/onboard` is `@Public`, so its "already signed in" branch never runs. | `auth.service`, `schools.service`, `schools.controller` |
| B6 | Result totals ignore `weightPercentage` and include draft scores. | `assessments.service calculateSubjectResults` |
| B7 | Recalculating results can overwrite subject results attached to a published report card. | same |
| B8 | Grade band fallback silently assigns the lowest band when no band matches. | same |
| B9 | Teacher "Save remarks" shows success without calling the server. | `TeacherDashboard.jsx handleSaveRemarks` |
| B10 | Email provider only logs; if SMTP variables are set it reports "configured" while still sending nothing. | `email.service.ts` |
| B11 | Refresh cookie lifetime hardcoded to 7 days, ignoring `REFRESH_TOKEN_EXPIRES_IN_DAYS`. | `auth.controller.ts` |
| B12 | UI falls back to the made-up name "Apex Academy Lagos" and shows static platform statistics. | `PortalShell`, `Dashboard`, `PlatformAdminDashboard`, others |

## Firebase still in use

`src/firebase.js`, `AuthContext.jsx` (rollback provider), `views/Transactions.jsx` (admin finance page, one
shared `transactions` collection for every school), `views/SchoolConfig.jsx` (school profile, one shared
`settings/schoolConfig` document), and unused legacy files `views/Customers.jsx`, `views/ManageUsers.jsx`,
`Pages/ManageUsers.jsx`, `Components/Sidebar.jsx`, `Components/AddCustomerModal.jsx`,
`Components/RecentTransactions.jsx`. Firebase data is not migrated; confirm none of it is needed.

## Deployment readiness

- `server/package.json` lacks `@prisma/client` and `prisma`; they are only in the root `package.json`.
- Server reads `../.env` relative to its working directory; hosts usually inject env vars instead (fine, but document it).
- Only the frontend has a deploy config (`vercel.json`). No backend hosting, start script or migration step is defined.
- Vite proxy covers `/auth`, `/users`, `/schools`, `/memberships` for development; production needs `VITE_API_BASE_URL`
  and `FRONTEND_URL`/cookie settings for cross-site cookies (`COOKIE_SAME_SITE=none`, `COOKIE_SECURE=true`).
- No health-check endpoint, error monitoring or structured logging. No backup plan documented.

## Prioritised roadmap

Each phase ends with tests run and this file updated. A phase starts only when the one before it passes.

**Gate 0 — protect the work (owner actions, before any code change)**
1. Commit the current working tree on a new branch, without `Guide.txt` and without any `.env*` file.
2. Change the shared password everywhere it was used. Decide whether to rewrite Git history to remove `Guide.txt`.
3. Make sure the GitHub repository is private.

**Phase 1 — security and data ownership** (depends on Gate 0)
1. Add one ownership helper per role in `ResourceIsolationService` and apply it to every read endpoint for
   students, enrolments, grades, attendance and report cards (S1, S3).
2. Remove `studentIds` from the request DTO; pass parent/student scope as a separate service argument (S2).
3. Teacher assignment checks on result calculation and remarks; block edits on published cards (S4).
4. Role restriction on parent-link requests (S6); `trust proxy` (S7); tighten assignment listings (S8).
5. Tests: an endpoint-by-role matrix (admin, teacher, parent of child A, parent of child B, student A, student B,
   other school) for every sensitive route.

**Phase 2 — core reliability** (depends on Phase 1)
1. `feeStructureId` column, backfill from notes, partial unique index (B2) — additive migration, explained first.
2. Lock the invoice row inside the void/cancel transaction (B1); timezone-consistent invoice numbering (B3).
3. Weighted results excluding drafts, matched bands with a clear error, no writes under published cards (B6-B8).
4. Real remarks endpoint wiring (B9).
5. Invitation delivery through a real email provider, plus a copyable link for admins until email works (B4, B10).
6. Fix the registration flag (B5) and cookie lifetime (B11).
7. Database-backed tests for payment concurrency and invoice uniqueness.

**Phase 3 — complete finance** (depends on Phase 2)
1. `src/api/finance.js`; admin screens for fee categories, fee structures, invoices, batch billing, recording payments.
2. Void and refund workflows (schema fields already exist), receipts (printable/PDF), discounts and waivers.
3. Parent and student fee statements and payment history.
4. Reports: collections, outstanding balances, by class and term.
5. Remove Firebase finance and settings screens; move school profile to the API.

**Phase 4 — complete all portals**: replace every placeholder and hardcoded value with real data; platform
admin endpoints (list schools, suspend/activate, audited support access, audit log viewer).

**Phase 5 — school operations**: announcements, notifications (email first), messaging, attendance alerts,
fee reminders, academic workflows (promotion, graduation), reporting.

**Phase 6 — production hardening**: e2e tests, backend hosting, migration on deploy, health check, logging,
error monitoring, backups, performance review, remove Firebase entirely.

**Phase 7 — commercial readiness**: onboarding flow, subscription plans and limits, platform billing,
suspension, support tooling. Not to be described as working until it is.

## Decisions (owner)

| # | Decision | Answer (2026-12-11) |
| --- | --- | --- |
| 1 | Approve roadmap; allow a branch and commits | Approved. Branch `baseline-dec-2026`, baseline commit `1316d8c` (after history rewrite). |
| 2 | Guide.txt in Git history | Repository private. Purge approved; history rewritten locally (main f25cfeb). Owner to force-push main; then delete refs/original backup. |
| 3 | Email provider | Brevo (free plan: 300 emails a day, "Sent with Brevo" badge). Integrate in Phase 2 via its API, key in env vars only. |
| 4 | Backend hosting | Decide in Phase 6. |
| 5 | Parent payment gateway | Decide when reached. |
| 6 | Old Firebase data | None stored; Firebase can be retired without migration. |

## Test environment note

Server Jest tests cannot run from the assistant's shell (Windows-only native binaries in `server/node_modules`,
no npm access). Run them on Windows with `cd server; npm test` and record the result here.

## Change log

- 2026-12-11: Roadmap approved. Branch baseline-dec-2026 created; commit 1316d8c (was 6915748 before the history rewrite) holds all work to date. Guide.txt untracked and ignored (still on disk).

- 2026-12-11: Phase 0 audit completed. Added `CLAUDE.md` and `PROJECT_STATUS.md`. No code changed.
