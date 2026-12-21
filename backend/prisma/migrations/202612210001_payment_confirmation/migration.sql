ALTER TABLE "Payment"
  ADD COLUMN "confirmedById" UUID,
  ADD COLUMN "confirmedAt" TIMESTAMPTZ(3),
  ADD CONSTRAINT "Payment_confirmedById_fkey" FOREIGN KEY ("confirmedById")
    REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  ADD CONSTRAINT "Payment_confirmation_pair" CHECK (("confirmedById" IS NULL) = ("confirmedAt" IS NULL));
