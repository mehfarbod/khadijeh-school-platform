import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("grade and assessment APIs enforce effective view and manage permissions", () => {
  for (const path of [
    "src/app/api/admin/grades/route.ts",
    "src/app/api/admin/assessments/route.ts",
  ]) {
    const source = read(path);
    assert.match(source, /requirePermission\("grades\\.view"\)/);
    assert.match(source, /requirePermission\("grades\\.manage"\)/);
  }
});

test("teacher student listing uses an allowlisted response projection", () => {
  const source = read("src/app/api/students/route.ts");
  const teacherProjection = source.match(
    /session\.user\.role === "TEACHER"\s*\?\s*await prisma\.student\.findMany\([\s\S]*?\)\s*: await prisma\.student\.findMany/,
  );

  assert.ok(teacherProjection, "teacher query must use its own select projection");
  assert.match(teacherProjection[0], /select:\s*\{[\s\S]*?firstName:\s*true[\s\S]*?lastName:\s*true/);
  assert.doesNotMatch(teacherProjection[0], /nationalId|fatherMobile|motherMobile|address|fatherNationalId|motherNationalId/);
});

test("subject migration preserves duplicate legacy grades without linking conflicting rows", () => {
  const migration = read("prisma/migrations/20261129120000_add_subject_catalog/migration.sql");

  assert.match(migration, /COUNT\(\*\) OVER\s*\([\s\S]*?PARTITION BY grade\."studentId", class_subject\."id", grade\."term"/);
  assert.match(migration, /matchingGradeCount" = 1/);
  assert.match(migration, /Keep duplicate legacy grades unlinked rather than deleting or merging them/);
  assert.match(migration, /CREATE UNIQUE INDEX "StudentGrade_studentId_classSubjectId_term_key"/);
});

test("all upload endpoints use bounded multipart parsing", () => {
  for (const path of [
    "src/app/api/uploads/media/route.ts",
    "src/app/api/uploads/news/route.ts",
    "src/app/api/uploads/route.ts",
  ]) {
    const source = read(path);
    assert.match(source, /readFormDataWithinLimit\(request\)/, path);
    assert.doesNotMatch(source, /request\.formData\(\)/, path);
  }
});
