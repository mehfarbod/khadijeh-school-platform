import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

const schema = read("prisma/schema.prisma");
const migration = read("prisma/migrations/20261202120000_link_program_schedules_to_classes/migration.sql");
const weeklyRoute = read("src/app/api/programs/weekly/route.ts");
const examRoute = read("src/app/api/programs/exams/route.ts");
const optionsRoute = read("src/app/api/programs/options/route.ts");
const adminPage = read("src/app/admin/programs/page.tsx");
const publicPage = read("src/app/programs/[type]/page.tsx");

test("schedule entries link to classes without rewriting legacy rows", () => {
  assert.match(schema, /model WeeklyScheduleEntry[\s\S]*?classId\s+String\?/);
  assert.match(schema, /model ExamScheduleEntry[\s\S]*?classId\s+String\?/);
  assert.match(schema, /@relation\(fields: \[classId\], references: \[id\], onDelete: SetNull\)/);
  assert.match(migration, /ADD COLUMN "classId" TEXT/);
  assert.doesNotMatch(migration, /UPDATE "(?:Weekly|Exam)ScheduleEntry"/);
});

test("weekly schedule validates the selected class and academic year", () => {
  assert.match(weeklyRoute, /academicYearId: z\.string\(\)\.trim\(\)\.min/);
  assert.match(weeklyRoute, /classId: z\.string\(\)\.trim\(\)\.min/);
  assert.match(weeklyRoute, /selectedClass\.academicYearId !== entry\.academicYearId/);
  assert.match(weeklyRoute, /className: classesById\.get\(entry\.classId\)!\.name/);
});

test("exam schedule validates year, grade, and class together", () => {
  assert.match(examRoute, /grade: z\.enum\(\["10", "11", "12"\]/);
  assert.match(examRoute, /selectedClass\.academicYearId !== entry\.academicYearId/);
  assert.match(examRoute, /selectedClass\.grade !== entry\.grade/);
  assert.match(examRoute, /className: classesById\.get\(entry\.classId\)!\.name/);
});

test("schedule options are permission-protected and return only selection data", () => {
  assert.match(optionsRoute, /requirePermission\("programs\.manage"\)/);
  assert.match(optionsRoute, /select: \{ id: true, title: true, isCurrent: true \}/);
  assert.match(optionsRoute, /academicYearId: true/);
  assert.doesNotMatch(optionsRoute, /nationalId|mobile|address|passwordHash/);
});

test("exam class choices are filtered and reset when grade changes", () => {
  assert.match(adminPage, /item\.academicYearId === row\.academicYearId && item\.grade === row\.grade/);
  assert.match(adminPage, /grade:event\.target\.value,classId:"",className:""/);
  assert.match(adminPage, /academicYearId:event\.target\.value,classId:"",className:""/);
});

test("public pages use the linked class while retaining legacy display fallback", () => {
  assert.match(publicPage, /entry\.classId \?\? `legacy:\$\{entry\.className\}`/);
  assert.match(publicPage, /entry\.class\?\.name \?\? entry\.className \?\? "—"/);
});
