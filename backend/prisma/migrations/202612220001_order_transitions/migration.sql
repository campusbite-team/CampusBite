-- A status is reached at most once. Payment mutations can leave gaps in event versions.
CREATE UNIQUE INDEX "OrderEvent_orderId_status_key" ON "OrderEvent"("orderId", "status");
CREATE INDEX "OrderEvent_status_at_idx" ON "OrderEvent"("status", "at");

ALTER TABLE "OrderEvent" ADD CONSTRAINT "OrderEvent_rejection_reason" CHECK (
  ("status" = 'REJECTED' AND "reason" IS NOT NULL AND
    char_length("reason") BETWEEN 1 AND 200 AND "reason" ~ '[^[:space:]]')
  OR ("status" <> 'REJECTED' AND "reason" IS NULL)
);
