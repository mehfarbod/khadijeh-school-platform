-- Add a canonical subject catalog without removing legacy subject text.
CREATE TABLE "Subject" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "normalizedName" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "Subject_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Subject_normalizedName_key" ON "Subject"("normalizedName");
CREATE INDEX "Subject_isActive_idx" ON "Subject"("isActive");
CREATE INDEX "Subject_name_idx" ON "Subject"("name");

CREATE TABLE "ClassSubject" (
    "id" TEXT NOT NULL,
    "classId" TEXT NOT NULL,
    "subjectId" TEXT NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "ClassSubject_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "ClassSubject_classId_subjectId_key" ON "ClassSubject"("classId", "subjectId");
CREATE INDEX "ClassSubject_classId_idx" ON "ClassSubject"("classId");
CREATE INDEX "ClassSubject_subjectId_idx" ON "ClassSubject"("subjectId");
CREATE INDEX "ClassSubject_isActive_idx" ON "ClassSubject"("isActive");

ALTER TABLE "ClassSubject" ADD CONSTRAINT "ClassSubject_classId_fkey"
    FOREIGN KEY ("classId") REFERENCES "Class"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClassSubject" ADD CONSTRAINT "ClassSubject_subjectId_fkey"
    FOREIGN KEY ("subjectId") REFERENCES "Subject"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "TeacherClassAssignment" ADD COLUMN "classSubjectId" TEXT;
ALTER TABLE "StudentGrade" ADD COLUMN "classSubjectId" TEXT;
ALTER TABLE "StudentAssessment" ADD COLUMN "classSubjectId" TEXT;

-- Preserve distinct trimmed legacy names exactly; no fuzzy or typo-based merging.
INSERT INTO "Subject" ("id", "name", "normalizedName", "isActive", "createdAt", "updatedAt")
SELECT 'subject_' || md5(names.name), names.name, names.name, true, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP
FROM (
    SELECT DISTINCT btrim("subject") AS name FROM "TeacherClassAssignment" WHERE "subject" IS NOT NULL AND btrim("subject") <> ''
    UNION
    SELECT DISTINCT btrim("subject") AS name FROM "StudentGrade" WHERE btrim("subject") <> ''
    UNION
    SELECT DISTINCT btrim("subject") AS name FROM "StudentAssessment" WHERE btrim("subject") <> ''
) AS names
ON CONFLICT ("normalizedName") DO NOTHING;

-- Existing teacher assignments identify their class directly.
INSERT INTO "ClassSubject" ("id", "classId", "subjectId", "isActive", "createdAt", "updatedAt")
SELECT
    'class_subject_' || md5(assignment."classId" || ':' || subject."id"),
    assignment."classId",
    subject."id",
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "TeacherClassAssignment" assignment
JOIN "Subject" subject ON subject."normalizedName" = btrim(assignment."subject")
WHERE assignment."subject" IS NOT NULL AND btrim(assignment."subject") <> ''
ON CONFLICT ("classId", "subjectId") DO NOTHING;

-- Grades and assessments can be linked only when the student's enrollment has a canonical class.
INSERT INTO "ClassSubject" ("id", "classId", "subjectId", "isActive", "createdAt", "updatedAt")
SELECT DISTINCT
    'class_subject_' || md5(enrollment."classId" || ':' || subject."id"),
    enrollment."classId",
    subject."id",
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "StudentGrade" grade
JOIN "StudentEnrollment" enrollment ON enrollment."studentId" = grade."studentId" AND enrollment."academicYearId" = grade."academicYearId"
JOIN "Subject" subject ON subject."normalizedName" = btrim(grade."subject")
WHERE enrollment."classId" IS NOT NULL
ON CONFLICT ("classId", "subjectId") DO NOTHING;

INSERT INTO "ClassSubject" ("id", "classId", "subjectId", "isActive", "createdAt", "updatedAt")
SELECT DISTINCT
    'class_subject_' || md5(enrollment."classId" || ':' || subject."id"),
    enrollment."classId",
    subject."id",
    true,
    CURRENT_TIMESTAMP,
    CURRENT_TIMESTAMP
FROM "StudentAssessment" assessment
JOIN "StudentEnrollment" enrollment ON enrollment."studentId" = assessment."studentId" AND enrollment."academicYearId" = assessment."academicYearId"
JOIN "Subject" subject ON subject."normalizedName" = btrim(assessment."subject")
WHERE enrollment."classId" IS NOT NULL
ON CONFLICT ("classId", "subjectId") DO NOTHING;

UPDATE "TeacherClassAssignment" assignment
SET "classSubjectId" = class_subject."id"
FROM "Subject" subject
JOIN "ClassSubject" class_subject ON class_subject."subjectId" = subject."id"
WHERE class_subject."classId" = assignment."classId"
  AND subject."normalizedName" = btrim(assignment."subject");

-- Keep duplicate legacy grades unlinked rather than deleting or merging them.
-- This prevents the new unique index from failing and preserves every historical score.
WITH grade_links AS (
    SELECT
        grade."id" AS "gradeId",
        class_subject."id" AS "classSubjectId",
        COUNT(*) OVER (
            PARTITION BY grade."studentId", class_subject."id", grade."term"
        ) AS "matchingGradeCount"
    FROM "StudentGrade" grade
    JOIN "StudentEnrollment" enrollment
      ON enrollment."studentId" = grade."studentId"
     AND enrollment."academicYearId" = grade."academicYearId"
    JOIN "Subject" subject
      ON subject."normalizedName" = btrim(grade."subject")
    JOIN "ClassSubject" class_subject
      ON class_subject."classId" = enrollment."classId"
     AND class_subject."subjectId" = subject."id"
    WHERE enrollment."classId" IS NOT NULL
)
UPDATE "StudentGrade" grade
SET "classSubjectId" = grade_links."classSubjectId"
FROM grade_links
WHERE grade."id" = grade_links."gradeId"
  AND grade_links."matchingGradeCount" = 1;

UPDATE "StudentAssessment" assessment
SET "classSubjectId" = class_subject."id"
FROM "StudentEnrollment" enrollment, "Subject" subject, "ClassSubject" class_subject
WHERE enrollment."studentId" = assessment."studentId"
  AND enrollment."academicYearId" = assessment."academicYearId"
  AND enrollment."classId" = class_subject."classId"
  AND subject."id" = class_subject."subjectId"
  AND subject."normalizedName" = btrim(assessment."subject");

CREATE INDEX "TeacherClassAssignment_classSubjectId_idx" ON "TeacherClassAssignment"("classSubjectId");
CREATE INDEX "StudentGrade_classSubjectId_idx" ON "StudentGrade"("classSubjectId");
CREATE UNIQUE INDEX "StudentGrade_studentId_classSubjectId_term_key" ON "StudentGrade"("studentId", "classSubjectId", "term");
CREATE INDEX "StudentAssessment_classSubjectId_idx" ON "StudentAssessment"("classSubjectId");

ALTER TABLE "TeacherClassAssignment" ADD CONSTRAINT "TeacherClassAssignment_classSubjectId_fkey"
    FOREIGN KEY ("classSubjectId") REFERENCES "ClassSubject"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StudentGrade" ADD CONSTRAINT "StudentGrade_classSubjectId_fkey"
    FOREIGN KEY ("classSubjectId") REFERENCES "ClassSubject"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "StudentAssessment" ADD CONSTRAINT "StudentAssessment_classSubjectId_fkey"
    FOREIGN KEY ("classSubjectId") REFERENCES "ClassSubject"("id") ON DELETE SET NULL ON UPDATE CASCADE;
