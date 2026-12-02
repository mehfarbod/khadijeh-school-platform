CREATE TYPE "SchoolGroupPublicationType" AS ENUM ('MINUTES', 'REPORT', 'INFORMATION');

CREATE TYPE "SchoolGroupPublicationStatus" AS ENUM ('DRAFT', 'PUBLISHED');

CREATE TABLE "SchoolGroupPublication" (
    "id" TEXT NOT NULL,
    "programId" TEXT NOT NULL,
    "type" "SchoolGroupPublicationType" NOT NULL,
    "title" TEXT NOT NULL,
    "heldOn" TIMESTAMP(3),
    "topics" TEXT,
    "decisions" TEXT,
    "content" TEXT NOT NULL,
    "status" "SchoolGroupPublicationStatus" NOT NULL DEFAULT 'DRAFT',
    "displayOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "SchoolGroupPublication_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "SchoolGroupPublication_programId_status_displayOrder_idx"
ON "SchoolGroupPublication"("programId", "status", "displayOrder");

CREATE INDEX "SchoolGroupPublication_heldOn_idx"
ON "SchoolGroupPublication"("heldOn");

CREATE INDEX "SchoolGroupPublication_createdAt_idx"
ON "SchoolGroupPublication"("createdAt");

ALTER TABLE "SchoolGroupPublication"
ADD CONSTRAINT "SchoolGroupPublication_programId_fkey"
FOREIGN KEY ("programId") REFERENCES "EducationalProgram"("id")
ON DELETE CASCADE ON UPDATE CASCADE;
