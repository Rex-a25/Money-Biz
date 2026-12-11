import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { fileURLToPath } from 'node:url';

export const PROTECTED_INDEXES = [
  'idx_payments_school_method_reference',
];

export const PROTECTED_CONSTRAINTS = [
  'chk_payments_reference_by_method',
];

/**
 * Strips SQL single-line (`-- ...`) and block (`/* ... *\/`) comments while
 * preserving single-quoted string literals and double-quoted identifiers so
 * comments inside strings are untouched and inline comments become a single space.
 */
export function stripSqlComments(sql) {
  let result = '';
  let i = 0;
  const len = sql.length;

  while (i < len) {
    const ch = sql[i];
    const next = i + 1 < len ? sql[i + 1] : '';

    // Single-quoted string literal ('...' with '' escapes)
    if (ch === "'") {
      result += ch;
      i++;
      while (i < len) {
        const c = sql[i];
        result += c;
        i++;
        if (c === "'") {
          if (i < len && sql[i] === "'") {
            result += sql[i];
            i++;
          } else {
            break;
          }
        }
      }
      continue;
    }

    // Double-quoted SQL identifier ("..." with "" escapes)
    if (ch === '"') {
      result += ch;
      i++;
      while (i < len) {
        const c = sql[i];
        result += c;
        i++;
        if (c === '"') {
          if (i < len && sql[i] === '"') {
            result += sql[i];
            i++;
          } else {
            break;
          }
        }
      }
      continue;
    }

    // Single-line comment (-- ...)
    if (ch === '-' && next === '-') {
      i += 2;
      while (i < len && sql[i] !== '\n' && sql[i] !== '\r') {
        i++;
      }
      result += ' ';
      continue;
    }

    // Block comment (/* ... */), supporting nested PostgreSQL block comments
    if (ch === '/' && next === '*') {
      let depth = 1;
      i += 2;
      while (i < len && depth > 0) {
        if (sql[i] === '/' && i + 1 < len && sql[i + 1] === '*') {
          depth++;
          i += 2;
        } else if (sql[i] === '*' && i + 1 < len && sql[i + 1] === '/') {
          depth--;
          i += 2;
        } else {
          i++;
        }
      }
      result += ' ';
      continue;
    }

    result += ch;
    i++;
  }

  return result;
}

/**
 * Splits comment-stripped SQL into individual statements on top-level `;`
 * (ignoring semicolons inside single-quoted literals or double-quoted identifiers)
 * and collapses all internal whitespace/newlines to single spaces.
 */
export function splitSqlStatements(sql) {
  const cleaned = stripSqlComments(sql);
  const statements = [];
  let current = '';
  let inSingle = false;
  let inDouble = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];

    if (ch === "'" && !inDouble) {
      inSingle = !inSingle;
      current += ch;
      continue;
    }

    if (ch === '"' && !inSingle) {
      inDouble = !inDouble;
      current += ch;
      continue;
    }

    if (ch === ';' && !inSingle && !inDouble) {
      const normalized = current.replace(/\s+/g, ' ').trim();
      if (normalized.length > 0) {
        statements.push(normalized);
      }
      current = '';
      continue;
    }

    current += ch;
  }

  const trailing = current.replace(/\s+/g, ' ').trim();
  if (trailing.length > 0) {
    statements.push(trailing);
  }

  return statements;
}

function buildIdentifierRegex(identifier) {
  const escaped = identifier.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Matches optional schema prefix (`public.` / `"public".`) + quoted or unquoted identifier
  return new RegExp(
    `(?:^|[^A-Za-z0-9_])(?:(?:"[A-Za-z_][A-Za-z0-9_]*"|[A-Za-z_][A-Za-z0-9_]*)\\s*\\.\\s*)?(?:"${escaped}"|${escaped})(?=$|[^A-Za-z0-9_])`,
    'i',
  );
}

/**
 * Validates an ordered list of `{ name, sql }` migration entries to ensure:
 * 1. Protected partial unique indexes and CHECK constraints are created.
 * 2. No migration drops, renames, or invalidates them via multiline/quoted/schema-qualified
 *    `DROP INDEX`, `ALTER INDEX`, `ALTER TABLE ... DROP CONSTRAINT`, or post-creation `DROP TABLE "payments"`.
 */
export function verifyMigrationSqlHistory(migrations) {
  const errors = [];
  const createdIndexes = new Set();
  const createdConstraints = new Set();

  const paymentsTableIdRegex = buildIdentifierRegex('payments');

  for (const migration of migrations) {
    const statements = splitSqlStatements(migration.sql);

    for (const stmt of statements) {
      for (const indexName of PROTECTED_INDEXES) {
        const idRegex = buildIdentifierRegex(indexName);
        if (!idRegex.test(stmt)) {
          continue;
        }

        if (/^CREATE\s+UNIQUE\s+INDEX\b/i.test(stmt) && paymentsTableIdRegex.test(stmt)) {
          createdIndexes.add(indexName);
          continue;
        }

        if (/^DROP\s+INDEX\b/i.test(stmt)) {
          errors.push(
            `Migration "${migration.name}" unlawfully drops protected index "${indexName}": ${stmt}`,
          );
          continue;
        }

        if (/^ALTER\s+INDEX\b/i.test(stmt)) {
          errors.push(
            `Migration "${migration.name}" unlawfully alters/renames protected index "${indexName}": ${stmt}`,
          );
        }
      }

      for (const constraintName of PROTECTED_CONSTRAINTS) {
        const idRegex = buildIdentifierRegex(constraintName);
        if (!idRegex.test(stmt)) {
          continue;
        }

        if (
          /^ALTER\s+TABLE\b/i.test(stmt) &&
          /\bADD\s+CONSTRAINT\b/i.test(stmt) &&
          /\bCHECK\s*\(/i.test(stmt)
        ) {
          createdConstraints.add(constraintName);
          continue;
        }

        if (/^ALTER\s+TABLE\b/i.test(stmt) && /\bDROP\s+CONSTRAINT\b/i.test(stmt)) {
          errors.push(
            `Migration "${migration.name}" unlawfully drops protected CHECK constraint "${constraintName}": ${stmt}`,
          );
        }
      }

      // Detect dropping or rebuilding the "payments" table after protected objects exist
      if (
        (createdIndexes.size > 0 || createdConstraints.size > 0) &&
        /^DROP\s+TABLE\b/i.test(stmt) &&
        paymentsTableIdRegex.test(stmt)
      ) {
        errors.push(
          `Migration "${migration.name}" drops table "payments" after protected payment constraints were created: ${stmt}`,
        );
      }
    }
  }

  for (const indexName of PROTECTED_INDEXES) {
    if (!createdIndexes.has(indexName)) {
      errors.push(
        `Protected partial unique index "${indexName}" was not created in any migration file.`,
      );
    }
  }

  for (const constraintName of PROTECTED_CONSTRAINTS) {
    if (!createdConstraints.has(constraintName)) {
      errors.push(
        `Protected CHECK constraint "${constraintName}" was not created in any migration file.`,
      );
    }
  }

  return {
    valid: errors.length === 0,
    errors,
  };
}

export function verifyMigrationsDirectory(
  migrationsDir = path.resolve(process.cwd(), 'prisma/migrations'),
) {
  if (!fs.existsSync(migrationsDir)) {
    throw new Error(`Migrations directory not found: ${migrationsDir}`);
  }

  const entries = fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort((a, b) => a.localeCompare(b));

  const migrations = [];
  for (const dirName of entries) {
    const sqlPath = path.join(migrationsDir, dirName, 'migration.sql');
    if (fs.existsSync(sqlPath)) {
      migrations.push({
        name: dirName,
        sql: fs.readFileSync(sqlPath, 'utf8'),
      });
    }
  }

  return verifyMigrationSqlHistory(migrations);
}

const isDirectExecution =
  process.argv[1] &&
  path.resolve(process.argv[1]) === path.resolve(fileURLToPath(import.meta.url));

if (isDirectExecution) {
  const result = verifyMigrationsDirectory();
  if (!result.valid) {
    console.error('Migration guard FAILED:');
    for (const err of result.errors) {
      console.error(`  - ${err}`);
    }
    process.exit(1);
  }
  console.log(
    `Migration guard passed: verified ${PROTECTED_INDEXES.join(', ')} and ${PROTECTED_CONSTRAINTS.join(', ')}.`,
  );
}
