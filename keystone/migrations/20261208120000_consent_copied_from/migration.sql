-- A student's copy of a consent protocol points at the protocol it was copied from.
ALTER TABLE "Consent" ADD COLUMN "copiedFrom" TEXT;

CREATE INDEX "Consent_copiedFrom_idx" ON "Consent"("copiedFrom");

ALTER TABLE "Consent" ADD CONSTRAINT "Consent_copiedFrom_fkey" FOREIGN KEY ("copiedFrom") REFERENCES "Consent"("id") ON DELETE SET NULL ON UPDATE CASCADE;
