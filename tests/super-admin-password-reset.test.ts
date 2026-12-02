import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { canResetAdminAccountPassword } from "../src/lib/auth/admin-account-policy";

const adminRoute = readFileSync(
  "src/app/api/admin/users/[id]/reset-password/route.ts",
  "utf8",
);
const studentRoute = readFileSync(
  "src/app/api/admin/students/[id]/reset-password/route.ts",
  "utf8",
);
const usersUi = readFileSync("src/components/admin/AdminUsers.tsx", "utf8");
const studentsUi = readFileSync("src/components/admin/AdminStudents.tsx", "utf8");

test("only SUPER_ADMIN may reset another administrative account", () => {
  assert.equal(canResetAdminAccountPassword("SUPER_ADMIN", "actor", "target"), true);
  assert.equal(canResetAdminAccountPassword("SUPER_ADMIN", "actor", "actor"), false);
  assert.equal(canResetAdminAccountPassword("SCHOOL_ADMIN", "actor", "target"), false);
  assert.equal(canResetAdminAccountPassword("TEACHER", "actor", "target"), false);
});

test("administrative password reset hashes the temporary password and invalidates sessions and recovery OTPs", () => {
  assert.match(adminRoute, /requireRole\(\["SUPER_ADMIN"\]\)/);
  assert.match(adminRoute, /newAdminPasswordSchema\.safeParse/);
  assert.match(adminRoute, /hashStudentPassword\(parsed\.data\.password\)/);
  assert.match(adminRoute, /mustChangePassword: true/);
  assert.match(adminRoute, /sessionVersion: \{ increment: 1 \}/);
  assert.match(adminRoute, /invalidateOutstandingAdminRecoveryOtps/);
  assert.doesNotMatch(adminRoute, /NextResponse\.json\([^)]*passwordHash/);
});

test("student password reset is SUPER_ADMIN-only and preserves the separate student account flow", () => {
  assert.match(studentRoute, /requireRole\(\["SUPER_ADMIN"\]\)/);
  assert.match(studentRoute, /temporaryStudentPasswordSchema\.safeParse/);
  assert.match(studentRoute, /password\.replace\(\/\\s\/g, ""\)\.length >= 8/);
  assert.match(studentRoute, /studentAccount\.upsert/);
  assert.match(studentRoute, /mustChangePassword: true/);
  assert.match(studentRoute, /sessionVersion: \{ increment: 1 \}/);
  assert.match(studentRoute, /studentOtp\.updateMany/);
  assert.doesNotMatch(studentRoute, /NextResponse\.json\([^)]*passwordHash/);
});

test("reset controls are only rendered for SUPER_ADMIN and never for the current admin account", () => {
  assert.match(usersUi, /data\?\.canResetPasswords && member\.user!\.id !== data\.currentUserId/);
  assert.match(usersUi, /api\/admin\/users\/\$\{passwordResetTarget\.id\}\/reset-password/);
  assert.match(studentsUi, /user\?\.role === "SUPER_ADMIN"/);
  assert.match(studentsUi, /api\/admin\/students\/\$\{passwordResetTarget\.id\}\/reset-password/);
});

test("existing login flows continue to enforce forced password change", () => {
  const adminLogin = readFileSync("src/app/api/admin-auth/login/route.ts", "utf8");
  const studentLogin = readFileSync("src/app/api/student-auth/login/route.ts", "utf8");
  const authGuard = readFileSync("src/components/RequireAuth.tsx", "utf8");

  assert.match(adminLogin, /mustChangePassword/);
  assert.match(studentLogin, /mustChangePassword/);
  assert.match(authGuard, /mustChangePassword/);
  assert.match(authGuard, /auth\/change-password/);
});
