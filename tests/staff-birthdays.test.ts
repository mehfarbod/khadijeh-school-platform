import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import test from "node:test";

import { isBirthdayToday } from "../src/lib/birthday-date";
import { optionalJalaliBirthdaySchema } from "../src/lib/validation/student";

const read = (path: string) => readFileSync(path, "utf8");

test("staff birth date validation accepts empty and valid Jalali values", () => {
  assert.equal(optionalJalaliBirthdaySchema.parse(undefined), undefined);
  assert.equal(optionalJalaliBirthdaySchema.parse(null), null);
  assert.equal(optionalJalaliBirthdaySchema.parse("۱۳۷۰/۰۵/۱۲"), "1370/05/12");
  assert.equal(optionalJalaliBirthdaySchema.safeParse("۱۳۷۰/۱۳/۱۲").success, false);
});

test("birthday comparison uses the Tehran day without shifting stored UTC dates", () => {
  const birthday = new Date("2000-03-20T00:00:00.000Z");

  assert.equal(
    isBirthdayToday(birthday, new Date("2026-03-19T20:31:00.000Z")),
    true,
  );
  assert.equal(
    isBirthdayToday(birthday, new Date("2026-03-20T20:31:00.000Z")),
    false,
  );
  assert.equal(
    isBirthdayToday(
      new Date("2000-02-29T00:00:00.000Z"),
      new Date("2028-02-28T20:31:00.000Z"),
    ),
    true,
  );
  assert.equal(
    isBirthdayToday(
      new Date("2000-03-20T00:00:00.000Z"),
      new Date("2026-03-19T20:29:59.000Z"),
    ),
    false,
  );
});

test("staff birth date migration is nullable and additive", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20261130191500_add_staff_birth_date/migration.sql");

  assert.match(schema, /model Staff \{[\s\S]*?birthDate\s+DateTime\?/);
  assert.match(migration, /ALTER TABLE "Staff" ADD COLUMN "birthDate" TIMESTAMP\(3\)/);
  assert.doesNotMatch(migration, /DROP|DELETE|UPDATE|TRUNCATE|NOT NULL/i);
});

test("staff create and edit forms preserve optional Jalali birth dates", () => {
  const form = read("src/components/admin/AdminStaff.tsx");
  const collection = read("src/app/api/staff/route.ts");
  const member = read("src/app/api/staff/[id]/route.ts");

  assert.match(form, /birthDate: member\.birthDate \? gregorianToJalali\(member\.birthDate\) : ""/);
  assert.match(form, /<Label>تاریخ تولد<\/Label>/);
  assert.match(form, /placeholder="تاریخ تولد"/);
  assert.match(form, /birthDate: form\.birthDate\.trim\(\) \|\| null/);
  assert.match(collection, /birthDate: optionalJalaliBirthdaySchema/);
  assert.match(collection, /new Date\(jalaliToGregorian\(data\.birthDate\)\)/);
  assert.match(member, /birthDate !== undefined/);
  assert.match(member, /birthDate,/);
});

test("homepage keeps student birthdays and adds only active staff with minimal public data", () => {
  const page = read("src/app/page.tsx");
  const component = read("src/components/sections/Birthdays.tsx");

  assert.match(page, /prisma\.student\.findMany/);
  assert.match(page, /prisma\.staff\.findMany/);
  assert.match(page, /isActive: true,[\s\S]*?birthday: \{ not: null \}/);
  assert.match(page, /isActive: true,[\s\S]*?birthDate: \{ not: null \}/);
  assert.match(page, /select: \{[\s\S]*?id: true,[\s\S]*?firstName: true,[\s\S]*?lastName: true,[\s\S]*?birthDate: true/);
  assert.match(page, /type: "staff" as const/);
  assert.match(component, /student\.type === "staff"/);
  assert.match(component, /کادر مدرسه/);
  assert.match(component, /دانش‌آموز/);
  assert.match(component, /student\.type}-\$\{student\.id}-birthday/);
  assert.match(component, /timeZone: SCHOOL_TIME_ZONE/);
  assert.match(page, /where: \{ isVisible: true, studentId: null \}/);
});

test("public birthday API includes staff without private staff fields", () => {
  const api = read("src/app/api/birthdays/route.ts");
  const publicStaffProjection = api.slice(
    api.indexOf("prisma.staff.findMany"),
    api.indexOf("prisma.birthday.findMany"),
  );

  assert.match(publicStaffProjection, /isActive: true/);
  assert.match(publicStaffProjection, /id: true/);
  assert.match(publicStaffProjection, /firstName: true/);
  assert.match(publicStaffProjection, /lastName: true/);
  assert.match(publicStaffProjection, /birthDate: true/);
  assert.doesNotMatch(
    publicStaffProjection,
    /nationalId|phone|email|address|user|password|session/,
  );
  assert.match(api, /\.\.\.studentBirthdays,[\s\S]*?\.\.\.staffBirthdays,[\s\S]*?\.\.\.manualBirthdays/);
  assert.match(api, /where: activeOnly \? \{ isVisible: true, studentId: null \} : undefined/);
  assert.match(api, /type: "student" as const,[\s\S]*?firstName: student\.firstName,[\s\S]*?lastName: student\.lastName,[\s\S]*?grade:/);
  assert.match(api, /type: "staff" as const,[\s\S]*?firstName: member\.firstName,[\s\S]*?lastName: member\.lastName,[\s\S]*?grade:/);
});

test("custom school icons exist and are mapped to their intended public sections", () => {
  const avatar = read("src/components/ui/SchoolEntityAvatar.tsx");
  const teachers = read("src/components/sections/TeachersClient.tsx");
  const students = read("src/components/sections/StudentsClient.tsx");
  const graduates = read("src/components/sections/GraduatesPreview.tsx");
  const graduatesPage = read("src/app/graduates/page.tsx");
  const birthdays = read("src/components/sections/Birthdays.tsx");
  const adminStaff = read("src/components/admin/AdminStaff.tsx");
  const adminStudents = read("src/components/admin/AdminStudents.tsx");
  const adminGraduates = read("src/components/admin/AdminGraduates.tsx");
  const adminClasses = read("src/components/admin/AdminClasses.tsx");
  const adminScientificGroups = read("src/components/admin/AdminScientificGroups.tsx");

  for (const file of [
    "staff.jpg",
    "students.jpg",
    "graduates.jpg",
    "staff-birthday.jpg",
    "student-birthday.jpg",
  ]) {
    assert.equal(existsSync(`public/images/icons/${file}`), true, `${file} must exist`);
  }

  assert.match(avatar, /staff: "\/images\/icons\/staff\.jpg"/);
  assert.match(avatar, /student: "\/images\/icons\/students\.jpg"/);
  assert.match(avatar, /graduate: "\/images\/icons\/graduates\.jpg"/);
  assert.match(avatar, /"staff-birthday": "\/images\/icons\/staff-birthday\.jpg"/);
  assert.match(avatar, /"student-birthday": "\/images\/icons\/student-birthday\.jpg"/);
  assert.match(avatar, /rounded-full object-cover/);
  assert.match(teachers, /variant="staff"/);
  assert.match(students, /variant="student"/);
  assert.match(graduates, /variant="graduate"/);
  assert.match(graduatesPage, /variant="graduate"/);
  assert.match(birthdays, /student\.type === "staff" \? "staff-birthday" : "student-birthday"/);
  assert.match(adminStaff, /variant="staff"/);
  assert.match(adminStudents, /variant="student"/);
  assert.match(adminGraduates, /variant="graduate"/);
  assert.match(avatar, /variant === "staff"/);
  assert.match(avatar, /entityId === neutralStaffRecordId/);
  assert.match(avatar, /userId === neutralStaffUserId/);
  assert.match(adminStaff, /entityId=\{member\.id\}/);
  assert.match(adminClasses, /userId=\{a\.teacher\.id\}/);
  assert.match(adminScientificGroups, /entityId=\{person\.id\}/);
});
