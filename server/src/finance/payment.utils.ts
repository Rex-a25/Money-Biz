import { BadRequestException } from '@nestjs/common';
import { PaymentMethod, Prisma } from '@prisma/client';
import { createHash } from 'node:crypto';

export const REQUIRED_REFERENCE_METHODS: ReadonlySet<PaymentMethod> = new Set([
  PaymentMethod.BANK_TRANSFER,
  PaymentMethod.POS,
  PaymentMethod.CARD,
  PaymentMethod.CHEQUE,
  PaymentMethod.ONLINE_GATEWAY,
]);

const DECIMAL_AMOUNT_REGEX = /^(?:0|[1-9]\d{0,11})(?:\.\d{1,2})?$/;
const ISO_DATE_ONLY_REGEX = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_DATETIME_REGEX =
  /^(\d{4})-(\d{2})-(\d{2})T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,9})?)?(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * Trims surrounding whitespace on optional text inputs and normalizes
 * empty or whitespace-only strings to null.
 */
export function normalizeOptionalString(
  val: string | null | undefined,
  fieldName = 'field',
  maxLength?: number,
): string | null {
  if (val === undefined || val === null) {
    return null;
  }
  if (typeof val !== 'string') {
    throw new BadRequestException(`${fieldName} must be a string`);
  }
  const trimmed = val.trim();
  if (trimmed.length === 0) {
    return null;
  }
  if (maxLength !== undefined && trimmed.length > maxLength) {
    throw new BadRequestException(
      `${fieldName} cannot exceed ${maxLength} characters`,
    );
  }
  return trimmed;
}

/**
 * Validates that a monetary amount is supplied as a strict decimal string
 * (never floating-point), positive (> 0), within Decimal(14, 2) bounds,
 * and returns a normalized Prisma.Decimal.
 */
export function parseAndValidateMonetaryAmount(rawAmount: unknown): Prisma.Decimal {
  if (typeof rawAmount !== 'string') {
    throw new BadRequestException(
      'Payment amount must be provided as a decimal string (e.g. "25000.00")',
    );
  }

  const trimmed = rawAmount.trim();
  if (!DECIMAL_AMOUNT_REGEX.test(trimmed)) {
    throw new BadRequestException(
      'Payment amount must be a valid positive decimal string with up to 12 integer digits and at most 2 decimal places',
    );
  }

  let decimal: Prisma.Decimal;
  try {
    decimal = new Prisma.Decimal(trimmed);
  } catch {
    throw new BadRequestException('Invalid monetary amount');
  }

  if (decimal.lessThanOrEqualTo(0)) {
    throw new BadRequestException('Payment amount must be strictly greater than zero');
  }

  return decimal.toDecimalPlaces(2, Prisma.Decimal.ROUND_HALF_UP);
}

/**
 * Enforces the Phase 2.1A payment-method reference policy:
 * - CASH: transactionReference is prohibited and normalized to null.
 * - BANK_TRANSFER, POS, CARD, CHEQUE, ONLINE_GATEWAY: mandatory non-empty reference.
 * - OTHER: optional reference (trimmed string or null).
 */
export function validateAndNormalizeTransactionReference(
  paymentMethod: PaymentMethod,
  rawReference?: string | null,
): string | null {
  const normalized = normalizeOptionalString(
    rawReference,
    'transactionReference',
    100,
  );

  if (paymentMethod === PaymentMethod.CASH) {
    if (normalized !== null) {
      throw new BadRequestException(
        'CASH payments must not include an external transactionReference. Record internal cash notes in the notes field.',
      );
    }
    return null;
  }

  if (REQUIRED_REFERENCE_METHODS.has(paymentMethod)) {
    if (normalized === null) {
      throw new BadRequestException(
        `Payment method "${paymentMethod}" requires a non-empty external transactionReference.`,
      );
    }
    return normalized;
  }

  if (paymentMethod === PaymentMethod.OTHER) {
    return normalized;
  }

  throw new BadRequestException(`Unsupported payment method: ${String(paymentMethod)}`);
}

/**
 * Validates an explicit paymentDate if supplied, rejecting invalid or calendar-overflow
 * dates (such as "2026-02-30") and normalizing valid dates to canonical UTC ISO-8601.
 * Returns `{ isoString: null, dateValue: null }` when paymentDate is omitted.
 */
export function normalizeExplicitPaymentDate(
  rawDate?: string | Date | null,
): { isoString: string | null; dateValue: Date | null } {
  if (rawDate === undefined || rawDate === null) {
    return { isoString: null, dateValue: null };
  }

  if (rawDate instanceof Date) {
    if (isNaN(rawDate.getTime())) {
      throw new BadRequestException('Invalid paymentDate: must be a valid ISO-8601 date.');
    }
    return { isoString: rawDate.toISOString(), dateValue: rawDate };
  }

  if (typeof rawDate !== 'string') {
    throw new BadRequestException(
      'Invalid paymentDate: must be a valid ISO-8601 date string.',
    );
  }

  const trimmed = rawDate.trim();
  if (trimmed.length === 0) {
    throw new BadRequestException(
      'Invalid paymentDate: empty string is not a valid ISO-8601 date.',
    );
  }

  const dateOnlyMatch = trimmed.match(ISO_DATE_ONLY_REGEX);
  const dateTimeMatch = trimmed.match(ISO_DATETIME_REGEX);

  if (!dateOnlyMatch && !dateTimeMatch) {
    throw new BadRequestException(
      'Invalid paymentDate: must be a valid ISO-8601 date or datetime string.',
    );
  }

  const [, yearStr, monthStr, dayStr] = (dateOnlyMatch || dateTimeMatch)!;
  const parsed = new Date(dateOnlyMatch ? `${trimmed}T00:00:00.000Z` : trimmed);
  if (isNaN(parsed.getTime())) {
    throw new BadRequestException(
      'Invalid paymentDate: must be a valid ISO-8601 date string.',
    );
  }

  // Guard against silent JS Date rollover on invalid calendar days (e.g. 2026-02-30)
  if (dateOnlyMatch) {
    if (
      parsed.getUTCFullYear() !== Number(yearStr) ||
      parsed.getUTCMonth() + 1 !== Number(monthStr) ||
      parsed.getUTCDate() !== Number(dayStr)
    ) {
      throw new BadRequestException(
        `Invalid paymentDate "${trimmed}": calendar date does not exist.`,
      );
    }
  } else {
    // Also check calendar day validity before timezone offset conversion
    const utcCheck = new Date(
      Date.UTC(Number(yearStr), Number(monthStr) - 1, Number(dayStr)),
    );
    if (
      utcCheck.getUTCFullYear() !== Number(yearStr) ||
      utcCheck.getUTCMonth() + 1 !== Number(monthStr) ||
      utcCheck.getUTCDate() !== Number(dayStr)
    ) {
      throw new BadRequestException(
        `Invalid paymentDate "${trimmed}": calendar date does not exist.`,
      );
    }
  }

  return {
    isoString: parsed.toISOString(),
    dateValue: parsed,
  };
}

export interface CanonicalPaymentFingerprintInput {
  invoiceId: string;
  amount: Prisma.Decimal;
  paymentMethod: PaymentMethod;
  transactionReference: string | null;
  explicitPaymentDateIso: string | null;
  payerName: string | null;
  payerPhone: string | null;
  notes: string | null;
}

/**
 * Computes the deterministic SHA-256 hex digest over all material normalized
 * payment request fields, distinguishing explicit client paymentDates from omitted defaults.
 */
export function computePaymentRequestHash(
  input: CanonicalPaymentFingerprintInput,
): string {
  const canonicalPayload = {
    invoiceId: input.invoiceId,
    amount: input.amount.toFixed(2),
    paymentMethod: input.paymentMethod,
    transactionReference: input.transactionReference,
    explicitPaymentDate: input.explicitPaymentDateIso,
    payerName: input.payerName,
    payerPhone: input.payerPhone,
    notes: input.notes,
  };

  return createHash('sha256')
    .update(JSON.stringify(canonicalPayload))
    .digest('hex');
}

/**
 * Resolves a valid IANA timezone from the school profile, falling back safely to UTC.
 */
export function resolveSchoolTimezone(timezone?: string | null): string {
  if (!timezone || typeof timezone !== 'string' || timezone.trim().length === 0) {
    return 'UTC';
  }
  const candidate = timezone.trim();
  try {
    new Intl.DateTimeFormat('en-US', { timeZone: candidate });
    return candidate;
  } catch {
    return 'UTC';
  }
}

/**
 * Extracts the 4-digit calendar year for a timestamp in the school's configured timezone.
 */
export function getCalendarYearInTimezone(
  timestamp: Date,
  timezone?: string | null,
): string {
  const safeTimezone = resolveSchoolTimezone(timezone);
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: safeTimezone,
    year: 'numeric',
  });
  return formatter.format(timestamp);
}

export type PaymentUniqueViolationKind =
  | 'IDEMPOTENCY'
  | 'TRANSACTION_REFERENCE'
  | 'RECEIPT_NUMBER'
  | 'UNKNOWN';

/**
 * Tolerant fallback classifier for Prisma P2002 unique-constraint errors across
 * column-array `meta.target`, constraint-name strings, driver-adapter metadata,
 * and raw error messages.
 */
export function classifyPaymentUniqueViolation(
  err: Prisma.PrismaClientKnownRequestError,
): PaymentUniqueViolationKind {
  const tokens: string[] = [];

  const target = err.meta?.target;
  if (Array.isArray(target)) {
    for (const item of target) {
      if (typeof item === 'string') {
        tokens.push(item);
      }
    }
  } else if (typeof target === 'string') {
    tokens.push(target);
  }

  if (typeof err.meta?.constraint === 'string') {
    tokens.push(err.meta.constraint);
  }

  if (typeof err.message === 'string') {
    tokens.push(err.message);
  }

  const combined = tokens.join(' ');

  if (
    combined.includes('idempotencyKey') ||
    combined.includes('payments_schoolId_idempotencyKey_key')
  ) {
    return 'IDEMPOTENCY';
  }

  if (
    combined.includes('transactionReference') ||
    combined.includes('idx_payments_school_method_reference')
  ) {
    return 'TRANSACTION_REFERENCE';
  }

  if (
    combined.includes('receiptNumber') ||
    combined.includes('payments_schoolId_receiptNumber_key')
  ) {
    return 'RECEIPT_NUMBER';
  }

  return 'UNKNOWN';
}
