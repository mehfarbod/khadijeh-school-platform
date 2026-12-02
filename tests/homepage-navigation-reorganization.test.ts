import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("public header uses the approved direct links and grouped navigation", () => {
  const header = read("src/components/layout/Header.tsx");

  assert.match(header, /label="آموزش"/);
  assert.match(header, /label="گروه‌های دانش‌آموزی"/);
  assert.match(header, /label="اولیا"/);
  assert.match(header, /label="افتخارات"/);
  assert.match(header, /href="\/gallery"/);
  assert.match(header, /href: "\/videos"/);
  assert.doesNotMatch(header, /const videoLinks/);
  assert.doesNotMatch(header, /const galleryLinks/);
});

test("all five school sections are available through the shared programs workflow", () => {
  const header = read("src/components/layout/Header.tsx");
  const route = read("src/app/api/programs/route.ts");
  const adminPage = read("src/app/admin/programs/page.tsx");
  const publicPage = read("src/app/programs/[type]/page.tsx");
  for (const type of ["student-council", "islamic-association", "student-basij", "family-counseling", "parents-meetings"]) {
    assert.match(route, new RegExp(`"${type}"`));
    assert.match(adminPage, new RegExp(`groupType="${type}"`));
  }
  assert.match(header, /studentGroupLinks/);
  assert.match(header, /parentLinks/);
  assert.match(publicPage, /islamic-association/);
  assert.match(publicPage, /student-basij/);
});

test("admin sidebar keeps the requested groups and standalone subjects page", () => {
  const layout = read("src/components/admin/AdminLayout.tsx");

  for (const label of [
    "داشبورد",
    "مدیریت مدرسه",
    "آموزش",
    "ثبت‌نام و دوره‌ها",
    "محتوای مدرسه",
    "ارتباطات",
    "تنظیمات",
  ]) assert.match(layout, new RegExp(`label: "${label}"`));

  assert.match(layout, /href: "\/admin\/subjects"/);
  assert.match(layout, /href: "\/admin\/students\?status=inactive"/);
  assert.doesNotMatch(layout, /href: "\/admin\/absences"/);
});

test("homepage follows the approved order and excludes the event preview", () => {
  const page = read("src/app/page.tsx");
  const orderedSections = [
    "AnnouncementTicker",
    "Hero",
    "QuickAccess",
    "ScientificGroupsPreview",
    "AnnouncementsPreview",
    "CoursesCTA",
    "DailyAbsences",
    "GraduatesPreview",
    "OutstandingStudentsPreview",
    "TopStudents",
    "Birthdays",
    "LatestNews",
    "ContactSection",
    "ContactCTA",
  ];

  let cursor = -1;
  for (const section of orderedSections) {
    const next = page.indexOf(`<${section}`, cursor + 1);
    assert.ok(next > cursor, `${section} must appear in the approved order`);
    cursor = next;
  }
  assert.doesNotMatch(page, /<UpcomingEvents/);
  assert.match(page, /export const dynamic = "force-dynamic"/);
});

test("homepage visibility controls are additive and default to visible", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20261129190000_add_homepage_visibility_controls/migration.sql");
  const settings = read("src/components/admin/AdminSettings.tsx");

  for (const field of [
    "showScientificGroups",
    "showAnnouncements",
    "showCourses",
    "showGraduates",
    "showOutstandingStudents",
    "showContact",
  ]) {
    assert.match(schema, new RegExp(`${field}\\s+Boolean\\s+@default\\(true\\)`));
    assert.match(migration, new RegExp(`"${field}" BOOLEAN NOT NULL DEFAULT true`));
    assert.ok(settings.includes(`["${field}"`));
  }
});

test("student council content is managed through the existing programs model", () => {
  const route = read("src/app/api/programs/route.ts");
  const adminPage = read("src/app/admin/programs/page.tsx");
  const publicPage = read("src/app/programs/student-council/page.tsx");

  assert.match(route, /"student-council"/);
  assert.match(adminPage, /groupType="student-council"/);
  assert.match(publicPage, /educationalProgram\.findFirst/);
  assert.match(publicPage, /isActive: true/);
  assert.match(publicPage, /SchoolGroupPublications/);
  assert.match(publicPage, /export const dynamic = "force-dynamic"/);
});
