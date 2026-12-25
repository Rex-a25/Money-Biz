import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import process from 'node:process';
import { Buffer } from 'node:buffer';
import { PrismaClient } from '@prisma/client';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const require = createRequire(import.meta.url);

// Load bcrypt from server dependencies
const bcrypt = require('../server/node_modules/bcrypt');

// 1. Environment Loading
function loadEnv() {
  const rootEnvPath = path.resolve(__dirname, '../.env');
  if (!fs.existsSync(rootEnvPath)) return;
  const content = fs.readFileSync(rootEnvPath, 'utf8');
  for (const line of content.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.substring(0, eqIdx).trim();
    let val = trimmed.substring(eqIdx + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnv();

// 2. CRITICAL DATABASE SAFETY GUARDS
const EXPECTED_BRANCH = 'bizpilot-development';
const EXPECTED_DEV_HOST_SUBSTRING = 'ep-ancient-frost-b942ydxr';
const FORBIDDEN_PROD_HOST_SUBSTRING = 'ep-lively-wave-b9bq7vg9';

const currentBranch = process.env.NEON_BRANCH;
const dbUrl = process.env.DATABASE_URL || '';
const dbUrlUnpooled = process.env.DATABASE_URL_UNPOOLED || '';

if (currentBranch !== EXPECTED_BRANCH) {
  console.error(`\x1b[31m[CRITICAL SAFETY CHECK FAILED]\x1b[0m`);
  console.error(`NEON_BRANCH is "${currentBranch || 'undefined'}", but must be strictly "${EXPECTED_BRANCH}".`);
  console.error('Refusing to seed non-development branch. Execution halted.');
  process.exit(1);
}

if (!dbUrl.includes(EXPECTED_DEV_HOST_SUBSTRING) || !dbUrlUnpooled.includes(EXPECTED_DEV_HOST_SUBSTRING)) {
  console.error(`\x1b[31m[CRITICAL SAFETY CHECK FAILED]\x1b[0m`);
  console.error(`Configured database URL does not contain development host signature (${EXPECTED_DEV_HOST_SUBSTRING}).`);
  console.error('Refusing to seed unverified database. Execution halted.');
  process.exit(1);
}

if (dbUrl.includes(FORBIDDEN_PROD_HOST_SUBSTRING) || dbUrlUnpooled.includes(FORBIDDEN_PROD_HOST_SUBSTRING)) {
  console.error(`\x1b[31m[CRITICAL SAFETY CHECK FAILED]\x1b[0m`);
  console.error(`Production database host detected in active connection string!`);
  console.error('Refusing to modify production. Execution halted.');
  process.exit(1);
}

// 3. ADMINISTRATOR PASSWORD VALIDATION
const rawPassword = process.env.BIZPILOT_SEED_ADMIN_PASSWORD;
if (!rawPassword) {
  console.error(`\x1b[31m[CONFIGURATION ERROR]\x1b[0m BIZPILOT_SEED_ADMIN_PASSWORD environment variable is required.`);
  console.error('Please specify the administrator password via environment variable before seeding:');
  console.error('  PowerShell: $env:BIZPILOT_SEED_ADMIN_PASSWORD="YourSecurePassword123!"; npm run seed:dev');
  console.error('  Bash/Zsh:   BIZPILOT_SEED_ADMIN_PASSWORD="YourSecurePassword123!" npm run seed:dev');
  console.error('Note: Never hardcode or commit passwords to version control.');
  process.exit(1);
}

const codePoints = Array.from(rawPassword).length;
if (codePoints < 12) {
  console.error(`\x1b[31m[POLICY ERROR]\x1b[0m Password must be at least 12 Unicode code points (received ${codePoints}).`);
  process.exit(1);
}

const byteLength = Buffer.byteLength(rawPassword, 'utf8');
if (byteLength > 72) {
  console.error(`\x1b[31m[POLICY ERROR]\x1b[0m Password must not exceed 72 UTF-8 bytes (received ${byteLength} bytes).`);
  process.exit(1);
}

// 4. MAIN SEED ROUTINE (Idempotent Transaction)
async function seedDevelopmentTenant() {
  const connectionUrl = dbUrl.includes('connect_timeout')
    ? dbUrl
    : `${dbUrl}${dbUrl.includes('?') ? '&' : '?'}connect_timeout=15`;

  const prisma = new PrismaClient({
    datasources: {
      db: { url: connectionUrl },
    },
  });

  try {
    console.log('\x1b[36m[BIZPILOT SEED]\x1b[0m Verified development target branch: ' + EXPECTED_BRANCH);
    console.log('\x1b[36m[BIZPILOT SEED]\x1b[0m Hashing administrator credentials (12 bcrypt rounds)...');
    const passwordHash = await bcrypt.hash(rawPassword, 12);

    console.log('\x1b[36m[BIZPILOT SEED]\x1b[0m Provisioning initial tenant transactionally...');

    const result = await prisma.$transaction(async (tx) => {
      // 1. School: Apex Academy
      const school = await tx.school.upsert({
        where: { slug: 'apex-academy' },
        update: {
          name: 'Apex Academy',
          contactEmail: 'adeyehunboluwatife@gmail.com',
          status: 'ACTIVE',
        },
        create: {
          name: 'Apex Academy',
          slug: 'apex-academy',
          contactEmail: 'adeyehunboluwatife@gmail.com',
          phone: '+234 800 000 0000',
          status: 'ACTIVE',
          currency: 'NGN',
          timezone: 'Africa/Lagos',
        },
      });

      // 2. User: Boluwatife Adeyehun
      const user = await tx.user.upsert({
        where: { email: 'adeyehunboluwatife@gmail.com' },
        update: {
          passwordHash,
          fullName: 'Boluwatife Adeyehun',
          isActive: true,
          isEmailVerified: true,
        },
        create: {
          email: 'adeyehunboluwatife@gmail.com',
          passwordHash,
          fullName: 'Boluwatife Adeyehun',
          isActive: true,
          isPlatformAdmin: false,
          isEmailVerified: true,
        },
      });

      // 3. SchoolMembership: SCHOOL_ADMIN
      const membership = await tx.schoolMembership.upsert({
        where: {
          userId_schoolId: {
            userId: user.id,
            schoolId: school.id,
          },
        },
        update: {
          role: 'SCHOOL_ADMIN',
          status: 'ACTIVE',
        },
        create: {
          userId: user.id,
          schoolId: school.id,
          role: 'SCHOOL_ADMIN',
          status: 'ACTIVE',
        },
      });

      return { school, user, membership };
    });

    console.log('\x1b[32m[BIZPILOT SEED SUCCESS]\x1b[0m Development tenant provisioned successfully!');
    console.log('---------------------------------------------------------');
    console.log('School:       ' + result.school.name + ' (' + result.school.slug + ')');
    console.log('School ID:    ' + result.school.id);
    console.log('Administrator:' + result.user.fullName + ' <' + result.user.email + '>');
    console.log('User ID:      ' + result.user.id);
    console.log('Membership:   ' + result.membership.role + ' [' + result.membership.status + ']');
    console.log('Email Status: VERIFIED');
    console.log('---------------------------------------------------------');
    console.log('Credentials and connection strings remain safely confidential.');
  } catch (error) {
    console.error('\x1b[31m[SEED FAILED]\x1b[0m', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

seedDevelopmentTenant();
