ALTER TABLE "ScientificGroup"
ADD COLUMN "leaderStaffId" TEXT;

ALTER TABLE "ScientificGroupMinute"
ADD COLUMN "topics" TEXT,
ADD COLUMN "decisions" TEXT,
ADD COLUMN "followUpActions" TEXT,
ADD COLUMN "responsiblePerson" TEXT;

CREATE TABLE "ScientificGroupMember" (
    "id" TEXT NOT NULL,
    "groupId" TEXT NOT NULL,
    "studentId" TEXT,
    "staffId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ScientificGroupMember_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "ScientificGroupMember_exactly_one_member_check"
      CHECK (("studentId" IS NOT NULL AND "staffId" IS NULL) OR ("studentId" IS NULL AND "staffId" IS NOT NULL))
);

CREATE INDEX "ScientificGroup_leaderStaffId_idx" ON "ScientificGroup"("leaderStaffId");
CREATE UNIQUE INDEX "ScientificGroupMember_groupId_studentId_key" ON "ScientificGroupMember"("groupId", "studentId");
CREATE UNIQUE INDEX "ScientificGroupMember_groupId_staffId_key" ON "ScientificGroupMember"("groupId", "staffId");
CREATE INDEX "ScientificGroupMember_studentId_idx" ON "ScientificGroupMember"("studentId");
CREATE INDEX "ScientificGroupMember_staffId_idx" ON "ScientificGroupMember"("staffId");

ALTER TABLE "ScientificGroup"
ADD CONSTRAINT "ScientificGroup_leaderStaffId_fkey"
FOREIGN KEY ("leaderStaffId") REFERENCES "Staff"("id") ON DELETE SET NULL ON UPDATE CASCADE;

ALTER TABLE "ScientificGroupMember"
ADD CONSTRAINT "ScientificGroupMember_groupId_fkey"
FOREIGN KEY ("groupId") REFERENCES "ScientificGroup"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ScientificGroupMember"
ADD CONSTRAINT "ScientificGroupMember_studentId_fkey"
FOREIGN KEY ("studentId") REFERENCES "Student"("id") ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE "ScientificGroupMember"
ADD CONSTRAINT "ScientificGroupMember_staffId_fkey"
FOREIGN KEY ("staffId") REFERENCES "Staff"("id") ON DELETE CASCADE ON UPDATE CASCADE;
