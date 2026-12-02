import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { optionalIranianPostalCodeSchema } from "../src/lib/validation/student";
import {
  isValidOptionalIranianPostalCode,
  normalizeIranianPostalCode,
} from "../src/lib/validation/postal-code";

const read = (path: string) => readFileSync(path, "utf8");

test("optional postal code accepts empty values and normalizes supported digits", () => {
  assert.equal(optionalIranianPostalCodeSchema.parse(undefined), undefined);
  assert.equal(optionalIranianPostalCodeSchema.parse(null), null);
  assert.equal(optionalIranianPostalCodeSchema.parse("   "), null);
  assert.equal(optionalIranianPostalCodeSchema.parse("0123456789"), "0123456789");
  assert.equal(optionalIranianPostalCodeSchema.parse("۰۱۲۳۴۵۶۷۸۹"), "0123456789");
  assert.equal(optionalIranianPostalCodeSchema.parse("٠١٢٣٤٥٦٧٨٩"), "0123456789");
  assert.equal(optionalIranianPostalCodeSchema.parse(" 0123456789 "), "0123456789");
  assert.equal(normalizeIranianPostalCode(" ۰۱۲۳۴۵۶۷۸۹ "), "0123456789");
  assert.equal(isValidOptionalIranianPostalCode(""), true);
});

test("postal code rejects invalid length, embedded whitespace and non-digits", () => {
  for (const value of ["123456789", "12345678901", "12345 6789", "12345-6789", "abcdefghij"]) {
    const result = optionalIranianPostalCodeSchema.safeParse(value);
    assert.equal(result.success, false, value);
    if (!result.success) {
      assert.equal(result.error.issues[0]?.message, "کد پستی باید دقیقاً ۱۰ رقم باشد.");
    }
  }
});

test("admin create and edit forms preserve and submit optional postal code", () => {
  const form = read("src/components/admin/AdminStudents.tsx");
  const collection = read("src/app/api/students/route.ts");
  const member = read("src/app/api/students/[id]/route.ts");

  assert.match(form, /postalCode: student\.postalCode \?\? ""/);
  assert.match(form, /placeholder="کد پستی ۱۰ رقمی"/);
  assert.match(form, /postalCode: postalCodeResult\.data \|\| null/);
  assert.match(collection, /postalCode: optionalIranianPostalCodeSchema/);
  assert.match(collection, /postalCode: data\.postalCode \|\| null/);
  assert.match(member, /data\.postalCode !== undefined/);
});

test("public pre-registration stores postal code only on the admission application", () => {
  const form = read("src/components/registration/RegistrationForm.tsx");
  const api = read("src/app/api/admission-applications/route.ts");

  assert.match(form, /label="کد پستی"/);
  assert.match(form, /postalCode: normalizeIranianPostalCode\(form\.postalCode\) \|\| null/);
  assert.match(api, /postalCode: optionalIranianPostalCodeSchema/);
  assert.match(api, /prisma\.admissionApplication\.create/);
  assert.doesNotMatch(api, /prisma\.student\.create/);
  assert.doesNotMatch(api, /prisma\.studentEnrollment\.create/);
});

test("admission approval transfers postal code without updating an existing student", () => {
  const approval = read("src/app/api/admission-applications/[id]/route.ts");

  assert.match(approval, /postalCode: application\.postalCode \|\| null/);
  assert.match(approval, /if \(existingStudent\) \{[\s\S]*?STUDENT_ALREADY_EXISTS/);
  assert.match(approval, /tx\.student\.create/);
  assert.doesNotMatch(approval, /tx\.student\.update/);
});

test("migration is additive and leaves existing postal codes null", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20261130190000_add_student_postal_code/migration.sql");

  assert.match(schema, /model Student \{[\s\S]*?postalCode\s+String\?/);
  assert.match(schema, /model AdmissionApplication \{[\s\S]*?postalCode\s+String\?/);
  assert.match(migration, /ALTER TABLE "Student" ADD COLUMN "postalCode" TEXT/);
  assert.match(migration, /ALTER TABLE "AdmissionApplication" ADD COLUMN "postalCode" TEXT/);
  assert.doesNotMatch(migration, /DROP|DELETE|UPDATE|TRUNCATE|NOT NULL/i);
});
