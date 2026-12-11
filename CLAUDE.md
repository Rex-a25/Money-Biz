# CLAUDE.md — BizPilot

Read this file and `PROJECT_STATUS.md` at the start of every session, then inspect the repository
(Git state, recent files, tests) to confirm the real status before changing anything.

## 1. Mission

BizPilot is a multi-tenant School Management System (SMS) for nursery, primary and secondary schools,
private institutions, academies and learning centres. Many independent schools share one platform; each
school has its own isolated users, students, staff, academic records, finances and settings.

A school must never be able to see or change another school's data.

The end goal is a commercially viable SaaS product that a school can be onboarded to, configure, invite
staff to, enrol students in, run sessions and terms on, bill and collect fees through, publish results
from, and use to talk to parents, without another disconnected system. It is a real product, not a demo.

## 2. Technology stack (do not change without an explicit, approved reason)

| Layer | Technology |
| --- | --- |
| Frontend | React 19, Vite 7, Tailwind CSS v4, React Router v7, JavaScript/JSX (not TypeScript) |
| Icons | lucide-react |
| Backend | NestJS 12 (TypeScript) in `server/` |
| Database | PostgreSQL on Neon, Prisma ORM 6.4 |
| Auth | JWT access token (15 min, in memory only) + rotating refresh token in an HttpOnly cookie, bcrypt hashing |
| Tests | Backend: Jest (`server/`). Frontend: `node --test` (`src/__tests__`) |

Do not migrate to Next.js, TypeScript on the frontend, another ORM, another database or another backend
framework. Do not introduce Supabase or Firebase. Firebase is legacy code still present in the frontend and is
being removed (see PROJECT_STATUS.md).

## 3. Repository layout

```
bizpilot/
  src/                     React frontend (JSX)
    api/                   REST client (client.js) + one module per backend area
    context/               AuthContext (session, active school, role), ThemeContext
    Components/            layout/ (PortalShell, sidebar, header, roleConfigs), ui/ (Button, Card, Badge, EmptyState)
    views/                 Login, Signup, VerifyEmail, Dashboard, portals/*, academics/, students/, gradebook, attendance
    __tests__/             node:test suites for the API client and helpers
    firebase.js            LEGACY - to be removed
  server/                  NestJS backend
    src/<module>/          auth, users, schools, memberships, academics, classes, students, teachers,
                           attendance, assessments, finance, audit, email, prisma, common
  prisma/
    schema.prisma          Single source of truth for the database (shared by server and scripts)
    migrations/            Prisma migrations; never edit an applied migration
  scripts/                 seed-development.js, seed-phase8-dev.js, reset-admin-password.js, verify-migrations.js
  docs/ROLE_PERMISSION_REGISTER.md   RBAC matrix and permission strings
```

## 4. Architecture rules

- Every tenant-owned table carries `schoolId`; composite keys `@@unique([id, schoolId])` and composite
  foreign keys keep child rows inside their school. Keep this pattern for every new table.
- Tenant context comes only from `TenantContextGuard`: it resolves the school from the route
  (`/schools/:schoolId/...`) or `x-school-id`, checks an ACTIVE membership, and sets `req.school` and
  `req.membership`. Services take `schoolId` from that verified context, never from the request body.
- Authorization has three layers and every sensitive endpoint needs all that apply:
  1. `JwtAuthGuard` (global) for authentication.
  2. `RolesGuard` + `PermissionsGuard` (`auth/constants/permissions.constant.ts`) for role and permission.
  3. Resource ownership (`auth/services/resource-isolation.service.ts`): a parent only sees VERIFIED linked
     children, a student only their own record, a teacher only assigned classes/subjects.
  A role or permission check alone is never enough for parent, student or teacher access to a record.
- Platform administrators (`User.isPlatformAdmin`) have no tenant access by default. Support access needs
  `@TenantScoped({ allowPlatformSupport: true })`, an `x-platform-support-reason` header, and a mandatory audit log.
- Money: `Decimal(14,2)` in the database and `Prisma.Decimal` in code. Amounts arrive as decimal strings.
  Never use JavaScript floats for money.
- Financial writes run in one transaction with row or advisory locks, idempotency keys and a transactional
  audit log (see `FinanceService.recordPayment`). Invoice and payment status move only through the service's
  state machine. Payments are never deleted; they are voided or refunded with an audit trail.
- Structured data belongs in columns with constraints, not inside text fields.
- Published results and report cards are immutable snapshots; changes need an explicit, audited recall/correction.

## 5. Development rules

1. Understand before changing: read the schema, the module, its tests and its callers first.
2. Preserve working functionality. No rewrites of working modules without showing they are defective.
3. No fake functionality: no mock data posing as real data, no buttons that do nothing, no success message
   unless the server confirmed success, no "email sent" unless a real provider sent it.
4. Database integrity: relationships, constraints, indexes, transactions. Explain any destructive migration
   and get approval first. Never edit or delete an applied migration.
5. Tests for every significant change, prioritising authorization, tenant isolation, ownership, finance,
   concurrency and academic calculations. Report the real test results, not assumptions.
6. Work in small, verifiable increments; finish and test one module before the next.
7. Never open, print or commit `.env*` files or secrets. Never hardcode credentials.
8. Do not commit, reset, stash, rewrite history or run destructive database commands without explicit approval.
9. Keep `PROJECT_STATUS.md` current: completed work, open issues, decisions.

## 6. Security requirements (non-negotiable)

- Strict tenant isolation on every query (`where: { schoolId, ... }` or composite keys).
- Never trust IDs or roles sent by the client; re-derive them server-side.
- Parent access: VERIFIED `ParentStudentLink` only. Student access: own `Student.userId` only.
  Teacher access: `TeacherAssignment` / `ClassMasterAssignment` only.
- Internal-only query fields (for example `studentIds` scoping lists) must never be settable from the request.
- Validate input with class-validator DTOs (`whitelist`, `forbidNonWhitelisted` are on globally).
- Refresh tokens are hashed, rotated, family-revoked on reuse; access tokens stay in memory on the client.
- Audit-log every privileged or financial action, inside the same transaction where integrity matters.

## 7. Commands

Frontend (repository root):
```
npm install
npm run dev                  # Vite on http://localhost:5173 (proxies /auth, /users, /schools, /memberships to :3000)
npm run build
npm run lint
npm test                     # node --test src/__tests__/*.test.js
npm run verify:migrations    # guards protected payment indexes/constraints
```

Backend (`server/`):
```
npm install
npm run start:dev            # NestJS on PORT (default 3000); reads ../.env
npm test                     # Jest unit tests
npm run build
```

Database (repository root, needs DATABASE_URL / DATABASE_URL_UNPOOLED):
```
npx prisma generate
npx prisma migrate dev --name <change>     # development only
npx prisma migrate deploy                  # production
npm run seed:dev                           # requires BIZPILOT_SEED_ADMIN_PASSWORD
```

Environment variables are documented in `.env.example`. Never put real values in tracked files.

## 8. Roles

PLATFORM_ADMIN (user flag), SCHOOL_ADMIN, TEACHER, PARENT, STUDENT (per-school membership roles).
The full matrix is in `docs/ROLE_PERMISSION_REGISTER.md`.

## 9. Long-term objectives

Platform administration, school administration, students, teachers, academics (weighted assessment,
results, report cards, publication), attendance, complete finance (fees, invoices, payments, receipts,
discounts, waivers, void/refund, reconciliation, reports, parent statements), parent and student portals,
announcements and notifications with real delivery, reporting, then production hardening and commercial
readiness (onboarding, subscriptions, plans, billing, suspension). Phase plan and status: `PROJECT_STATUS.md`.

## 10. UI direction

A professional commercial ed-tech product: clean, consistent spacing and typography, clear hierarchy,
responsive, accessible, working light and dark modes, real loading/error/empty states, Lucide icons only.
No fake statistics, placeholder dashboards, emoji icons, heavy gradients or needless animation.
