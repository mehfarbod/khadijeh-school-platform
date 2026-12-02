import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { studentReviewItemWriteSchema } from "../src/lib/validation/student-review-item";
import { schoolGroupPublicationCreateSchema } from "../src/lib/validation/school-group-publication";

const read = (path: string) => readFileSync(path, "utf8");

test("subject creation and class assignment exist only on the subjects workspace", () => {
  const grades = read("src/components/admin/GradeEntryWorkspace.tsx");
  const subjects = read("src/components/admin/SubjectCatalogManager.tsx");
  const classes = read("src/components/admin/AdminClasses.tsx");

  assert.doesNotMatch(grades, /SubjectCatalogManager|canonical/);
  assert.match(grades, /ابتدا سال تحصیلی، سپس کلاس و درس را انتخاب کنید/);
  assert.match(subjects, /\/api\/admin\/subjects/);
  assert.match(subjects, /\/api\/admin\/class-subjects/);
  assert.match(classes, /مدیریت مدرسه ← دروس/);
});

test("attendance cannot be newly written while dated absences remain valid", () => {
  const base = { studentId: "student-id", title: "سابقه", description: null, occurredAt: null, status: "OPEN" as const, isVisible: true };
  assert.equal(studentReviewItemWriteSchema.safeParse({ ...base, type: "ATTENDANCE" }).success, false);
  assert.equal(studentReviewItemWriteSchema.safeParse({ ...base, type: "ABSENCE" }).success, false);
  assert.equal(studentReviewItemWriteSchema.safeParse({ ...base, type: "ABSENCE", occurredAt: new Date().toISOString() }).success, true);

  const admin = read("src/components/admin/AdminStudentReviewItems.tsx");
  assert.doesNotMatch(admin, /<option value="ATTENDANCE">/);
  assert.match(admin, /<option value="ABSENCE">غیبت<\/option>/);
  const homepage = read("src/components/sections/DailyAbsences.tsx");
  assert.match(homepage, /studentReviewItem\.findMany/);
  assert.match(homepage, /type: "ABSENCE"/);
  assert.match(homepage, /occurredAt: \{ gte: start, lt: end \}/);
});

test("homepage headings use the requested wording", () => {
  const announcements = read("src/components/sections/AnnouncementsPreview.tsx");
  const news = read("src/components/news/NewsList.tsx");
  assert.match(announcements, /رویدادهای پیش‌رو/);
  assert.doesNotMatch(announcements, />اطلاعیه‌های مهم</);
  assert.match(news, /آخرین اخبار و برنامه‌های مدرسه را از اینجا دنبال کنید/);
  assert.doesNotMatch(news, /آخرین اخبار، اطلاعیه‌ها و برنامه‌های مدرسه/);
});

test("school group publication schema is additive and requires a program relation", () => {
  const schema = read("prisma/schema.prisma");
  const migration = read("prisma/migrations/20261129202000_add_school_group_publications/migration.sql");
  assert.match(schema, /model SchoolGroupPublication \{/);
  assert.match(schema, /programId\s+String/);
  assert.match(schema, /program EducationalProgram @relation\(fields: \[programId\], references: \[id\], onDelete: Cascade\)/);
  assert.match(schema, /MINUTES[\s\S]*REPORT[\s\S]*INFORMATION/);
  assert.match(schema, /DRAFT[\s\S]*PUBLISHED/);
  assert.doesNotMatch(migration, /DROP (TABLE|COLUMN)|DELETE FROM/);
  assert.match(migration, /FOREIGN KEY \("programId"\) REFERENCES "EducationalProgram"/);
});

test("publication validation supports optional report fields and draft/published status", () => {
  const base = { programId: "program-id", title: "عنوان محتوا", content: "متن کامل محتوا", displayOrder: 0 };
  for (const type of ["MINUTES", "REPORT", "INFORMATION"] as const) {
    for (const status of ["DRAFT", "PUBLISHED"] as const) {
      assert.equal(schoolGroupPublicationCreateSchema.safeParse({ ...base, type, status }).success, true, `${type}-${status}`);
    }
  }
  assert.equal(schoolGroupPublicationCreateSchema.safeParse({ ...base, type: "OTHER", status: "PUBLISHED" }).success, false);
  assert.equal(schoolGroupPublicationCreateSchema.safeParse({ programId: "program-id" }).success, true);
  assert.equal(schoolGroupPublicationCreateSchema.safeParse({ programId: "program-id", title: "   ", content: "   ", topics: " ", decisions: " " }).success, true);
  assert.equal(schoolGroupPublicationCreateSchema.safeParse({ programId: "program-id", title: "عنوان" }).success, true);
  assert.equal(schoolGroupPublicationCreateSchema.safeParse({ programId: "program-id", heldOn: "2026-12-02T00:00:00.000Z" }).success, true);
  assert.equal(schoolGroupPublicationCreateSchema.safeParse({ programId: "program-id", imageUrls: ["/uploads/programs/report.webp"] }).success, true);
});

test("management is permission-protected and public rendering is published-only", () => {
  const collectionRoute = read("src/app/api/programs/publications/route.ts");
  const itemRoute = read("src/app/api/programs/publications/[id]/route.ts");
  const publicList = read("src/components/programs/SchoolGroupPublications.tsx");
  const admin = read("src/components/admin/SchoolGroupPublicationsManager.tsx");

  assert.match(collectionRoute, /requirePermission\("programs\.manage"\)/);
  assert.match(itemRoute, /requirePermission\("programs\.manage"\)/);
  assert.match(publicList, /status: "PUBLISHED"/);
  assert.match(publicList, /displayOrder: "asc"/);
  assert.match(publicList, /PAGE_SIZE = 10/);
  assert.match(admin, /همهٔ فیلدهای گزارش اختیاری هستند/);
  assert.match(admin, /\/api\/uploads/);
  assert.match(collectionRoute, /promotePendingImage/);
  assert.match(collectionRoute, /normalizeImageReference/);
  assert.match(itemRoute, /normalizeImageReference/);
  assert.doesNotMatch(admin, /\/api\/events/);
});
