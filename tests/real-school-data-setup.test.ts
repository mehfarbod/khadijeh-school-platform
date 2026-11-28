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
  assert.match(api, /classSubjectId: null/);
  assert.match(api, /reasons:/);
  for (const path of [
    "/admin/academic-years", "/admin/classes", "/admin/grades",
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
  const workspace = read("src/components/admin/GradeEntryWorkspace.tsx");

  assert.match(subjects, /requirePermission\("grades\.manage"\)/);
  assert.match(subjects, /normalizedName/);
  assert.match(classSubjects, /classId/);
  assert.match(classSubjects, /subjectId/);
  assert.match(assignments, /classSubjectId/);
  assert.match(assignments, /teacherId/);
  assert.match(workspace, /\/api\/admin\/subjects/);
  assert.match(workspace, /\/api\/admin\/class-subjects/);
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
