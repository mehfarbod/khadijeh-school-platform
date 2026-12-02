-- Add optional staff birth dates without changing existing records.
ALTER TABLE "Staff" ADD COLUMN "birthDate" TIMESTAMP(3);

CREATE INDEX "Staff_birthDate_idx" ON "Staff"("birthDate");
