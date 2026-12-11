import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import process from 'node:process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const seedScriptPath = path.resolve(__dirname, '../../scripts/seed-development.js');
const resetScriptPath = path.resolve(__dirname, '../../scripts/reset-admin-password.js');
const phase8SeedScriptPath = path.resolve(__dirname, '../../scripts/seed-phase8-dev.js');

describe('Development Seed Script Safety Guards', () => {
  it('aborts with error if NEON_BRANCH is not bizpilot-development', () => {
    const proc = spawnSync('node', [seedScriptPath], {
      env: {
        ...process.env,
        NEON_BRANCH: 'production',
        DATABASE_URL: 'postgresql://test@ep-floral-flower-b97st9js.c-7.eu-central-1.aws.neon.tech/neondb',
        DATABASE_URL_UNPOOLED: 'postgresql://test@ep-floral-flower-b97st9js.c-7.eu-central-1.aws.neon.tech/neondb',
        BIZPILOT_SEED_ADMIN_PASSWORD: 'ValidPassword123!',
      },
      encoding: 'utf8',
    });

    assert.notEqual(proc.status, 0);
    assert.ok(proc.stderr.includes('CRITICAL SAFETY CHECK FAILED'));
    assert.ok(proc.stderr.includes('NEON_BRANCH'));
  });

  it('aborts with error if database URL contains production host signature', () => {
    const proc = spawnSync('node', [seedScriptPath], {
      env: {
        ...process.env,
        NEON_BRANCH: 'bizpilot-development',
        DATABASE_URL: 'postgresql://test@ep-lively-wave-b9bq7vg9.c-7.eu-central-1.aws.neon.tech/neondb',
        DATABASE_URL_UNPOOLED: 'postgresql://test@ep-lively-wave-b9bq7vg9.c-7.eu-central-1.aws.neon.tech/neondb',
        BIZPILOT_SEED_ADMIN_PASSWORD: 'ValidPassword123!',
      },
      encoding: 'utf8',
    });

    assert.notEqual(proc.status, 0);
    assert.ok(proc.stderr.includes('CRITICAL SAFETY CHECK FAILED'));
  });

  it('aborts with error if BIZPILOT_SEED_ADMIN_PASSWORD is missing', () => {
    const proc = spawnSync('node', [seedScriptPath], {
      env: {
        ...process.env,
        NEON_BRANCH: 'bizpilot-development',
        DATABASE_URL: 'postgresql://test@ep-floral-flower-b97st9js-pooler.c-7.eu-central-1.aws.neon.tech/neondb',
        DATABASE_URL_UNPOOLED: 'postgresql://test@ep-floral-flower-b97st9js.c-7.eu-central-1.aws.neon.tech/neondb',
        BIZPILOT_SEED_ADMIN_PASSWORD: '',
      },
      encoding: 'utf8',
    });

    assert.notEqual(proc.status, 0);
    assert.ok(proc.stderr.includes('BIZPILOT_SEED_ADMIN_PASSWORD environment variable is required'));
  });

  it('aborts with error if password is shorter than 12 characters', () => {
    const proc = spawnSync('node', [seedScriptPath], {
      env: {
        ...process.env,
        NEON_BRANCH: 'bizpilot-development',
        DATABASE_URL: 'postgresql://test@ep-floral-flower-b97st9js-pooler.c-7.eu-central-1.aws.neon.tech/neondb',
        DATABASE_URL_UNPOOLED: 'postgresql://test@ep-floral-flower-b97st9js.c-7.eu-central-1.aws.neon.tech/neondb',
        BIZPILOT_SEED_ADMIN_PASSWORD: 'short',
      },
      encoding: 'utf8',
    });

    assert.notEqual(proc.status, 0);
    assert.ok(proc.stderr.includes('at least 12 Unicode code points'));
  });

  it('aborts with error if password exceeds 72 UTF-8 bytes', () => {
    const proc = spawnSync('node', [seedScriptPath], {
      env: {
        ...process.env,
        NEON_BRANCH: 'bizpilot-development',
        DATABASE_URL: 'postgresql://test@ep-floral-flower-b97st9js-pooler.c-7.eu-central-1.aws.neon.tech/neondb',
        DATABASE_URL_UNPOOLED: 'postgresql://test@ep-floral-flower-b97st9js.c-7.eu-central-1.aws.neon.tech/neondb',
        BIZPILOT_SEED_ADMIN_PASSWORD: 'A'.repeat(80),
      },
      encoding: 'utf8',
    });

    assert.notEqual(proc.status, 0);
    assert.ok(proc.stderr.includes('must not exceed 72 UTF-8 bytes'));
  });
});

describe('Development Admin Password Reset Safety Guards', () => {
  it('aborts with error if NEON_BRANCH is not bizpilot-development', () => {
    const proc = spawnSync('node', [resetScriptPath], {
      env: {
        ...process.env,
        NEON_BRANCH: 'production',
        DATABASE_URL: 'postgresql://test@ep-floral-flower-b97st9js.c-7.eu-central-1.aws.neon.tech/neondb',
        DATABASE_URL_UNPOOLED: 'postgresql://test@ep-floral-flower-b97st9js.c-7.eu-central-1.aws.neon.tech/neondb',
        BIZPILOT_RESET_ADMIN_PASSWORD: 'ValidPassword123!',
      },
      encoding: 'utf8',
    });

    assert.notEqual(proc.status, 0);
    assert.ok(proc.stderr.includes('CRITICAL SAFETY CHECK FAILED'));
    assert.ok(proc.stderr.includes('NEON_BRANCH'));
  });

  it('aborts with error if database URL contains production host signature', () => {
    const proc = spawnSync('node', [resetScriptPath], {
      env: {
        ...process.env,
        NEON_BRANCH: 'bizpilot-development',
        DATABASE_URL: 'postgresql://test@ep-lively-wave-b9bq7vg9.c-7.eu-central-1.aws.neon.tech/neondb',
        DATABASE_URL_UNPOOLED: 'postgresql://test@ep-lively-wave-b9bq7vg9.c-7.eu-central-1.aws.neon.tech/neondb',
        BIZPILOT_RESET_ADMIN_PASSWORD: 'ValidPassword123!',
      },
      encoding: 'utf8',
    });

    assert.notEqual(proc.status, 0);
    assert.ok(proc.stderr.includes('CRITICAL SAFETY CHECK FAILED'));
  });

  it('aborts with error if BIZPILOT_RESET_ADMIN_PASSWORD is missing', () => {
    const proc = spawnSync('node', [resetScriptPath], {
      env: {
        ...process.env,
        NEON_BRANCH: 'bizpilot-development',
        DATABASE_URL: 'postgresql://test@ep-floral-flower-b97st9js-pooler.c-7.eu-central-1.aws.neon.tech/neondb',
        DATABASE_URL_UNPOOLED: 'postgresql://test@ep-floral-flower-b97st9js.c-7.eu-central-1.aws.neon.tech/neondb',
        BIZPILOT_RESET_ADMIN_PASSWORD: '',
        BIZPILOT_SEED_ADMIN_PASSWORD: '',
      },
      encoding: 'utf8',
    });

    assert.notEqual(proc.status, 0);
    assert.ok(proc.stderr.includes('BIZPILOT_RESET_ADMIN_PASSWORD environment variable is required'));
  });

  it('aborts with error if reset password is shorter than 12 characters', () => {
    const proc = spawnSync('node', [resetScriptPath], {
      env: {
        ...process.env,
        NEON_BRANCH: 'bizpilot-development',
        DATABASE_URL: 'postgresql://test@ep-floral-flower-b97st9js-pooler.c-7.eu-central-1.aws.neon.tech/neondb',
        DATABASE_URL_UNPOOLED: 'postgresql://test@ep-floral-flower-b97st9js.c-7.eu-central-1.aws.neon.tech/neondb',
        BIZPILOT_RESET_ADMIN_PASSWORD: 'too-short',
      },
      encoding: 'utf8',
    });

    assert.notEqual(proc.status, 0);
    assert.ok(proc.stderr.includes('at least 12 Unicode code points'));
  });

  it('aborts with error if reset password exceeds 72 UTF-8 bytes', () => {
    const proc = spawnSync('node', [resetScriptPath], {
      env: {
        ...process.env,
        NEON_BRANCH: 'bizpilot-development',
        DATABASE_URL: 'postgresql://test@ep-floral-flower-b97st9js-pooler.c-7.eu-central-1.aws.neon.tech/neondb',
        DATABASE_URL_UNPOOLED: 'postgresql://test@ep-floral-flower-b97st9js.c-7.eu-central-1.aws.neon.tech/neondb',
        BIZPILOT_RESET_ADMIN_PASSWORD: 'B'.repeat(80),
      },
      encoding: 'utf8',
    });

    assert.notEqual(proc.status, 0);
    assert.ok(proc.stderr.includes('must not exceed 72 UTF-8 bytes'));
  });
});

describe('Phase 8 Development Seed Safety Guards', () => {
  it('aborts with error if NEON_BRANCH is not bizpilot-development', () => {
    const proc = spawnSync('node', [phase8SeedScriptPath], {
      env: {
        ...process.env,
        NEON_BRANCH: 'production',
        DATABASE_URL: 'postgresql://test@ep-floral-flower-b97st9js.c-7.eu-central-1.aws.neon.tech/neondb',
        DATABASE_URL_UNPOOLED: 'postgresql://test@ep-floral-flower-b97st9js.c-7.eu-central-1.aws.neon.tech/neondb',
      },
      encoding: 'utf8',
    });

    assert.notEqual(proc.status, 0);
    assert.ok(proc.stderr.includes('CRITICAL SAFETY CHECK FAILED'));
    assert.ok(proc.stderr.includes('NEON_BRANCH'));
  });

  it('aborts with error if database URL contains production host signature', () => {
    const proc = spawnSync('node', [phase8SeedScriptPath], {
      env: {
        ...process.env,
        NEON_BRANCH: 'bizpilot-development',
        DATABASE_URL: 'postgresql://test@ep-lively-wave-b9bq7vg9.c-7.eu-central-1.aws.neon.tech/neondb',
        DATABASE_URL_UNPOOLED: 'postgresql://test@ep-lively-wave-b9bq7vg9.c-7.eu-central-1.aws.neon.tech/neondb',
      },
      encoding: 'utf8',
    });

    assert.notEqual(proc.status, 0);
    assert.ok(proc.stderr.includes('CRITICAL SAFETY CHECK FAILED'));
  });
});

