import test from 'node:test';
import assert from 'node:assert/strict';
import {
  stripSqlComments,
  splitSqlStatements,
  verifyMigrationSqlHistory,
  verifyMigrationsDirectory,
} from '../../scripts/verify-migrations.js';

const BASELINE_MIGRATION = {
  name: '20261127150000_add_payment_idempotency_and_references',
  sql: `
    ALTER TABLE "payments" ADD COLUMN "idempotencyKey" VARCHAR(100), ADD COLUMN "requestHash" VARCHAR(64);
    CREATE UNIQUE INDEX "payments_schoolId_idempotencyKey_key" ON "payments"("schoolId", "idempotencyKey");
    ALTER TABLE "payments"
      ADD CONSTRAINT "chk_payments_reference_by_method"
      CHECK (
        ("paymentMethod" = 'CASH' AND "transactionReference" IS NULL)
        OR ("paymentMethod" IN ('BANK_TRANSFER', 'POS', 'CARD', 'CHEQUE', 'ONLINE_GATEWAY') AND "transactionReference" IS NOT NULL AND "transactionReference" !~ '^[[:space:]]*$')
        OR ("paymentMethod" = 'OTHER' AND ("transactionReference" IS NULL OR "transactionReference" !~ '^[[:space:]]*$'))
      );
    CREATE UNIQUE INDEX "idx_payments_school_method_reference"
      ON "payments" ("schoolId", "paymentMethod", "transactionReference")
      WHERE "transactionReference" IS NOT NULL
        AND "paymentMethod" IN ('BANK_TRANSFER', 'POS', 'CARD', 'CHEQUE', 'ONLINE_GATEWAY', 'OTHER');
  `,
};

test('verifyMigrationsDirectory passes on the committed repository prisma/migrations directory', () => {
  const result = verifyMigrationsDirectory();
  assert.equal(result.valid, true, `Expected valid migrations, got: ${result.errors.join('; ')}`);
});

test('stripSqlComments and splitSqlStatements preserve strings/identifiers while stripping comments', () => {
  const sql = `
    -- leading comment with ; inside
    DROP /* inline comment */ INDEX
      IF EXISTS "public"."idx_payments_school_method_reference";
    SELECT 'string -- not a comment; still string' AS sample;
  `;
  const cleaned = stripSqlComments(sql);
  assert.ok(!cleaned.includes('leading comment'));
  assert.ok(!cleaned.includes('inline comment'));
  const statements = splitSqlStatements(sql);
  assert.equal(statements.length, 2);
  assert.equal(
    statements[0],
    'DROP INDEX IF EXISTS "public"."idx_payments_school_method_reference"',
  );
});

test('detects multiline, schema-qualified, quoted, and comma-separated DROP INDEX statements', () => {
  const cases = [
    `DROP INDEX\n  "idx_payments_school_method_reference";`,
    `DROP /* prisma drift */ INDEX\n  CONCURRENTLY IF EXISTS\n  "public"."idx_payments_school_method_reference"\n  CASCADE;`,
    `DROP INDEX idx_other,\n  public.idx_payments_school_method_reference;`,
  ];

  for (const dropSql of cases) {
    const res = verifyMigrationSqlHistory([
      BASELINE_MIGRATION,
      { name: '20261201000000_drift', sql: dropSql },
    ]);
    assert.equal(res.valid, false, `Expected guard failure for SQL: ${dropSql}`);
    assert.match(res.errors[0], /unlawfully drops protected index/i);
  }
});

test('detects ALTER INDEX, DROP CONSTRAINT, DROP TABLE payments, and missing baseline index/constraint', () => {
  const alterRes = verifyMigrationSqlHistory([
    BASELINE_MIGRATION,
    {
      name: '20261201_alter',
      sql: 'ALTER INDEX\n  "idx_payments_school_method_reference"\n  RENAME TO "old_idx";',
    },
  ]);
  assert.equal(alterRes.valid, false);
  assert.match(alterRes.errors[0], /alters\/renames protected index/i);

  const dropCheckRes = verifyMigrationSqlHistory([
    BASELINE_MIGRATION,
    {
      name: '20261201_drop_chk',
      sql: 'ALTER TABLE "public"."payments"\n  DROP CONSTRAINT IF EXISTS "chk_payments_reference_by_method";',
    },
  ]);
  assert.equal(dropCheckRes.valid, false);
  assert.match(dropCheckRes.errors[0], /drops protected CHECK constraint/i);

  const dropTableRes = verifyMigrationSqlHistory([
    BASELINE_MIGRATION,
    {
      name: '20261201_drop_tbl',
      sql: 'DROP TABLE "payments";',
    },
  ]);
  assert.equal(dropTableRes.valid, false);
  assert.match(dropTableRes.errors[0], /drops table "payments"/i);

  const missingRes = verifyMigrationSqlHistory([
    { name: '20261106_empty', sql: 'SELECT 1;' },
  ]);
  assert.equal(missingRes.valid, false);
  assert.equal(missingRes.errors.length, 2);
});
