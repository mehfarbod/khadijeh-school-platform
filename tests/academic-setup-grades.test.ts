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
  assert.match(context, /classId: options\.classId/);
  assert.match(context, /prisma\.teacherClassAssignment\.findFirst/);
  assert.match(context, /classSubjectId: classSubject\.id/);
  assert.match(context, /TEACHER_SUBJECT_FORBIDDEN/);
  assert.match(context, /subject: \{ isActive: true \}/);
});

test("grade-entry options scope students and teachers to the selected class", () => {
  const source = read("src/app/api/admin/grade-entry/options/route.ts");
  assert.match(source, /enrollments: \{ some: \{ academicYearId, classId \} \}/);
  assert.match(source, /teacherAssignments: \{ some: \{ teacherId: session\.user\.id \} \}/);
  assert.match(source, /isActive: true/);
});

test("grade-entry selector exposes only subjects assigned to the selected class", () => {
  const options = read("src/app/api/admin/grade-entry/options/route.ts");
  const workspace = read("src/components/admin/GradeEntryWorkspace.tsx");

  assert.match(options, /selectedClassAllowed = classId && classes\.some/);
  assert.match(options, /prisma\.classSubject\.findMany\(\{\s*where: \{\s*classId,/);
  assert.match(options, /subject: \{ isActive: true \}/);
  assert.match(options, /: \[\];/);
  assert.match(workspace, /setClassSubjectId\(""\); setStudentId\(""\)/);
  assert.match(workspace, /classSubjects: \[\], students: \[\]/);
  assert.match(workspace, /disabled=\{!classId \|\| options\.classSubjects\.length === 0\}/);
  assert.match(workspace, /برای این کلاس هنوز درسی تخصیص داده نشده است/);
});

test("grade and assessment submissions enforce class, year, subject, and teacher assignment", () => {
  const context = read("src/lib/academic/grade-entry.ts");
  const workspace = read("src/components/admin/GradeEntryWorkspace.tsx");

  for (const path of ["src/app/api/admin/grades/route.ts", "src/app/api/admin/assessments/route.ts"]) {
    const source = read(path);
    assert.match(source, /classId: z\.string\(\)\.min\(1\)/, path);
    assert.match(source, /classId: data\.classId/, path);
    assert.match(source, /TEACHER_SUBJECT_FORBIDDEN/, path);
    assert.match(source, /status: 403/, path);
  }

  assert.match(context, /classId: options\.classId/);
  assert.match(context, /academicYearId: options\.academicYearId/);
  assert.match(context, /studentId: options\.studentId/);
  assert.match(context, /teacherId: options\.teacherId/);
  assert.match(context, /classSubjectId: classSubject\.id/);
  assert.match(workspace, /academicYearId: yearId, classId, classSubjectId/);
});

test("teacher student listings expose only the minimum student identity fields", () => {
  const source = read("src/app/api/students/route.ts");
  const teacherProjectionStart = source.indexOf('if (session.user.role === "TEACHER")');
  const teacherProjectionEnd = source.indexOf("return NextResponse.json(students);", teacherProjectionStart);
  const teacherProjection = source.slice(teacherProjectionStart, teacherProjectionEnd);

  assert.match(teacherProjection, /id: true/);
  assert.match(teacherProjection, /firstName: true/);
  assert.match(teacherProjection, /lastName: true/);
  assert.match(teacherProjection, /enrollments:/);
  assert.doesNotMatch(teacherProjection, /nationalId|mobile|father|mother|address|birthday/);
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
