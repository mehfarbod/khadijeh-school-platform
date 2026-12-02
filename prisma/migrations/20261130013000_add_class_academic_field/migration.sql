-- Add the controlled high-school academic field catalog. The column remains
-- nullable so existing classes are preserved without assigning an arbitrary
-- field; application validation requires it for new and edited classes.
CREATE TYPE "AcademicField" AS ENUM ('MATHEMATICS', 'EXPERIMENTAL_SCIENCES', 'HUMANITIES');

ALTER TABLE "Class" ADD COLUMN "academicField" "AcademicField";

CREATE INDEX "Class_academicField_idx" ON "Class"("academicField");
