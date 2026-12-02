import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const read = (path: string) => readFileSync(path, "utf8");

test("setup dashboard reports required configuration areas and manual links", () => {
  const api = read("src/app/api/admin/setup-status/route.ts");
  const page = read("src/components/admin/AdminSetupDashboard.tsx");

  for (const model of [
    "academicYear", "class", "subject", "classSubject", "teacherClassAssignment",
    "student", "studentEnrollment", "staff",
  ]) {
    assert.match(api, new RegExp(`prisma\\.${model}\\.count`), model);
  }
  assert.match(api, /requireRole\(\["SUPER_ADMIN", "SCHOOL_ADMIN"\]\)/);
  assert.match(api, /class\.findMany\(\{[\s\S]*?where: \{ isActive: true, subjectAssignments:/);
  assert.match(api, /classSubject\.findMany\(\{[\s\S]*?class: \{ isActive: true \}[\s\S]*?subject: \{ isActive: true \}/);
  assert.match(api, /student\.findMany\(\{[\s\S]*?where: \{ isActive: true, enrollments:/);
  assert.match(api, /staff\.findMany\(\{[\s\S]*?where: \{ isActive: true, user: null \}/);
  assert.match(api, /missingDetails:/);
  assert.match(api, /className: assignment\.class\.name/);
  assert.match(api, /subjectName: assignment\.subject\.name/);
  assert.match(api, /academicYear: assignment\.class\.academicYear\.title/);
  assert.match(page, /formatPersianGrade\(item\.grade\)/);
  assert.match(page, /کلاس \$\{item\.className\}، درس \$\{item\.subjectName\}، سال تحصیلی \$\{item\.academicYear\}، معلم ندارد/);
  assert.match(page, /دانش‌آموز \$\{item\.firstName\} \$\{item\.lastName\}، ثبت‌نام تحصیلی ندارد/);
  assert.match(page, /عضو کادر \$\{item\.firstName\} \$\{item\.lastName\}، حساب ورود ندارد/);
  assert.doesNotMatch(page, /کلاس فعال بدون درس|درس فعالِ کلاس فعال بدون معلم|مورد پیکربندی ناقص/);
  assert.match(api, /classSubjectId: null/);
  assert.match(api, /reasons:/);
  for (const path of [
    "/admin/academic-years", "/admin/classes", "/admin/subjects",
    "/admin/students", "/admin/staff", "/admin/users",
  ]) {
    assert.match(page, new RegExp(path.split("/").join("\\/")), path);
  }
  assert.doesNotMatch(page, /CSV|Excel|type="file"|\/api\/admin\/import/);
});

test("manual student workflow validates setup, prevents duplicate national IDs, and supports deactivation", () => {
  const collection = read("src/app/api/students/route.ts");
  const member = read("src/app/api/students/[id]/route.ts");
  const form = read("src/components/admin/AdminStudents.tsx");

  assert.match(collection, /await requirePermission\("students\.create"\)/);
  assert.match(collection, /academicYearId: z\.string\(\)\.trim\(\)\.min/);
  assert.match(collection, /grade: gradeSchema/);
  assert.match(collection, /CLASS_MISMATCH/);
  assert.match(collection, /error\.code === "P2002"/);
  assert.match(collection, /studentAccount: \{ create: \{\} \}/);
  assert.match(member, /export async function PATCH/);
  assert.match(member, /export async function DELETE/);
  assert.match(member, /isActive: false/);
  assert.match(form, /method: editId \? "PATCH" : "POST"/);
});

test("manual academic setup uses canonical subjects and validated class assignments", () => {
  const subjects = read("src/app/api/admin/subjects/route.ts");
  const classSubjects = read("src/app/api/admin/class-subjects/route.ts");
  const assignments = read("src/app/api/admin/classes/[id]/assignments/route.ts");
  const subjectsWorkspace = read("src/components/admin/SubjectCatalogManager.tsx");

  assert.match(subjects, /requirePermission\("grades\.manage"\)/);
  assert.match(subjects, /normalizedName/);
  assert.match(classSubjects, /classId/);
  assert.match(classSubjects, /subjectId/);
  assert.match(assignments, /classSubjectId/);
  assert.match(assignments, /teacherId/);
  assert.match(subjectsWorkspace, /\/api\/admin\/subjects/);
  assert.match(subjectsWorkspace, /\/api\/admin\/class-subjects/);
});

test("manual staff workflow provisions secure independent accounts and supports activation changes", () => {
  const collection = read("src/app/api/staff/route.ts");
  const member = read("src/app/api/staff/[id]/route.ts");
  const form = read("src/components/admin/AdminStaff.tsx");

  assert.match(collection, /requirePermission\("staff\.create"\)/);
  assert.match(collection, /requirePermission\("users\.create"\)/);
  assert.match(collection, /iranianNationalIdSchema/);
  assert.match(collection, /validatePermanentAdminPassword/);
  assert.match(collection, /hashStudentPassword/);
  assert.match(collection, /mustChangePassword: true/);
  assert.match(collection, /role: data\.position === "معلم" \? "TEACHER" : "STAFF"/);
  assert.match(collection, /error\.code === "P2002"/);
  assert.match(member, /export async function PATCH/);
  assert.match(form, /isActive: !member\.isActive/);
  assert.match(form, /method: editId \? "PATCH" : "POST"/);
});
