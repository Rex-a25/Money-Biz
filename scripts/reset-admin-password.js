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
const EXPECTED_DEV_HOST_SUBSTRING = 'ep-floral-flower-b97st9js';
const FORBIDDEN_PROD_HOST_SUBSTRING = 'ep-lively-wave-b9bq7vg9';

const currentBranch = process.env.NEON_BRANCH;
const dbUrl = process.env.DATABASE_URL || '';
const dbUrlUnpooled = process.env.DATABASE_URL_UNPOOLED || '';

if (currentBranch !== EXPECTED_BRANCH) {
  console.error(`\x1b[31m[CRITICAL SAFETY CHECK FAILED]\x1b[0m`);
  console.error(`NEON_BRANCH is "${currentBranch || 'undefined'}", but must be strictly "${EXPECTED_BRANCH}".`);
  console.error('Refusing to run password reset on non-development branch. Execution halted.');
  process.exit(1);
}

if (!dbUrl.includes(EXPECTED_DEV_HOST_SUBSTRING) || !dbUrlUnpooled.includes(EXPECTED_DEV_HOST_SUBSTRING)) {
  console.error(`\x1b[31m[CRITICAL SAFETY CHECK FAILED]\x1b[0m`);
  console.error(`Configured database URL does not match development host signature (${EXPECTED_DEV_HOST_SUBSTRING}).`);
  console.error('Refusing to run password reset on unverified database. Execution halted.');
  process.exit(1);
}

if (dbUrl.includes(FORBIDDEN_PROD_HOST_SUBSTRING) || dbUrlUnpooled.includes(FORBIDDEN_PROD_HOST_SUBSTRING)) {
  console.error(`\x1b[31m[CRITICAL SAFETY CHECK FAILED]\x1b[0m`);
  console.error(`Production database host detected in active configuration!`);
  console.error('Refusing to run on production. Execution halted.');
  process.exit(1);
}

// 3. TARGET USER AND PASSWORD VALIDATION
const targetEmail = (process.env.BIZPILOT_ADMIN_EMAIL || 'adeyehunboluwatife@gmail.com').toLowerCase().trim();
const rawPassword = process.env.BIZPILOT_RESET_ADMIN_PASSWORD || process.env.BIZPILOT_SEED_ADMIN_PASSWORD;

if (!rawPassword) {
  console.error(`\x1b[31m[CONFIGURATION ERROR]\x1b[0m BIZPILOT_RESET_ADMIN_PASSWORD environment variable is required.`);
  console.error('Please specify the new administrator password via environment variable:');
  console.error('  PowerShell:');
  console.error('    $env:BIZPILOT_RESET_ADMIN_PASSWORD="YourNewSecurePassword123!"; npm run reset:admin-password; $env:BIZPILOT_RESET_ADMIN_PASSWORD=$null');
  console.error('  Bash/Zsh:');
  console.error('    BIZPILOT_RESET_ADMIN_PASSWORD="YourNewSecurePassword123!" npm run reset:admin-password');
  console.error('Note: Never hardcode or log passwords to version control or terminal output.');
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

// 4. MAIN RESET ROUTINE
async function resetAdminPassword() {
  const connectionUrl = dbUrl.includes('connect_timeout')
    ? dbUrl
    : `${dbUrl}${dbUrl.includes('?') ? '&' : '?'}connect_timeout=15`;

  const prisma = new PrismaClient({
    datasources: {
      db: { url: connectionUrl },
    },
  });

  try {
    console.log('\x1b[36m[BIZPILOT RESET]\x1b[0m Target Branch: ' + EXPECTED_BRANCH);
    console.log('\x1b[36m[BIZPILOT RESET]\x1b[0m Hashing new credentials (12 bcrypt rounds)...');

    const passwordHash = await bcrypt.hash(rawPassword, 12);

    // Immediately clear in-memory raw password references
    delete process.env.BIZPILOT_RESET_ADMIN_PASSWORD;
    delete process.env.BIZPILOT_SEED_ADMIN_PASSWORD;

    // Verify existing user before modifying
    const existingUser = await prisma.user.findUnique({
      where: { email: targetEmail },
      include: {
        memberships: {
          include: {
            school: { select: { name: true, slug: true } },
          },
        },
      },
    });

    if (!existingUser) {
      throw new Error(`User with email "${targetEmail}" does not exist on the development database. Please run the seed script first.`);
    }

    const adminMembership = existingUser.memberships.find(m => m.role === 'SCHOOL_ADMIN');
    if (!adminMembership) {
      console.warn(`\x1b[33m[WARNING]\x1b[0m User "${targetEmail}" exists but has no SCHOOL_ADMIN membership.`);
    }

    // Update ONLY password hash and ensure active/verified status
    const updatedUser = await prisma.user.update({
      where: { id: existingUser.id },
      data: {
        passwordHash,
        isActive: true,
        isEmailVerified: true,
      },
    });

    console.log('\x1b[32m[PASSWORD RESET SUCCESS]\x1b[0m Administrator password successfully updated!');
    console.log('---------------------------------------------------------');
    console.log('User Email:   ' + updatedUser.email);
    console.log('User ID:      ' + updatedUser.id);
    console.log('Full Name:    ' + updatedUser.fullName);
    if (adminMembership) {
      console.log('School:       ' + adminMembership.school.name + ' (' + adminMembership.school.slug + ')');
      console.log('Role:         ' + adminMembership.role + ' [' + adminMembership.status + ']');
    }
    console.log('Email Status: VERIFIED');
    console.log('Account State:ACTIVE');
    console.log('Database:     Neon (' + EXPECTED_BRANCH + ')');
    console.log('---------------------------------------------------------');
    console.log('Password has been securely hashed and environment memory cleared.');
  } catch (error) {
    console.error('\x1b[31m[RESET FAILED]\x1b[0m', error.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

resetAdminPassword();
