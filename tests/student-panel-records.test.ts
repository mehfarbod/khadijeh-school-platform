import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { studentReviewItemSchema } from "../src/lib/validation/student-review-item";

const read = (path: string) => readFileSync(path, "utf8");
const baseRecord = {
  studentId: "student-id",
  title: "سابقه دانش‌آموز",
  description: null,
  occurredAt: null,
  status: "OPEN" as const,
  isVisible: true,
};

test("student profile accepts all supported educational and behavioral record categories", () => {
  for (const type of ["ATTENDANCE", "ABSENCE", "LATE", "DISCIPLINE", "GENERAL"] as const) {
    assert.equal(studentReviewItemSchema.safeParse({ ...baseRecord, type }).success, true, type);
  }
  assert.equal(studentReviewItemSchema.safeParse({ ...baseRecord, type: "UNKNOWN" }).success, false);
});

test("educational and behavioral record title is optional and normalized safely", () => {
  for (const title of ["", "   ", null, undefined]) {
    const result = studentReviewItemSchema.safeParse({ ...baseRecord, type: "GENERAL", title });
    assert.equal(result.success, true, String(title));
    if (result.success) assert.equal(result.data.title, "");
  }

  const admin = read("src/components/admin/AdminStudentReviewItems.tsx");
  const portal = read("src/app/portal/review-items/page.tsx");
  assert.doesNotMatch(admin, /!form\.title\.trim\(\)/);
  assert.match(admin, /title: form\.title\.trim\(\) \|\| null/);
  assert.match(admin, /عنوان \(اختیاری\)/);
  assert.match(admin, /بدون عنوان/);
  assert.match(portal, /item\.title \|\| typeLabels/);
});

test("staff management routes retain role and permission enforcement", () => {
  for (const path of [
    "src/app/api/admin/student-review-items/route.ts",
    "src/app/api/admin/student-review-items/[id]/route.ts",
    "src/app/api/admin/student-review-items/selection/route.ts",
  ]) {
    const source = read(path);
    assert.match(source, /requireRole\(\["SUPER_ADMIN", "SCHOOL_ADMIN"\]\)/, path);
    assert.match(source, /requirePermission\("students\.edit"\)/, path);
  }
});

test("student portal records remain scoped to the authenticated student", () => {
  for (const path of [
    "src/app/api/student-portal/review-items/route.ts",
    "src/app/portal/review-items/page.tsx",
  ]) {
    const source = read(path);
    assert.match(source, /studentId: student\.id/, path);
    assert.match(source, /isVisible: true/, path);
  }

  assert.match(read("src/app/api/student-portal/review-items/route.ts"), /requireStudent\(\)/);
  assert.match(read("src/app/portal/review-items/page.tsx"), /getAuthenticatedStudent\(\)/);
  assert.match(read("src/app/portal/review-items/page.tsx"), /redirect\("\/portal\/login"\)/);
});

test("student history stays chronological and supports category filters", () => {
  const page = read("src/app/portal/review-items/page.tsx");

  assert.match(page, /orderBy:\s*\[\{ occurredAt: "desc" \}, \{ createdAt: "desc" \}\]/);
  assert.doesNotMatch(page, /priority\[first\.status\]/);
  assert.match(page, /first\.occurredAt \?\? first\.createdAt/);
  assert.match(page, /secondDate\.getTime\(\) - firstDate\.getTime\(\)/);
  assert.match(page, /selectedCategory\.types\.includes/);
  assert.match(page, /حضور و غیاب/);
  assert.match(page, /خط زمانی کارنمای تربیتی/);
});
