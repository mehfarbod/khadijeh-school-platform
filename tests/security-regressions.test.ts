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
    assert.match(source, /requirePermission\("grades\.view"\)/);
    assert.match(source, /requirePermission\("grades\.manage"\)/);
  }
});

test("teacher student listing uses an allowlisted response projection", () => {
  const source = read("src/app/api/students/route.ts");
  const projectionStart = source.indexOf('if (session.user.role === "TEACHER")');
  const projectionEnd = source.indexOf("return NextResponse.json(students);", projectionStart);
  const teacherProjection = source.slice(projectionStart, projectionEnd);

  assert.notEqual(projectionStart, -1, "teacher query must use its own select projection");
  assert.notEqual(projectionEnd, -1, "teacher query must return before the admin query");
  assert.match(teacherProjection, /select:\s*\{[\s\S]*?firstName:\s*true[\s\S]*?lastName:\s*true/);
  assert.match(teacherProjection, /enrollments:\s*\{[\s\S]*?select:\s*\{/);
  assert.match(teacherProjection, /academicYear:\s*\{\s*select:/);
  assert.match(teacherProjection, /class:\s*\{\s*select:/);
  const projectionCode = teacherProjection.replace(/\/\/.*$/gm, "");
  assert.doesNotMatch(projectionCode, /nationalId|fatherMobile|motherMobile|address|fatherNationalId|motherNationalId|\binclude\b/);
  assert.match(source, /await requirePermission\("students\.view"\)/);
});

test("teacher grade-entry options honor the effective grades.view permission", () => {
  const source = read("src/app/api/admin/grade-entry/options/route.ts");
  assert.match(source, /await requirePermission\("grades\.view"\)/);
  assert.doesNotMatch(source, /role !== "TEACHER"\) await requirePermission/);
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
