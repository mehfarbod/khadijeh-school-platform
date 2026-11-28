import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("student profile is read-only in the UI and API", () => {
  const page = read("src/app/portal/profile/page.tsx");
  const route = read("src/app/api/student-portal/profile/route.ts");

  assert.doesNotMatch(page, /StudentProfileEditForm/);
  assert.match(page, /اطلاعات پروفایل فقط قابل مشاهده است/);
  assert.match(page, /برای درخواست اصلاح اطلاعات.*با مدرسه هماهنگ کنید/);
  assert.match(route, /requireStudent\(\)/);
  assert.match(route, /status: 403/);
  assert.doesNotMatch(route, /prisma\.student\.update/);
});

test("monthly evaluations reuse all existing student assessments", () => {
  const page = read("src/app/portal/grades/page.tsx");
  const route = read("src/app/api/admin/assessments/route.ts");

  assert.match(page, /ارزیابی‌های ماهانه/);
  assert.doesNotMatch(page, /ارزیابی‌های هفتگی/);
  assert.match(page, /assessment\.assessmentDate \?\? assessment\.createdAt/);
  assert.match(page, /fa-IR-u-ca-persian/);
  assert.match(page, /studentId: student\.id, academicYearId: selectedYear\.id/);
  const assessmentQueryStart = page.indexOf("prisma.studentAssessment.findMany");
  const assessmentQueryEnd = page.indexOf("orderBy:", assessmentQueryStart);
  const assessmentWhere = page.slice(assessmentQueryStart, assessmentQueryEnd);
  assert.doesNotMatch(assessmentWhere, /type:/);
  assert.match(route, /z\.literal\("ماهانه"\)\.default\("ماهانه"\)/);
  assert.match(route, /assessmentDate: z\.string\(\)\.datetime\(\)/);
});

test("student navigation consistently uses the educational report label", () => {
  for (const path of [
    "src/app/portal/page.tsx",
    "src/app/portal/review-items/page.tsx",
    "src/components/student/StudentPortalHeaderNavigation.tsx",
  ]) {
    const source = read(path);
    assert.match(source, /کارنمای تربیتی/, path);
    assert.doesNotMatch(source, /سوابق آموزشی و رفتاری/, path);
  }
});

test("each subject chart uses only dated assessments for that subject", () => {
  const page = read("src/app/portal/grades/page.tsx");
  const chart = read("src/components/student/SubjectGradeRow.tsx");

  assert.match(page, /item\.subject === subject && item\.assessmentDate/);
  assert.match(page, /progressPoints=\{row\.progressPoints\}/);
  assert.match(chart, /نمودار پیشرفت/);
  assert.match(chart, /points\.length < 2/);
  assert.match(chart, /حداقل دو ارزیابی تاریخ‌دار لازم است/);
  assert.match(chart, /point\.title/);
  assert.match(chart, /formatDate\(point\.date\)/);
});
