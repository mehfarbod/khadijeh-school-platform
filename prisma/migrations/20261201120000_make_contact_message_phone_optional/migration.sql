-- Allow public contact messages to omit a mobile number while preserving existing values.
ALTER TABLE "ContactMessage"
  ALTER COLUMN "phone" DROP NOT NULL;
