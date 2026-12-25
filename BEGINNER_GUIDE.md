# BizPilot Beginner Guide

Welcome to BizPilot. This guide is written for someone with little or no programming experience. It explains how to log in, understand what the app does, install everything on a Windows computer, start both parts of the app, use the working features, and fix common problems.

> **Important honesty note:** Every route, command, password rule, and feature in this guide was verified directly against the actual BizPilot project files. No credentials were invented, and incomplete or broken features are clearly labeled so you know what really works right now.

---

## SECTION 1: LOGIN INFORMATION AND APP PASSWORDS

### 1. Where to access the login page

Once both servers are running (see [Section 8](#section-8-starting-the-application)), open your web browser (Chrome, Edge, or Firefox) and go to:

```text
http://localhost:5173/login
```

If you open `http://localhost:5173` while signed out, BizPilot automatically sends you to `/login`.

### 2. What login method the application uses

BizPilot uses **Email Address + Password** login (sent to `POST /auth/login`).

How it works behind the scenes (in simple terms):
- Your password is checked securely against a scrambled ("hashed") copy stored in the PostgreSQL database using `bcrypt` (12 rounds). BizPilot never stores plain-text passwords in the database.
- When login succeeds, the server gives your browser:
  - A short-lived **access token** (expires after **15 minutes**) kept only in browser memory while the tab is open.
  - A protected **refresh cookie** named `bizpilot_refresh_token` (`HttpOnly`, so webpage scripts cannot read it), which quietly keeps you signed in when you refresh the page. Each time it is used, it is replaced with a new one and tracked in the database `sessions` table.

### 3. Does an administrator account already exist?

- **In the project setup script:** Yes, a development administrator account is defined in `scripts/seed-development.js` for the sample school **Apex Academy** (`apex-academy`).
- **In the live development database right now:** **Yes (verified on `bizpilot-development`).**
  - **School:** **Apex Academy** (`apex-academy`, status `ACTIVE`, currency `NGN`, timezone `Africa/Lagos`)
  - **Administrator:** **Boluwatife Adeyehun** (`adeyehunboluwatife@gmail.com`)
  - **Role & Status:** `SCHOOL_ADMIN` [`ACTIVE`], email `VERIFIED`, secured with a 12-round `bcrypt` password hash on Neon branch `bizpilot-development` (`ep-ancient-frost-b942ydxr`, database `neondb`).
  - **For a collaborator:** You do **not** need to run database migrations or `npm run seed:dev` again. You only need the development `.env` database URLs and the development login password from the project owner.

### 4. Do default login credentials exist?

**No public or hardcoded default password exists in the repository.**

- **Administrator password:** Configured privately by the project owner on the `bizpilot-development` database for `adeyehunboluwatife@gmail.com` (never stored in Git, `.env`, or documentation). A collaborator testing locally must obtain it securely from the project owner.
- **Optional sample test accounts (development only):** The separate script `npm run seed:phase8` (`scripts/seed-phase8-dev.js`) creates sample teaching and learning accounts for **Apex Academy** on the development database only:
  - Teacher: `teacher.apex@bizpilot.test` (Mrs. Sarah Jenkins)
  - Student: `student.apex@bizpilot.test` (David Adeleke)
  - Parent: `parent.apex@bizpilot.test` (Chief Deji Adeleke)
  - When running that development-only script, the project owner should set a custom password using the `BIZPILOT_DEV_PASSWORD` environment variable. Never treat sample test accounts or fallback script values as real production credentials.

### 5. Administrator username/email (if verified)

- **Defined development administrator email:** `adeyehunboluwatife@gmail.com`
- **Role:** `SCHOOL_ADMIN` for **Apex Academy** (`apex-academy`)
- **Verified in:** `scripts/seed-development.js` and `scripts/reset-admin-password.js`
- **Live database status:** **Verified active and email-verified** on `bizpilot-development` (`ep-ancient-frost-b942ydxr`) with `SCHOOL_ADMIN` membership for **Apex Academy** (`apex-academy`).

### 6. How to obtain or create a login password

> **Collaborator Checklist — What You Must Obtain From the Project Owner:**
> 1. **GitHub access** to the private repository `https://github.com/Rex-a25/Money-Biz.git` (use branch `baseline-dec-2026`).
> 2. **Development Neon PostgreSQL connection strings** (`DATABASE_URL` pooled and `DATABASE_URL_UNPOOLED` direct) for branch `bizpilot-development` (endpoint `ep-ancient-frost-b942ydxr`, database `neondb`). Never use production credentials.
> 3. **Development administrator password** for `adeyehunboluwatife@gmail.com` (shared securely out-of-band — never sent through Git or stored in `.env`).
>
> *What you create yourself locally:* A random `JWT_SECRET` (see [Section 6](#section-6-environment-variables-and-passwords)). You do **not** need to run migrations or seed scripts because `bizpilot-development` already has all 6 migrations and the **Apex Academy** admin account ready.

#### For Ordinary Users (Teachers, Parents, Students)
- You **cannot** create or reset the administrator password yourself.
- Ask the **project owner** or your **school administrator** to provide your account credentials.

#### For the Project Owner (Development Environment Only)

> **WARNING: DEVELOPMENT DATABASE ONLY.** Never run `seed:dev`, `seed:phase8`, or `reset:admin-password` against a production database. All three scripts include built-in safety checks that automatically block them unless `NEON_BRANCH` is strictly `bizpilot-development` and the database host matches the development Neon endpoint (not production).

**Password rules enforced by BizPilot:**
- **Minimum length:** `12` characters (counted as Unicode code points).
- **Maximum length:** `72` UTF-8 bytes (prevents silent `bcrypt` truncation).
- **Complexity rules:** No specific uppercase/symbol rule is enforced by the code, but you should always choose a strong passphrase that you do not reuse elsewhere.

First, make sure PowerShell is inside the **project root folder** (`bizpilot`) — for example `cd "C:\Users\YourName\Documents\Projects\bizpilot"` — and that your root `.env` file has valid Neon `bizpilot-development` credentials (see [Section 6](#section-6-environment-variables-and-passwords)).

Then run **one** of these **single-line** PowerShell commands. *(Keeping it on a single line prevents Windows PowerShell 5.1 from feeding pasted lines into `Read-Host`. Your typing is masked with `*`, never saved to PowerShell history, and cleared automatically afterward.)*

**Option A — Create or update the development administrator account (Apex Academy):**
```powershell
& { $s = Read-Host "Dev admin password (12+ chars)" -AsSecureString; $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s); try { $env:BIZPILOT_SEED_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b); npm run seed:dev } finally { Remove-Item Env:BIZPILOT_SEED_ADMIN_PASSWORD -ErrorAction SilentlyContinue; [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) } }
```

**Option B — Reset an existing development administrator's password:**
```powershell
& { $s = Read-Host "New dev admin password (12+ chars)" -AsSecureString; $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s); try { $env:BIZPILOT_RESET_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b); npm run reset:admin-password } finally { Remove-Item Env:BIZPILOT_RESET_ADMIN_PASSWORD -ErrorAction SilentlyContinue; [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) } }
```

**What success looks like:**
- The terminal prints `[BIZPILOT SEED SUCCESS]` or `[PASSWORD RESET SUCCESS]` along with the school name (`Apex Academy`), email (`adeyehunboluwatife@gmail.com`), and role (`SCHOOL_ADMIN`).
- The `finally` block clears both the environment variable and the temporary in-memory password buffer.
- **Never** save passwords inside code files or commit them to GitHub.

### 7. Can users register themselves?

**No.** Ordinary users (teachers, parents, and students) cannot self-register.

BizPilot does have a `/signup` page with two tabs, but **neither tab currently works end-to-end**:
1. **Register Institution tab:** Calls `POST /schools/onboard`, which is turned **off** by default (`ENABLE_PUBLIC_SCHOOL_REGISTRATION=false`) and is currently blocked by a known backend configuration bug (the setting is converted to a boolean by Joi, then compared to the text `'true'`, so the backend refuses public registration even if you enable it).
2. **Accept Invitation tab:** Calls `POST /memberships/accept-invitation`, but invitation tokens are **not emailed or shown** to admins yet (known bug B4), and the endpoint requires the user to already be signed in (even though `/signup` redirects signed-in users back to `/dashboard`).

In practice, right now in development, accounts are created by the project owner via the seed scripts (`seed:dev` and `seed:phase8`) or (for teachers only) by a logged-in `SCHOOL_ADMIN` through the backend API `POST /schools/:schoolId/teachers`.

### 8. How password recovery works

**Password recovery is NOT implemented in the web application.**

- There is **no** "Forgot Password?" link on `/login`.
- There is **no** password reset page or reset-email flow.
- There is **no** self-service "Change Password" form in Account Settings (an internal `UsersService.updatePassword` method exists in backend code, but no web route exposes it yet).
- **In development only**, the project owner can reset the administrator password using `npm run reset:admin-password` as shown in item 6 above.

### 9. What to do if login fails

Work through this checklist in order:

1. **Check that both servers are running.** You must have **two** terminals open: Backend on `http://localhost:3000` and Frontend on `http://localhost:5173`. See [Section 8](#section-8-starting-the-application).
2. **Double-check your email and password.** Look for typos, extra spaces, or **Caps Lock** turned on.
3. **Wait 60 seconds if you see a "too many" message.** BizPilot limits login attempts to **10 requests per minute** per IP address (`429 Too Many Requests`). Wait one minute and try again.
4. **Check Terminal 1 (Backend) for database errors.** If you see `P1000` (Authentication failed), the Neon development credentials in `.env` are invalid or expired — ask the project owner to update them.
5. **Confirm cookies are allowed for `localhost`.** BizPilot uses the `bizpilot_refresh_token` cookie to keep sessions working. Incognito windows with strict cookie blocking can break session refresh.
6. **Confirm the account exists and is active.** Disabled accounts (`isActive: false`) receive `"Account is disabled"`. On development, the project owner can re-run `npm run seed:dev` or `npm run reset:admin-password` once the database connection works.
7. **Remember:** There is no "Forgot Password" button. If you do not know your password, ask the project owner.

---

## SECTION 2: WHAT IS BIZPILOT?

**BizPilot** is a **School Management System** built to help nursery, primary, and secondary schools, private academies, and learning centres manage daily school work in one place.

### Multi-School ("Multi-Tenant") Design
Many independent schools can share one BizPilot platform, while each school's information (students, teachers, classes, attendance, grades, and fees) is kept **strictly separate**. One school must never see or change another school's records.

### Who BizPilot is designed for
- **School Administrators (`SCHOOL_ADMIN`):** Set up school years, terms, classes, sections, and subjects; admit students; review parent link requests; invite/view staff; take attendance; enter scores and publish report cards.
- **Teachers (`TEACHER`):** View their assigned classes and subjects, record daily attendance, and enter assessment scores.
- **Parents / Guardians (`PARENT`):** View their verified children's attendance history and published report cards.
- **Students (`STUDENT`):** View their own profile and published report cards.
- **Platform Administrators (`PLATFORM_ADMIN`):** Designed for overseeing all schools on the platform (note: the backend endpoints for this role are not built yet; the screen is currently a static preview).

### What problems it solves
Instead of juggling paper registers, separate spreadsheets, and disconnected apps, BizPilot puts student rosters, class structures, daily attendance, grades, and report cards inside one web portal tailored to each person's role.

### How the three parts work together

Think of BizPilot like a restaurant:

1. **Frontend (the dining room — `http://localhost:5173`):** The website you see and click in your browser (built with React, Vite, and Tailwind CSS).
2. **Backend (the kitchen — `http://localhost:3000`):** The server running on your computer (built with NestJS). It checks your login, enforces security rules, validates what you type, and handles requests from the frontend.
3. **Database (the storage room — Neon PostgreSQL):** A cloud database that safely stores schools, users, students, classes, attendance, and grades. BizPilot uses a tool called **Prisma** so the backend can read and write to the database reliably.

When you click a button in the browser, the Frontend asks the Backend, the Backend checks your permissions and updates the Database, and then sends the result back to your screen.

---

## SECTION 3: SOFTWARE REQUIREMENTS

Install these tools on your Windows computer before setting up BizPilot.

| Software | Version Needed | What It Does | Official Download |
| --- | --- | --- | --- |
| **Node.js** | **20.19+ or 22.12+ LTS** (recommended: latest 22 LTS) | Runs JavaScript outside the browser so the BizPilot frontend, backend, and scripts can execute. | https://nodejs.org/ |
| **npm** | Included with Node.js | Downloads and manages the software packages ("dependencies") BizPilot needs. | Installed automatically with Node.js |
| **Git** | Latest | Downloads ("clones") the BizPilot project from GitHub and tracks changes. | https://git-scm.com/downloads |
| **Visual Studio Code (VS Code)** | Latest | A free, beginner-friendly editor to view files, edit `.env`, and run terminals side by side. | https://code.visualstudio.com/ |
| **Neon PostgreSQL (cloud database)** | Provided by project owner | Stores all BizPilot data in the cloud. **You do not need to install PostgreSQL locally on your computer.** | https://neon.tech/ |
| **Web Browser** | Modern version | Opens BizPilot (Google Chrome, Microsoft Edge, or Mozilla Firefox). | Already installed on Windows |

> **Why Node.js 20.19+ or 22.12+?** Neither `package.json` sets an `engines` field, but the project uses **Vite 7** (requires Node `^20.19.0 || >= 22.12.0`) and **NestJS 12** (requires Node `>= 20`). Choosing the **LTS** (Long-Term Support) release from nodejs.org satisfies both.

### Verify your installed tools

Open **Windows PowerShell** (press the **Start** key, type `PowerShell`, click **Windows PowerShell**) and run:

```powershell
node -v
npm -v
git --version
```

**What success looks like:** Each command prints a version number instead of an error (for example, `v22.19.0`, `10.9.3`, and `git version 2.x.x`). If a command says "not recognized", close PowerShell, reopen it, or reinstall that tool.

---

## SECTION 4: DOWNLOADING THE PROJECT

> **Access note (GitHub):** The repository `https://github.com/Rex-a25/Money-Biz.git` is a **private** repository. Before cloning, the **project owner** must invite your GitHub account and you must be signed in to Git with access.

Follow these steps in order:

1. **Open Windows PowerShell.**
   Press the **Start** key, type `PowerShell`, and click **Windows PowerShell**.

2. **Navigate to where you want to store the project.**
   For example, create a `Projects` folder inside your `Documents` folder:
   ```powershell
   cd $HOME\Documents
   mkdir Projects -Force
   cd Projects
   ```
   **What success looks like:** The prompt on the left now ends with `Documents\Projects>`.

3. **Clone the BizPilot repository and switch to the active branch.**
   ```powershell
   git clone https://github.com/Rex-a25/Money-Biz.git bizpilot
   cd bizpilot
   git checkout baseline-dec-2026
   ```
   > **Why `git checkout baseline-dec-2026`?** At the time of this guide, the full BizPilot application (the `server/` backend, `prisma/` schema and migrations, `scripts/`, and modern frontend) lives on the `baseline-dec-2026` branch. Check which branch you are on with:
   ```powershell
   git branch --show-current
   ```
   **What success looks like:** It prints `baseline-dec-2026`, and you see folders named `src`, `server`, `prisma`, `scripts`, and `docs`.

4. **Open the downloaded folder in VS Code.**
   ```powershell
   code .
   ```
   *(If `code .` does not work, open VS Code manually, click **File → Open Folder...**, and choose `Documents\Projects\bizpilot`.)*

---

## SECTION 5: INSTALLING THE APPLICATION

Run these commands **in exact order**. Pay attention to which folder you are in for each command.

### Step 1: Install root (frontend + shared Prisma) packages

Make sure your terminal is in the **project root folder** (`bizpilot`):

```powershell
npm install
```

**What this does:** Reads `package.json` and downloads React 19, Vite 7, Tailwind CSS 4, React Router 7, Lucide icons, and the **shared Prisma packages** (`@prisma/client` and `prisma`).

**What success looks like:** Progress bars finish, a `node_modules` folder appears, and you see `added ... packages` with no red `npm ERR!` lines. *(Warning lines in yellow are usually safe to ignore.)*

### Step 2: Install backend (`server/`) packages

Move into the `server` folder, install backend packages, then return to the project root:

```powershell
cd server
npm install
cd ..
```

**What this does:** Reads `server/package.json` and downloads NestJS 12, `bcrypt`, JWT/Passport authentication libraries, `helmet`, `cookie-parser`, `joi`, and TypeScript tools.

> **Good to know:** `server/` does **not** have its own copy of Prisma. It automatically uses `@prisma/client` and `prisma` installed in the root `node_modules` folder from Step 1. That is why Step 1 must run first.

**What success looks like:** `server/node_modules` exists and the prompt returns to the root `bizpilot>` folder with no red `npm ERR!` errors.

### Step 3: Generate the Prisma database client

From the **project root folder** (`bizpilot`):

```powershell
npx prisma generate
```

**What this does:** Reads `prisma/schema.prisma` and generates the code that allows both the backend and scripts to communicate safely with PostgreSQL. *(This step does **not** modify your database or require a database password yet.)*

**What success looks like:** A message like `Generated Prisma Client (v6.4.x)` appears.

### Step 4: Verify migration guard rules (optional read-only check)

From the **project root folder** (`bizpilot`):

```powershell
npm run verify:migrations
```

**What this does:** Checks the SQL migration files in `prisma/migrations/` to confirm required payment safety indexes and constraints are intact. It does not touch any database.

**What success looks like:**
```text
Migration guard passed: verified idx_payments_school_method_reference and chk_payments_reference_by_method.
```

---

## SECTION 6: ENVIRONMENT VARIABLES AND PASSWORDS

### What are `.env` files?

A `.env` file is a simple text file that holds private settings — such as database links and secret signing keys — outside your source code. BizPilot's `.gitignore` blocks `.env` files from being uploaded to GitHub so secrets stay private.

### Which `.env` file is required?

BizPilot needs **only ONE `.env` file**, located in the **project root**:

```text
bizpilot\.env
```

There is **NO** `server/.env` file.
- The **NestJS backend** loads `../.env` automatically (`server/src/app.module.ts`).
- **Prisma** and **scripts** load the root `.env`.
- The **Vite frontend** reads `VITE_*` variables from the root `.env`.

### How to create your `.env` file

From the **project root folder** (`bizpilot`):

```powershell
Copy-Item .env.example .env
```

Then open `.env` in VS Code to edit it.

> **CRITICAL WARNING ABOUT `.env.example`:** The template `.env.example` currently includes `NEON_BRANCH=production` as a sample value. **You MUST change it to `NEON_BRANCH=bizpilot-development`** when setting up a development computer, and use **ONLY** the development Neon database URLs from the project owner. **NEVER copy `.env.production` into `.env` on a beginner or development setup.**

### Every environment variable explained

| Variable Name | Required? | Default (if unset) | What It Does | Where It Comes From |
| --- | --- | --- | --- | --- |
| `DATABASE_URL` | **Yes** | None | **Pooled** PostgreSQL connection link used by the running BizPilot app. | **Project owner** (Neon `bizpilot-development` branch) |
| `DATABASE_URL_UNPOOLED` | Needed for migrations & scripts | None | **Direct** (unpooled) PostgreSQL connection link used by Prisma migrations and safety checks. | **Project owner** (Neon `bizpilot-development` branch) |
| `NEON_BRANCH` | **Yes** for scripts | None | Safety label checked by seed/reset scripts. Must be **exactly** `bizpilot-development` for local dev. | Set manually to `bizpilot-development` |
| `FRONTEND_URL` | Optional | `http://localhost:5173` | Allowed browser origins (comma-separated) for CORS/CSRF protection and email verification links. | Safe fixed default for local dev |
| `PORT` | Optional | `3000` | Port where the NestJS backend listens. | Safe fixed default |
| `NODE_ENV` | Optional | `development` | Mode (`development`, `production`, or `test`). Forces `Secure` cookies when set to `production`. | Safe fixed default (`development`) |
| `JWT_SECRET` | **Yes** (min 32 chars) | None | Secret key used to sign and verify login tokens. Server refuses to start if missing or shorter than 32 characters. | **Safely generate locally** (see command below) |
| `JWT_EXPIRES_IN` | Optional | `15m` | How long each short-lived access token stays valid. | Safe fixed default |
| `REFRESH_TOKEN_EXPIRES_IN_DAYS` | Optional | `7` | How many days a refresh session row stays valid in the database. *(Note: known bug B11 — cookie `maxAge` is currently fixed to 7 days.)* | Safe fixed default |
| `COOKIE_SAME_SITE` | Optional | `lax` | Browser cookie sharing rule (`lax`, `strict`, or `none`). Use `lax` locally. | Safe fixed default |
| `COOKIE_SECURE` | Optional | `false` | Set `false` for local `http://localhost`. Must be `true` on HTTPS production. *(Note: known Joi boolean comparison bug.)* | Safe fixed default (`false`) |
| `COOKIE_DOMAIN` | Optional | Unset | Optional cookie domain override for deployments. Leave unset locally. | Leave blank locally |
| `ENABLE_PUBLIC_SCHOOL_REGISTRATION` | Optional | `false` | Feature flag for public school registration. *(Currently blocked by known backend bug B5.)* | Leave `false` |
| `VITE_API_BASE_URL` | Optional | Empty (uses Vite proxy) | Backend URL for the browser. Can be `http://localhost:3000` or left blank locally so Vite proxies requests. | Safe default (`http://localhost:3000`) |
| `VITE_AUTH_PROVIDER` | Optional | `nestjs` | Selects login provider. Always keep `nestjs` (anything else activates legacy Firebase Auth rollback). | Safe fixed default (`nestjs`) |

*(There are also optional `SMTP_HOST` and `SMTP_USER` variables checked by `server/src/email/email.service.ts`, but no real SMTP sending code exists yet — see [Section 9](#section-9-how-to-use-bizpilot).)*

### How to generate a safe local `JWT_SECRET`

Run this command in PowerShell to create a random 64-character secret:

```powershell
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

Copy the printed random text and paste it after `JWT_SECRET=` in your root `.env` file. Do **not** share this value or commit it to GitHub.

### Example placeholder `.env` (for development)

*(These are fake placeholders — replace the database URLs with real `bizpilot-development` URLs from the project owner and replace `JWT_SECRET` with the random value you generated above.)*

```env
DATABASE_URL=postgresql://YOUR_USER:YOUR_PASSWORD@YOUR-DEV-HOST-pooler.aws.neon.tech/neondb?sslmode=require
DATABASE_URL_UNPOOLED=postgresql://YOUR_USER:YOUR_PASSWORD@YOUR-DEV-HOST.aws.neon.tech/neondb?sslmode=require
NEON_BRANCH=bizpilot-development

FRONTEND_URL=http://localhost:5173
PORT=3000
JWT_SECRET=PASTE_YOUR_64_CHAR_RANDOM_SECRET_HERE
JWT_EXPIRES_IN=15m
REFRESH_TOKEN_EXPIRES_IN_DAYS=7
COOKIE_SAME_SITE=lax
COOKIE_SECURE=false

ENABLE_PUBLIC_SCHOOL_REGISTRATION=false

VITE_API_BASE_URL=http://localhost:3000
VITE_AUTH_PROVIDER=nestjs
```

### How to avoid accidentally connecting to production

1. Always verify `NEON_BRANCH=bizpilot-development` in your root `.env`.
2. Never rename or copy `.env.production` into `.env`.
3. Ask the project owner to double-check that the host in `DATABASE_URL` and `DATABASE_URL_UNPOOLED` is the **development** branch endpoint, not the production branch.
4. Keep in mind that BizPilot's seed and password-reset scripts double-check both `NEON_BRANCH` and the database host name and refuse to run if they detect the production host.

---

## SECTION 7: DATABASE SETUP

### Which database BizPilot uses
- **Engine:** PostgreSQL hosted in the cloud on **Neon** (`https://neon.tech/`).
- **ORM (database tool):** **Prisma ORM 6.4**.
- **Schema file:** `prisma/schema.prisma` (defines **44 tables**, **20 enums**, and **6 migrations** inside `prisma/migrations/`).

### How Prisma connects to it
- `DATABASE_URL` (pooled) is used for normal app queries.
- `DATABASE_URL_UNPOOLED` (direct) is used by Prisma when checking or applying database structure updates ("migrations").

### Development vs Production Databases

| Environment | `NEON_BRANCH` Value | Purpose | Who May Modify |
| --- | --- | --- | --- |
| **Development** | `bizpilot-development` | Safe sandbox for testing, running locally, and learning BizPilot. | Project owner / authorized developers |
| **Production** | `production` | Real live environment (configured separately in `.env.production`, never for local experiments). | Project owner only, using careful deployment steps |

> **WARNING:** Never run `seed:dev`, `seed:phase8`, `reset:admin-password`, or `prisma migrate reset` against a production database.

### Step 1: Verify the database connection (read-only)

From the **project root folder** (`bizpilot`):

```powershell
npx prisma migrate status
```

**What success looks like:**
- Prints the Neon development host (matching `bizpilot-development`).
- Ends with `Database schema is up to date!` (or lists pending migrations waiting to be applied).

**Verified current status (`bizpilot-development`):**
- Connected cleanly to Neon branch `bizpilot-development` (endpoint `ep-ancient-frost-b942ydxr`, database `neondb`).
- All **6 migrations** are reconciled and applied (`Database schema is up to date!`, empty schema diff in both directions, and payment protections `idx_payments_school_method_reference` and `chk_payments_reference_by_method` verified).
- **1 school** (`Apex Academy`) and **1 verified `SCHOOL_ADMIN` user** (`adeyehunboluwatife@gmail.com`) are already provisioned. A collaborator only needs to confirm connectivity with `npx prisma migrate status` and does **not** need to run migrations or seed scripts again.

### Step 2: Apply pending migrations safely (if needed)

> **WARNING (Project Owner):** Back up or double-check that you are connected to `bizpilot-development` before running migrations. Never run `npx prisma migrate reset` unless you intentionally want to **erase all data** in a disposable test database.

To apply any committed migrations safely without wiping existing data:

```powershell
npx prisma migrate deploy
npm run verify:migrations
```

**What success looks like:**
- `prisma migrate deploy` reports either `No pending migrations to apply.` or `All migrations have been successfully applied.`
- `verify:migrations` prints `Migration guard passed`.

### Step 3: Seed development data and create the admin account (Project Owner, Dev only)

> **Built-in safety checks:** `scripts/seed-development.js`, `scripts/seed-phase8-dev.js`, and `scripts/reset-admin-password.js` **automatically stop** unless:
> 1. `NEON_BRANCH` is strictly `bizpilot-development`.
> 2. Both `DATABASE_URL` and `DATABASE_URL_UNPOOLED` contain the development Neon host signature (`ep-ancient-frost-b942ydxr`).
> 3. Neither URL contains the production Neon host signature (`ep-lively-wave-b9bq7vg9`).

**A. Create/update the base school (`Apex Academy`) and `SCHOOL_ADMIN` account (single-line masked prompt, run from `bizpilot` root):**
```powershell
& { $s = Read-Host "Dev admin password (12+ chars)" -AsSecureString; $b = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s); try { $env:BIZPILOT_SEED_ADMIN_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($b); npm run seed:dev } finally { Remove-Item Env:BIZPILOT_SEED_ADMIN_PASSWORD -ErrorAction SilentlyContinue; [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($b) } }
```
*(Password must be 12+ Unicode code points and at most 72 UTF-8 bytes. Keeping this on one line ensures Windows PowerShell 5.1 pauses cleanly for your masked input.)*

**B. Optional — Add sample teaching & learning data (run AFTER Step A):**
```powershell
$env:BIZPILOT_DEV_PASSWORD="ReplaceWithYourDevTestPassword!"
npm run seed:phase8
$env:BIZPILOT_DEV_PASSWORD=$null
```
What `seed:phase8` adds on `bizpilot-development`:
- Academic Session `2026/2027` & `First Term`
- Class `JSS 1 Gold`, Section `A`
- Subjects `Mathematics` (`MTH101`) & `English Language` (`ENG101`)
- Default Assessment Scheme `Standard Secondary (40/60)` (`CA 1` 20, `CA 2` 20, `Terminal Exam` 60)
- Default Grade Scale `WAEC Standard Scale` (`A1`–`F9`)
- Sample users: Teacher (`teacher.apex@bizpilot.test`), Student (`student.apex@bizpilot.test` / `ADM-2026-001`), a second unenrolled-login Student (`ADM-2026-002`), and Parent (`parent.apex@bizpilot.test`) with a verified link to David Adeleke
- Sample attendance records, a CA 1 Math grade, and a published Math report card

---

## SECTION 8: STARTING THE APPLICATION

BizPilot has two parts that must run **at the same time** in **two separate terminals**. Keep both terminal windows open while using the app.

### How to open two terminals in VS Code
1. Open the `bizpilot` folder in VS Code.
2. In the top menu, click **Terminal → New Terminal**. This is **Terminal 1**.
3. Click the **`+`** icon on the right side of the terminal panel to open a second terminal. This is **Terminal 2**.

*(Alternatively, you can open two separate Windows PowerShell windows and `cd` into your `bizpilot` folder in each.)*

---

### Terminal 1 – Backend (NestJS API)

Make sure Terminal 1 starts inside the `bizpilot` root folder, then run:

```powershell
cd server
npm run start:dev
```

- **Exact directory:** `bizpilot\server`
- **Exact command:** `npm run start:dev`
- **What it does:** Compiles the TypeScript backend, connects to PostgreSQL via Prisma, and watches for code changes.
- **Port:** `3000` (from `PORT` in root `.env`, default `3000`).

**What successful startup looks like:**
- TypeScript finishes with `Found 0 errors. Watching for file changes.`
- Nest logs mapped routes and ends with:
  ```text
  Nest application successfully started
  ```
- **Quick check:** Open `http://localhost:3000` in your browser. If the backend is running, you will see plain text:
  ```text
  Hello World!
  ```
  *(Note: BizPilot does not have a dedicated `/health` endpoint yet; `GET /` returning `Hello World!` is the verified root check.)*

---

### Terminal 2 – Frontend (React + Vite)

Make sure Terminal 2 is in the **project root folder** (`bizpilot`), **NOT** `bizpilot\server`, then run:

```powershell
npm run dev
```

- **Exact directory:** `bizpilot` (project root)
- **Exact command:** `npm run dev`
- **What it does:** Starts the Vite development server for the website and automatically forwards `/auth`, `/users`, `/schools`, and `/memberships` requests to `http://localhost:3000`.
- **Port:** `5173` (default Vite port).

**What successful startup looks like:**
```text
VITE v7.x.x  ready in ... ms

➜  Local:   http://localhost:5173/
```

---

### Local URLs to open

| URL | What It Opens |
| --- | --- |
| `http://localhost:5173` | BizPilot web app (redirects to `/login` when signed out, `/dashboard` when signed in) |
| `http://localhost:5173/login` | Login page |
| `http://localhost:5173/signup` | Institution registration / invitation page *(see limitations in Sections 1 and 9)* |
| `http://localhost:5173/verify-email` | Email verification / resend page *(no real email provider configured yet)* |
| `http://localhost:3000` | Backend API server check (shows `Hello World!`) |

---

## SECTION 9: HOW TO USE BIZPILOT

All signed-in screens live under `http://localhost:5173/dashboard`. Clicking items in the left sidebar switches panels inside the dashboard (the browser URL stays `/dashboard`).

> **Note about the dev-only Role Switcher:** While running locally (`npm run dev`), the top header shows a **Role Switcher** dropdown so developers can preview the sidebar layout of other roles. Switching it **only changes the preview layout** — it does **not** grant you another role's real backend permissions. It is automatically hidden in production builds.

### Controls available to all signed-in users
- **School Selector (left sidebar):** If your account belongs to more than one school, use the dropdown at the top of the sidebar to switch schools.
- **Light / Dark Theme Toggle (top bar):** Switches between Light and Dark mode and saves your preference to your profile (`PATCH /users/me/theme`).
- **Account Settings (gear icon or user chip in top bar):** Shows your name, email, active role, theme toggle, and a **Sign Out All Devices** button (`POST /auth/logout-all`).
- **Sign Out (bottom of left sidebar):** Signs out your current browser session (`POST /auth/logout`).

---

### A. School Administrator (`SCHOOL_ADMIN`) — Working Features

#### 1. School Dashboard (`School Dashboard`)
- **What it does:** Shows your active school name/ID, quick action buttons (**Invite Staff**, **Admit Student**), and navigation cards to jump to core modules.
- **Limitations:** KPI tiles do not show live student/staff counts yet, and the Notice Board items are static text.

#### 2. Classes & Sessions (`Classes & Sessions`)
- **What it does:** Sets up your school's academic calendar, classes, sections, and subjects (`AcademicsManagement.jsx`).
- **How to use it (3 tabs):**
  1. **Academic Years & Terms:** Create an academic year (e.g., `2026/2027` with start/end dates), mark a year as **Current**, **Close** a year, and add **Terms** (e.g., `First Term`, term number, dates) under a year.
  2. **Classes & Sections:** Create a class (e.g., `JSS 1`, arm `Gold`) and add sections inside it (e.g., `A`, optional capacity).
  3. **Subjects:** Create subjects (name and optional code like `MTH101`).
- **What happens on submit:** Data is saved directly to PostgreSQL via `/schools/:schoolId/academic-years`, `/classes`, and `/subjects`, and the list refreshes.
- **Limitations:** There is no UI yet for editing or archiving existing terms, classes, sections, or subjects.

#### 3. Student Roster (`Student Roster`)
- **What it does:** Manages student admissions, profiles, class transfers, and parent link approvals (`StudentManagement.jsx`).
- **How to use it (2 tabs):**
  1. **Student Directory:**
     - Search students, filter by class or status, and browse pages.
     - Click **Admit New Student**: enter **Admission Number**, **First Name**, **Last Name**, **Gender**, optional **Middle Name**, **Date of Birth**, and optional initial placement (**Academic Year**, **Term**, **Class**, **Section**). Submit creates the student record (note: admitting a student does **not** create a login account for the student).
     - Click **View Profile** on a student to see demographics, verified parents, and enrollment history. Use **Transfer Class/Section** to pick a target class, optional section, and reason.
  2. **Parent Verifications:** Review pending parent-to-student link requests. Click **Approve** to verify the link, or **Reject** and enter a required rejection reason in the popup prompt.
- **Limitations:** No UI yet for editing a student's details, changing student status, entering student address (state exists in code but no input box is shown), or creating student logins.

#### 4. Staff & Roles (`Staff & Roles`)
- **What it does:** Lists all memberships in your school and opens the **Invite Staff Member** modal.
- **How to use it:** Enter an email address and choose a role (`TEACHER` or `SCHOOL_ADMIN`), then submit.
- **Known limitations:**
  - Inviting with role `SCHOOL_ADMIN` is rejected by the backend (`staff:invite` rule).
  - Invitation tokens are saved in the database but **never emailed or shown on screen** (known bug B4), so invitees cannot actually accept them yet.
  - There is no UI yet to suspend, reactivate, deactivate, change a member's role, invite parents, or assign teachers/class masters to classes.

#### 5. Attendance Records (`Attendance Records`)
- **What it does:** Records daily roll call and shows class attendance summaries (`AttendanceRegister.jsx`).
- **How to use it:**
  1. Pick a **Class** and **Date** under **Roll Call**.
  2. Use **All Present** / **All Absent** quick buttons, or set each student to `PRESENT`, `LATE`, `ABSENT`, or `EXCUSED` and add optional remarks.
  3. Click **Save** (`POST /schools/:schoolId/attendance/batch`).
  4. Switch to **Term Report** to view the class attendance summary.

#### 6. Assessments & Grading (`Assessments & Grading`) and Report Cards (`Report Cards`)
- **What it does:** Enters scores, calculates subject totals/grades, generates draft report cards, and publishes report cards (`TeacherGradebook.jsx`).
- **How to use it:**
  1. Choose a **Class**, **Subject**, and **Assessment Component** (from your school's default scheme).
  2. Under **Score Entry**, type scores and remarks, then save (`POST /assessments/grades/batch`).
  3. Under **Calculated Results**, click **Compute Subject Grades** (`POST /assessments/results/calculate`).
  4. As admin, click **Generate Report Cards (Draft)** and then **Publish to Students/Parents**.
- **Known limitations & bugs:**
  - Both **Assessments & Grading** and **Report Cards** open the same Gradebook screen.
  - There is no UI yet to create/edit Assessment Schemes or Grade Scales, choose past sessions/terms, or recall published report cards.
  - Known backend calculation bugs documented in `PROJECT_STATUS.md` (B6–B8): weight percentages are currently ignored, draft scores are included in totals, recalculation can overwrite subject results attached to a published report card, and unmatched grade bands silently fall back to the lowest band.

---

### B. Teacher (`TEACHER`) — Working Features

1. **Teacher Overview (`Teacher Overview`) & Assigned Classes (`Assigned Classes`):** Lists the real subject teaching assignments and class master assignments linked to your account (`GET /teachers/me/assignments`). *(The Notice Board items on Overview are static text.)*
2. **Record Attendance (`Record Attendance`):** Same Roll Call and Term Report screen as admins, limited to your assigned classes.
3. **Gradebook & Scores (`Gradebook & Scores`):** Score entry and grade calculation for your assigned classes/subjects. (Generate/Publish Report Card buttons are hidden for teachers.)
4. **Report Card Comments (`Report Card Comments`) — KNOWN BUG (B9):** Loads your class roster from the server, **but clicking Save does NOT save to the database yet** — it only shows a temporary confirmation message on screen. Do not rely on it for real remarks until fixed.

---

### C. Parent (`PARENT`) — Working Features

1. **Family Overview (`Family Overview`):** Shows cards for your verified linked children (`GET /parents/me/students`).
   - **Limitations:** Tuition Balance (`₦0.00`), Academic Term, and Notices are hardcoded text. Clicking **Link Child** and submitting currently crashes with a browser error because `studentsApi.requestParentStudentLink` is missing from `src/api/students.js`.
2. **Attendance History (`Attendance History`):** Select a child to view summary pills (Total Days, Present, Late, Absent, Excused, Attendance Rate) and the full dated attendance table (`GET /attendance/student/:studentId`).
3. **Published Results (`Published Results`):** Select a child to view published report cards (`GET /assessments/report-cards/student/:studentId`) and click Print to print or save as PDF. *(Minor UI quirk: the banner currently prints `"Overall Status: PASSED"` regardless of score.)*

---

### D. Student (`STUDENT`) — Working Features

1. **Student Portal (`Student Portal`):** Loads your real name, admission number, and enrolled class (`GET /students/me/profile`).
   - **Warning:** The attendance rate (`100%`), academic standing (`A1`), enrolled subject card, and notices are currently **hardcoded sample text** — they do not come from the database.
2. **My Report Cards (`My Report Cards`):** Real published report card viewer wired to the backend, with a Print button.

---

### E. Incomplete, Placeholder, or Legacy Features (DO NOT Rely On Yet)

| Screen / Route | Role / Location | Current Real Status |
| --- | --- | --- |
| **Fees & Invoices** (`finance`) | Admin sidebar | **Legacy Firebase screen** — writes to an old shared Firestore database, NOT Neon/NestJS. Do not use for real school billing. *(Backend finance APIs exist, but the frontend is not connected yet.)* |
| **School Profile** (`settings`) | Admin sidebar | **Legacy Firebase screen** — reads/writes an old shared Firestore document, NOT Neon/NestJS. |
| **Platform Admin Dashboard** | `PLATFORM_ADMIN` | **100% static preview** — shows hardcoded sample data (`Apex Academy Lagos`); zero backend endpoints exist yet. |
| **Linked Children** (`children`) | Parent sidebar | **Broken** — clicking it renders an empty page below the header banner. |
| **Inventory & Sales** | Admin sidebar | **Placeholder** ("Upcoming Feature"). |
| **Announcements / School Notices** | All roles | **Placeholder or hardcoded sample text**. |
| **Parent / Teacher Messaging** | Teacher & Parent sidebars | **Placeholder**. |
| **Parent Fees & Invoices** | Parent sidebar | **Placeholder**. |
| **Student `My Subjects`, `My Attendance`, `Notices`** | Student sidebar | **Hardcoded static text** (not loaded from backend). |
| **Top-bar Search Input** | All roles | **Decorative** — typing does nothing yet. |
| **Top-bar Notification Bell** | All roles | **Stubbed** — shows hardcoded `"3"` badge and just opens Account Settings. |
| **`/signup` & `/verify-email`** | Public | **Partially blocked** — no real email provider is configured (verification emails are only logged truncated in the backend terminal), and public registration hits bug B5. |

---

## SECTION 10: COMMON ERRORS AND SOLUTIONS

### 1. `npm install` fails
- **Check your folder:** Run `npm install` in `bizpilot` first, then `cd server` and run `npm install` again.
- **PowerShell script blocking error (`running scripts is disabled`):** Run PowerShell as your normal user and execute:
  ```powershell
  Set-ExecutionPolicy -Scope CurrentUser RemoteSigned
  ```
  Close and reopen PowerShell, then retry `npm install`.
- **Network / antivirus / `bcrypt` error:** Make sure your internet connection is active and retry. On Windows, deleting the broken `node_modules` folder and running `npm install` again often clears partial downloads. If `bcrypt` fails to build, install Node.js 22 LTS (which ships prebuilt binaries) and retry.

### 2. Node.js version problems
- Run `node -v`. If the version is older than `v20.19.0` (for example `v16` or `v18`), download and install **Node.js 22 LTS** from https://nodejs.org/.
- **Important:** After installing Node.js, **close and reopen** VS Code and PowerShell so they pick up the new version.

### 3. Port already in use (`EADDRINUSE` on `3000` or `5173`)
- This means another terminal is already running the backend or frontend. Close the extra terminal window first.
- To find which program is using port `3000` (or replace `3000` with `5173`), run in PowerShell:
  ```powershell
  Get-NetTCPConnection -LocalPort 3000 | Select-Object OwningProcess
  ```
  Then either stop that process in Task Manager (Details tab, match PID) or change `PORT` in `.env`.

### 4. Backend (`server`) will not start
- Read the last 10 lines of Terminal 1. Common causes:
  - **`Config validation error: "DATABASE_URL" is required`** → Root `.env` is missing or empty. See [Section 6](#section-6-environment-variables-and-passwords).
  - **`"JWT_SECRET" length must be at least 32 characters long`** → Generate a 64-character secret using the command in [Section 6](#section-6-environment-variables-and-passwords).
  - **`Cannot find module '@prisma/client'`** → Run `npm install` and `npx prisma generate` from the **root** `bizpilot` folder.
  - **`Cannot find module 'bcrypt'`** → Run `npm install` inside `bizpilot\server`.

### 5. Frontend will not start
- Check that Terminal 2 is in the **root** `bizpilot` folder (not `bizpilot\server`).
- Run `npm install` in the root folder if `vite` is "not recognized".

### 6. Database connection errors (`P1000`, `P1001`)
- **`P1000: Authentication failed`** → The database username or password in `DATABASE_URL` / `DATABASE_URL_UNPOOLED` is invalid, outdated, or points to a deleted Neon branch/endpoint. Ask the project owner to copy fresh Neon `bizpilot-development` connection strings into `.env`.
- **`P1001: Can't reach database server`** → Check your internet connection, VPN/firewall, or wait 10–15 seconds and retry (Neon free databases sometimes pause when idle and take a few seconds to wake up).

### 7. Prisma errors
- **`PrismaClient did not initialize yet`** → Run `npx prisma generate` in the project root folder, then restart the backend.
- **Table or column does not exist (`P2021` / `P2022`)** → Run `npx prisma migrate status` in the root folder. Ask the project owner before running `npx prisma migrate deploy`.
- **`P2002: Unique constraint failed`** → A duplicate record already exists (for example, the same email, admission number, class name, or session name).

### 8. Login failures
- Double-check email spelling and Caps Lock.
- Make sure **both** terminals (Backend on `:3000` and Frontend on `:5173`) are running.
- If you tried more than **10 times in 1 minute**, wait 60 seconds for the rate limit to clear.
- Check Terminal 1 for `P1000` database errors.
- If you forgot the password, ask the project owner (there is no self-service Forgot Password feature yet).

### 9. Missing environment variables
- Confirm your file is named **exactly** `.env` (not `.env.txt`!) and sits in `bizpilot\.env` (the root folder, **not** `bizpilot\server\.env`).
- In Windows PowerShell, run `Get-ChildItem -Force .env` from the root folder to verify the exact filename.
- Restart the backend (and frontend if you changed `VITE_*` variables) after editing `.env`.

### 10. API connection or CORS errors
- **`Origin ... not allowed by CORS`:** Open the app at `http://localhost:5173` (not `127.0.0.1:5173` unless added to `FRONTEND_URL` in `.env`), and make sure `FRONTEND_URL` in `.env` contains `http://localhost:5173`.
- **Network error / failed to fetch:** Confirm Terminal 1 (Backend) is running and that `http://localhost:3000` displays `Hello World!`. If you set `VITE_API_BASE_URL`, confirm it is `http://localhost:3000` (with no typo or extra path) and restart `npm run dev`.

---

## SECTION 11: HOW TO START BIZPILOT NEXT TIME

Once everything is installed and configured, here is the shortest way to start BizPilot:

1. **Open VS Code** and open your `bizpilot` folder.
2. **Terminal 1 (Backend):**
   ```powershell
   cd server
   npm run start:dev
   ```
   Wait until you see `Nest application successfully started`.
3. **Terminal 2 (Frontend — click `+` to open a new terminal in `bizpilot`):**
   ```powershell
   npm run dev
   ```
   Wait until you see `http://localhost:5173/`.
4. **Open BizPilot:** Go to `http://localhost:5173` in your browser and log in.
5. **Stop BizPilot safely when finished:**
   - Click **Sign Out** in the sidebar.
   - Click inside Terminal 1 and press `Ctrl + C` (type `Y` if asked to terminate batch job).
   - Click inside Terminal 2 and press `Ctrl + C` (type `Y` if asked).

---

## SECTION 12: PROJECT INFORMATION

### Technology stack

| Layer | Technology |
| --- | --- |
| **Frontend** | React 19, Vite 7, Tailwind CSS 4, React Router 7, JavaScript/JSX, Lucide icons |
| **Backend** | NestJS 12 (TypeScript) on Express 5 in `server/` |
| **Database & ORM** | PostgreSQL on Neon, Prisma ORM 6.4 (`prisma/schema.prisma`) |
| **Authentication** | `bcrypt` (12 rounds), JWT access token (15m, in memory), rotating SHA-256 hashed refresh token cookie (`bizpilot_refresh_token`) in Postgres `sessions` table |
| **Security Middleware** | `helmet`, `cookie-parser`, strict CORS, CSRF origin guard, `ThrottlerGuard` rate limiting, global `ValidationPipe` |
| **Legacy (being retired)** | Firebase (`firebase` 12.8.0) is still imported by two active Admin views (`Transactions.jsx`, `SchoolConfig.jsx`) and optional rollback auth path in `AuthContext.jsx` |
| **Testing** | Root: `node --test src/__tests__/*.test.js` · Backend: Jest (`server/`) |

### Architecture overview
- **Frontend (`src/`):** Single-page React app served by Vite on port `5173`. During development, `vite.config.js` proxies `/auth`, `/users`, `/schools`, and `/memberships` to `http://localhost:3000`. All API calls go through `src/api/client.js`, which attaches the in-memory `Authorization: Bearer` token and `x-school-id` header and handles single-flight 401 refresh & retry.
- **Backend (`server/`):** Modular NestJS API listening on port `3000` (reads `../.env`). Modules: `auth`, `users`, `schools`, `memberships`, `academics`, `classes`, `students`, `teachers`, `attendance`, `assessments`, `finance`, `audit`, `email`, `prisma`, `common`.
- **Database (`prisma/`):** Single shared Prisma schema (`44` models, `20` enums, `6` migrations). Every tenant-owned table includes `schoolId` and composite keys to keep schools strictly isolated.

### Main project folders

| Folder | Purpose |
| --- | --- |
| `src/` | React frontend (`api/`, `context/`, `Components/`, `views/`, `__tests__/`) |
| `server/` | NestJS backend (`src/<module>/`, `test/`, TypeScript config) |
| `prisma/` | Database schema (`schema.prisma`) and SQL migrations (`migrations/`) |
| `scripts/` | `seed-development.js`, `seed-phase8-dev.js`, `reset-admin-password.js`, `verify-migrations.js` |
| `docs/` | `ROLE_PERMISSION_REGISTER.md` (role & permission specification) |

### Important configuration & documentation files

| File | Purpose |
| --- | --- |
| `package.json` | Root/frontend dependencies, scripts, Prisma version (`^6.4.1`) |
| `server/package.json` | Backend NestJS dependencies and scripts |
| `vite.config.js` | Vite plugins and local dev proxy to `http://localhost:3000` |
| `prisma/schema.prisma` | Complete PostgreSQL database schema |
| `.env.example` | Environment variable template (safe placeholders only) |
| `vercel.json` | Frontend SPA routing configuration for Vercel |
| `CLAUDE.md` | Project architecture rules and development standards |
| `PROJECT_STATUS.md` | Honest audit of module statuses, security issues (S1–S8), bugs (B1–B12), and roadmap |
| `docs/ROLE_PERMISSION_REGISTER.md` | Detailed RBAC permissions matrix across all roles |

### Available scripts

**Root folder (`bizpilot` — `package.json`):**

| Command | What It Does |
| --- | --- |
| `npm run dev` | Starts the Vite frontend dev server on `http://localhost:5173` |
| `npm run build` | Builds the frontend for production into `dist/` |
| `npm run preview` | Previews the production frontend build locally |
| `npm run lint` | Runs ESLint across frontend code |
| `npm test` | Runs Node unit tests in `src/__tests__/*.test.js` |
| `npm run verify:migrations` | Verifies protected payment indexes & constraints in `prisma/migrations/` |
| `npm run seed:dev` | Development-only: creates/updates `Apex Academy` & `SCHOOL_ADMIN` (needs `BIZPILOT_SEED_ADMIN_PASSWORD`) |
| `npm run seed:phase8` | Development-only: adds sample class, subjects, teacher, student, parent, attendance & grades |
| `npm run reset:admin-password` | Development-only: resets dev admin password (needs `BIZPILOT_RESET_ADMIN_PASSWORD`) |

**Backend folder (`bizpilot\server` — `server/package.json`):**

| Command | What It Does |
| --- | --- |
| `npm run start:dev` | Starts NestJS backend with auto-reload on port `3000` |
| `npm run build` | Compiles TypeScript backend into `server/dist/` |
| `npm run start:prod` | Runs the compiled backend (`node dist/main`) |
| `npm test` | Runs backend Jest unit tests |
| `npm run test:e2e` | Runs backend e2e test suite |
| `npm run lint` | Runs `oxlint` on `src/` and `test/` |
| `npm run format` | Formats backend files with Prettier |

### Important security considerations
- **Never share or commit `.env`, `.env.production`, or `Guide.txt`.** All three are ignored by `.gitignore`, and `PROJECT_STATUS.md` notes that `Guide.txt` previously appeared in Git history (keep the GitHub repository **private** and rotate any reused passwords).
- **Separate development and production databases.** Always verify `NEON_BRANCH=bizpilot-development` before running any local scripts or migrations.
- **Active development status:** `PROJECT_STATUS.md` documents open **Phase 1 security/scoping items (S1–S8)** and **Phase 2 bugs (B1–B12)** — including read-scoping gaps on student/enrollment/grade/attendance/invoice endpoints, unconfigured email delivery, broken public registration flag, and legacy Firebase admin pages. **Resolve those items before onboarding real schools or storing real student/financial data in production.**
- **Cookie & HTTPS settings for production:** Local development uses `COOKIE_SECURE=false` over `http://localhost`, but production deployments must use HTTPS with `COOKIE_SECURE=true`, proper `COOKIE_SAME_SITE`, `FRONTEND_URL`, and `VITE_API_BASE_URL`.
