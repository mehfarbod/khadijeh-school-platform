import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { optionalGpaSchema } from "../src/lib/validation/gpa";
import { outstandingStudentCreateSchema, outstandingStudentUpdateSchema } from "../src/lib/validation/outstanding-student";

const read = (path: string) => readFileSync(path, "utf8");
const base = { studentId: "student-id", academicYearId: "year-id", semester: "FIRST" as const };

test("GPA accepts English and Persian digits on the existing 0 to 20 scale", () => {
  assert.equal(optionalGpaSchema.parse("19.75"), "19.75");
  assert.equal(optionalGpaSchema.parse("۱۹٫۷۵"), "19.75");
  assert.equal(optionalGpaSchema.parse("۲۰"), "20");
  assert.equal(optionalGpaSchema.safeParse("20.001").success, false);
  assert.equal(optionalGpaSchema.safeParse("20.01").success, false);
  assert.equal(optionalGpaSchema.safeParse("-1").success, false);
});

test("outstanding student writes support GPA and legacy empty values", () => {
  assert.equal(outstandingStudentCreateSchema.parse({ ...base, gpa: "۱۸.۵" }).gpa, "18.5");
  assert.equal(outstandingStudentCreateSchema.parse({ ...base, gpa: "   " }).gpa, null);
  assert.equal(outstandingStudentCreateSchema.parse(base).gpa, undefined);
  assert.equal(outstandingStudentUpdateSchema.parse({ gpa: null }).gpa, null);
  assert.equal(outstandingStudentUpdateSchema.parse({ isPublished: true }).gpa, undefined);
});

test("GPA storage and displays preserve null records gracefully", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20261202150000_add_outstanding_student_gpa/migration.sql");
  const admin = read("src/components/admin/AdminOutstandingStudents.tsx");
  const publicPage = read("src/app/outstanding-students/page.tsx");
  const preview = read("src/components/sections/OutstandingStudentsPreview.tsx");
  assert.match(schema, /gpa\s+Decimal\?\s+@db\.Decimal\(5, 2\)/);
  assert.match(migration, /ADD COLUMN "gpa" DECIMAL\(5,2\)/);
  assert.doesNotMatch(migration, /DROP|TRUNCATE|DELETE FROM/i);
  assert.match(admin, /item\.gpa \?\? "—"/);
  assert.match(publicPage, /item\.gpa &&/);
  assert.match(preview, /record\.gpa &&/);
});

test("outstanding student APIs retain server-side management authorization", () => {
  for (const path of ["src/app/api/outstanding-students/route.ts", "src/app/api/outstanding-students/[id]/route.ts"]) {
    assert.match(read(path), /requirePermission\("top_students\.manage"\)/);
  }
});
