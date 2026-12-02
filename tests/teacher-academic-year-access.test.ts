import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const academicYearRoute = readFileSync("src/app/api/academic-years/route.ts", "utf8");
const classesRoute = readFileSync("src/app/api/admin/classes/route.ts", "utf8");
const gradeOptionsRoute = readFileSync("src/app/api/admin/grade-entry/options/route.ts", "utf8");
const classesUi = readFileSync("src/components/admin/AdminClasses.tsx", "utf8");
const gradeWorkspace = readFileSync("src/components/admin/GradeEntryWorkspace.tsx", "utf8");

test("teachers may read academic years but cannot manage them", () => {
  assert.match(academicYearRoute, /requireRole\(\["SUPER_ADMIN", "SCHOOL_ADMIN", "TEACHER"\]\)/);
  assert.match(academicYearRoute, /session\.user\.role !== "TEACHER"/);
  assert.match(academicYearRoute, /await requirePermission\("academic_years\.manage"\)/);

  const postSection = academicYearRoute.slice(academicYearRoute.indexOf("export async function POST"));
  assert.match(postSection, /await requirePermission\("academic_years\.manage"\)/);
});

test("teacher class responses remain restricted to the authenticated teacher assignments", () => {
  assert.match(classesRoute, /getTeacherClassIds\(session\.user\.id, academicYearId\)/);
  assert.match(classesRoute, /id: \{ in: teacherClassIds \}/);
  assert.match(classesRoute, /where: teacherClassIds \? \{ teacherId: session\.user\.id \}/);
});

test("grade-entry options expose years independently but scope classes and subjects to the teacher", () => {
  assert.match(gradeOptionsRoute, /prisma\.academicYear\.findMany/);
  assert.match(gradeOptionsRoute, /teacherAssignments: \{ some: \{ teacherId: session\.user\.id \} \}/);
  assert.match(gradeOptionsRoute, /selectedClassAllowed/);
});

test("unassigned teachers receive an empty-state rather than an academic-year error", () => {
  assert.match(classesUi, /هنوز کلاسی به شما تخصیص داده نشده است/);
  assert.match(gradeWorkspace, /هنوز درس و معلمی برای این کلاس به شما تخصیص داده نشده است/);
});
