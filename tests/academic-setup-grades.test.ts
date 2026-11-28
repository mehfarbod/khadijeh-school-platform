import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("subject catalog migration is additive and preserves legacy text", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20261129120000_add_subject_catalog/migration.sql");
  assert.match(schema, /model Subject \{/);
  assert.match(schema, /model ClassSubject \{/);
  assert.match(schema, /classSubjectId String\?/);
  assert.match(migration, /ADD COLUMN "classSubjectId" TEXT/);
  assert.doesNotMatch(migration, /DROP (TABLE|COLUMN)/);
  assert.doesNotMatch(migration, /DELETE FROM/);
  assert.match(migration, /btrim\("subject"\)/);
});

test("new grade and assessment writes require canonical class subjects", () => {
  for (const path of ["src/app/api/admin/grades/route.ts", "src/app/api/admin/assessments/route.ts"]) {
    const source = read(path);
    assert.match(source, /classSubjectId: z\.string\(\)\.min\(1\)/, path);
    assert.match(source, /resolveGradeEntryContext/, path);
    assert.doesNotMatch(source, /subject: z\.string\(\)\.trim\(\)\.min/, path);
  }
  const context = read("src/lib/academic/grade-entry.ts");
  assert.match(context, /enrollments: \{\s*some:/);
  assert.match(context, /teacherAssignments: \{ some: \{ teacherId:/);
  assert.match(context, /subject: \{ isActive: true \}/);
});

test("grade-entry options scope students and teachers to the selected class", () => {
  const source = read("src/app/api/admin/grade-entry/options/route.ts");
  assert.match(source, /enrollments: \{ some: \{ academicYearId, classId \} \}/);
  assert.match(source, /teacherAssignments: \{ some: \{ teacherId: session\.user\.id \} \}/);
  assert.match(source, /isActive: true/);
});

test("teacher grade access requires an explicit canonical or legacy subject", () => {
  const access = read("src/lib/auth/teacher-access.ts");
  const grades = read("src/app/api/admin/grades/route.ts");
  const assessments = read("src/app/api/admin/assessments/route.ts");

  assert.match(access, /getTeacherSubjectScopes/);
  assert.match(access, /classSubject\?\.subject\.name\.trim\(\)/);
  assert.doesNotMatch(access, /\{ subject: null \}/);
  assert.match(grades, /getTeacherSubjectScopes/);
  assert.match(assessments, /getTeacherSubjectScopes/);
  assert.match(grades, /subject: assignment\.subject/);
  assert.match(assessments, /subject: assignment\.subject/);
});

test("class APIs reuse the controlled school grade validation", () => {
  assert.match(read("src/app/api/admin/classes/route.ts"), /grade: gradeSchema/);
  assert.match(read("src/app/api/admin/classes/[id]/route.ts"), /grade: gradeSchema\.optional\(\)/);
});

test("student charts use genuine dated assessments and keep subjects separate", () => {
  const page = read("src/app/portal/grades/page.tsx");
  const overall = read("src/components/student/OverallGradeProgressChart.tsx");
  assert.match(page, /assessments\.filter\(\(item\) => item\.assessmentDate\)/);
  assert.match(overall, /همه درس‌ها/);
  assert.match(overall, /visible\.filter\(\(point\) => point\.subject === item\)/);
  assert.match(overall, /group\.points\.length > 1/);
  assert.doesNotMatch(overall, /average|میانگین/i);
});

test("conduct filters map attendance and absence into one visible category", () => {
  const page = read("src/app/portal/review-items/page.tsx");
  assert.match(page, /label: "حضور و غیاب", types: \["ATTENDANCE", "ABSENCE"\]/);
  assert.match(page, /label: "تأخیر", types: \["LATE"\]/);
  assert.match(page, /label: "انضباط", types: \["DISCIPLINE"\]/);
  assert.match(page, /label: "ارزیابی عمومی", types: \["GENERAL"\]/);
});
