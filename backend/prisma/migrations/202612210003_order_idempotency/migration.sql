-- Previous receipts and seed orders predate client-generated keys.
ALTER TABLE "Order"
  ADD COLUMN "idempotencyKey" UUID,
  ADD COLUMN "requestHash" CHAR(64),
  ADD CONSTRAINT "Order_key_hash_pair" CHECK (
    ("idempotencyKey" IS NULL) = ("requestHash" IS NULL)
  );

CREATE UNIQUE INDEX "Order_studentId_idempotencyKey_key"
  ON "Order"("studentId", "idempotencyKey");
