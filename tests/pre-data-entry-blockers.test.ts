import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { iranianNationalIdSchema } from "../src/lib/validation/student";

const read = (path: string) => readFileSync(path, "utf8");

function validNationalId(prefix: string) {
  assert.match(prefix, /^\d{9}$/);
  const sum = [...prefix].reduce((total, digit, index) => total + Number(digit) * (10 - index), 0);
  const remainder = sum % 11;
  return `${prefix}${remainder < 2 ? remainder : 11 - remainder}`;
}

test("Iranian national ID validation checks presence, format, and checksum", () => {
  const valid = validNationalId("123456789");
  assert.equal(iranianNationalIdSchema.safeParse(valid).success, true);
  assert.equal(iranianNationalIdSchema.safeParse("").success, false);
  assert.equal(iranianNationalIdSchema.safeParse("1234567890").success, false);
  assert.equal(iranianNationalIdSchema.safeParse("1111111111").success, false);
});

test("public pre-registration requires national ID but never creates a final class enrollment", () => {
  const api = read("src/app/api/admission-applications/route.ts");
  const form = read("src/components/registration/RegistrationForm.tsx");

  assert.match(api, /nationalId: iranianNationalIdSchema/);
  assert.match(form, /isValidIranianNationalId/);
  assert.match(form, /کد ملی دانش‌آموز الزامی است/);
  assert.match(api, /prisma\.admissionApplication\.create/);
  assert.doesNotMatch(api, /prisma\.studentEnrollment\.create|enrollments:\s*\{\s*create/);
  assert.doesNotMatch(api, /classId/);
  assert.match(api, /academicYearId: academicYear\.id/);
});

test("public pre-registration rejects duplicate student IDs and same-year applications", () => {
  const api = read("src/app/api/admission-applications/route.ts");

  assert.match(api, /prisma\.student\.findUnique\([\s\S]*nationalId: data\.nationalId/);
  assert.match(api, /prisma\.admissionApplication\.findFirst/);
  assert.match(api, /nationalId: data\.nationalId/);
  assert.match(api, /academicYearId: academicYear\.id/);
  assert.match(api, /status: 409/);
});

test("manual admin creation requires a valid national ID and exact active class", () => {
  const api = read("src/app/api/students/route.ts");
  const form = read("src/components/admin/AdminStudents.tsx");

  assert.match(api, /nationalId: iranianNationalIdSchema/);
  assert.match(api, /classId: z\.string\(\)\.trim\(\)\.min\(1/);
  assert.match(api, /classRecord\.academicYearId !== data\.academicYearId/);
  assert.match(api, /classRecord\.grade !== data\.grade/);
  assert.match(api, /CLASS_INACTIVE/);
  assert.match(api, /error\.code === "P2002"/);
  assert.match(form, /iranianNationalIdSchema\.safeParse\(nationalId\)/);
  assert.match(form, /انتخاب کلاس برای ثبت دانش‌آموز الزامی است/);
});

test("public absence props contain only name and class while admin management remains intact", () => {
  const section = read("src/components/sections/DailyAbsences.tsx");
  const slider = read("src/components/sections/DailyAbsencesSlider.tsx");
  const adminCollection = read("src/app/api/absences/route.ts");
  const adminMember = read("src/app/api/absences/[id]/route.ts");

  assert.match(section, /dailyAbsence\.findMany/);
  assert.match(section, /studentReviewItem\.findMany/);
  assert.match(section, /firstName: true/);
  assert.match(section, /lastName: true/);
  assert.match(section, /className: true/);
  assert.match(section, /class: \{ select: \{ name: true \} \}/);
  assert.doesNotMatch(section, /nationalId|mobile|address|studentAccount|description|status: true/);
  assert.match(slider, /firstName: string/);
  assert.match(slider, /lastName: string/);
  assert.match(slider, /className: string/);
  assert.doesNotMatch(slider, /nationalId|mobile|address|studentAccount|description|dateKey|grade:/);
  assert.match(adminCollection, /export async function POST/);
  assert.match(adminMember, /export async function PATCH/);
  assert.match(adminMember, /export async function DELETE/);
});

test("both setup subject links use the canonical subject workspace", () => {
  const setup = read("src/components/admin/AdminSetupDashboard.tsx");
  const subjectLinks = setup.match(/href: "\/admin\/subjects"/g) ?? [];
  assert.equal(subjectLinks.length, 2);
});
