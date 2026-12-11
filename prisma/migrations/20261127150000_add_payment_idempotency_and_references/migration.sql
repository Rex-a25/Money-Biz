-- AlterTable
ALTER TABLE "payments" ADD COLUMN     "idempotencyKey" VARCHAR(100),
ADD COLUMN     "requestHash" VARCHAR(64);

-- CreateIndex
CREATE UNIQUE INDEX "payments_schoolId_idempotencyKey_key" ON "payments"("schoolId", "idempotencyKey");

-- Enforce method-specific transactionReference presence, NULL policy, and non-whitespace content
ALTER TABLE "payments"
  ADD CONSTRAINT "chk_payments_reference_by_method"
  CHECK (
    (
      "paymentMethod" = 'CASH'
      AND "transactionReference" IS NULL
    )
    OR (
      "paymentMethod" IN ('BANK_TRANSFER', 'POS', 'CARD', 'CHEQUE', 'ONLINE_GATEWAY')
      AND "transactionReference" IS NOT NULL
      AND "transactionReference" !~ '^[[:space:]]*$'
    )
    OR (
      "paymentMethod" = 'OTHER'
      AND (
        "transactionReference" IS NULL
        OR "transactionReference" !~ '^[[:space:]]*$'
      )
    )
  );

-- Enforce method-scoped external transactionReference uniqueness across ALL payment statuses
CREATE UNIQUE INDEX "idx_payments_school_method_reference"
  ON "payments" ("schoolId", "paymentMethod", "transactionReference")
  WHERE "transactionReference" IS NOT NULL
    AND "paymentMethod" IN ('BANK_TRANSFER', 'POS', 'CARD', 'CHEQUE', 'ONLINE_GATEWAY', 'OTHER');
