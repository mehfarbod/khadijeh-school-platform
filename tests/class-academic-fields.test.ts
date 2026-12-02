import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  ACADEMIC_FIELD_OPTIONS,
  ACADEMIC_FIELD_VALUES,
  isAcademicField,
} from "../src/lib/academic-fields";

const read = (path: string) => readFileSync(path, "utf8");

test("the academic field catalog contains exactly the three approved fields", () => {
  assert.deepEqual(ACADEMIC_FIELD_VALUES, [
    "MATHEMATICS",
    "EXPERIMENTAL_SCIENCES",
    "HUMANITIES",
  ]);
  assert.deepEqual(ACADEMIC_FIELD_OPTIONS.map((item) => item.label), ["ریاضی", "تجربی", "انسانی"]);
  assert.equal(isAcademicField("MATHEMATICS"), true);
  assert.equal(isAcademicField("EXPERIMENTAL_SCIENCES"), true);
  assert.equal(isAcademicField("HUMANITIES"), true);
  assert.equal(isAcademicField("TECHNICAL"), false);
});

test("the additive migration preserves legacy classes without guessing a field", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20261130013000_add_class_academic_field/migration.sql");

  assert.match(schema, /enum AcademicField \{[\s\S]*MATHEMATICS[\s\S]*EXPERIMENTAL_SCIENCES[\s\S]*HUMANITIES[\s\S]*\}/);
  assert.match(schema, /academicField\s+AcademicField\?/);
  assert.match(migration, /ADD COLUMN "academicField" "AcademicField"/);
  assert.doesNotMatch(migration, /DEFAULT|UPDATE "Class"|DELETE FROM|DROP (TABLE|COLUMN)/);
});

test("class create and edit accept only a required controlled academic field", () => {
  const collection = read("src/app/api/admin/classes/route.ts");
  const member = read("src/app/api/admin/classes/[id]/route.ts");
  const form = read("src/components/admin/AdminClasses.tsx");

  assert.match(collection, /academicField: z\.enum\(ACADEMIC_FIELD_VALUES/);
  assert.match(collection, /academicField: data\.academicField/);
  assert.match(member, /academicField: z\.enum\(ACADEMIC_FIELD_VALUES/);
  assert.match(member, /تعیین رشته تحصیلی برای کلاس‌های دبیرستان الزامی است/);
  assert.match(form, /رشته تحصیلی/);
  assert.match(form, /ACADEMIC_FIELD_OPTIONS\.map/);
});

test("multiple classes may share a year, grade, and field when their names differ", () => {
  const schema = read("prisma/schema.prisma");
  assert.match(schema, /@@unique\(\[academicYearId, grade, name\]\)/);
  assert.doesNotMatch(schema, /@@unique\(\[academicYearId, grade, academicField\]\)/);
});

test("manual student enrollment validates and derives academic data from the selected class", () => {
  const collection = read("src/app/api/students/route.ts");
  const member = read("src/app/api/students/[id]/route.ts");

  for (const source of [collection, member]) {
    assert.match(source, /academicField: true/);
    assert.match(source, /CLASS_ACADEMIC_FIELD_REQUIRED/);
    assert.match(source, /classRecord\.academicYearId !==/);
    assert.match(source, /classRecord\.grade !==/);
  }
  assert.match(collection, /grade: enrollmentClass\.grade/);
  assert.match(collection, /className: enrollmentClass\.name/);
  assert.match(collection, /classId: enrollmentClass\.id/);
  assert.match(member, /grade: classRecord\.grade/);
  assert.match(member, /className: classRecord\.name/);
});

test("public pre-registration remains independent of final class and academic field", () => {
  const api = read("src/app/api/admission-applications/route.ts");
  assert.match(api, /prisma\.admissionApplication\.create/);
  assert.doesNotMatch(api, /academicField|classId/);
});

test("subject and teacher assignments remain class-based and require a completed class field", () => {
  const subjects = read("src/app/api/admin/class-subjects/route.ts");
  const teachers = read("src/app/api/admin/classes/[id]/assignments/route.ts");

  assert.match(subjects, /classId_subjectId/);
  assert.match(subjects, /academicField: \{ not: null \}/);
  assert.match(teachers, /classSubjectId/);
  assert.match(teachers, /classRecord\.academicField/);
});
