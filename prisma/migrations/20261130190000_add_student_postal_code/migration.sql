-- Add optional postal-code storage without changing existing records.
ALTER TABLE "Student" ADD COLUMN "postalCode" TEXT;
ALTER TABLE "AdmissionApplication" ADD COLUMN "postalCode" TEXT;
