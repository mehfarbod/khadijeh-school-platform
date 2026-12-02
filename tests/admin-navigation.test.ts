import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import {
  canAccessAdminNavigation,
} from "../src/lib/admin-navigation";
import {
  resolveEffectivePermissionKeys,
} from "../src/lib/auth/authorization";
import {
  ROLE_DEFAULT_PERMISSION_KEYS,
} from "../src/lib/auth/permissions";

const read = (path: string) => readFileSync(path, "utf8");

test("explicit permission overrides win over inherited role permissions", () => {
  const effective = resolveEffectivePermissionKeys(
    ["videos.view", "grades.view"],
    [
      { key: "videos.view", allowed: false },
      { key: "news.view", allowed: true },
    ],
  );

  assert.deepEqual(new Set(effective), new Set(["grades.view", "news.view"]));
});

test("teacher navigation hides dashboard and includes assigned academic tools", () => {
  const permissions = ROLE_DEFAULT_PERMISSION_KEYS.TEACHER;

  assert.equal(canAccessAdminNavigation("/admin", "TEACHER", permissions), false);
  assert.equal(canAccessAdminNavigation("/admin/classes", "TEACHER", permissions), true);
  assert.equal(canAccessAdminNavigation("/admin/grades", "TEACHER", permissions), true);
  assert.equal(canAccessAdminNavigation("/admin/videos", "TEACHER", permissions), true);
  assert.equal(canAccessAdminNavigation("/admin/users", "TEACHER", permissions), false);
});

test("teacher panel exposes the public site, hides course navigation, and loads only assigned classes", () => {
  const layout = read("src/components/admin/AdminLayout.tsx");
  const overview = read("src/components/admin/AdminOverview.tsx");
  const classesRoute = read("src/app/api/admin/classes/route.ts");

  assert.match(layout, /teacherNavigationExclusions = new Set\(\[[\s\S]*?"\/admin\/courses"[\s\S]*?"\/admin\/registrations"/);
  assert.match(layout, /\(!isTeacher \|\| !teacherNavigationExclusions\.has\(item\.href\)\)/);
  assert.match(layout, /<Link href="\/"[\s\S]*?>مشاهده سایت/);
  assert.doesNotMatch(layout, /!isTeacher && <Link href="\/"/);

  assert.match(overview, /if \(!isLoading && isTeacher\) \{[\s\S]*?return <TeacherAssignedClasses \/>/);
  assert.match(overview, /fetch\("\/api\/admin\/classes\?activeOnly=true"/);
  assert.match(overview, /هنوز کلاسی به شما تخصیص داده نشده است/);
  assert.match(overview, /if \(isLoading \|\| isTeacher \|\| !canViewDashboard\) return/);

  assert.match(classesRoute, /getTeacherClassIds\(session\.user\.id, academicYearId\)/);
  assert.match(classesRoute, /id: \{ in: teacherClassIds \}/);
  assert.match(classesRoute, /where: teacherClassIds \? \{ teacherId: session\.user\.id \}/);
});

test("content manager sees content links but not school administration links", () => {
  const permissions = ROLE_DEFAULT_PERMISSION_KEYS.CONTENT_MANAGER;

  assert.equal(canAccessAdminNavigation("/admin", "CONTENT_MANAGER", permissions), false);
  assert.equal(canAccessAdminNavigation("/admin/news", "CONTENT_MANAGER", permissions), true);
  assert.equal(canAccessAdminNavigation("/admin/programs", "CONTENT_MANAGER", permissions), true);
  assert.equal(canAccessAdminNavigation("/admin/videos", "CONTENT_MANAGER", permissions), true);
  assert.equal(canAccessAdminNavigation("/admin/about", "CONTENT_MANAGER", permissions), true);
  assert.equal(canAccessAdminNavigation("/admin/students", "CONTENT_MANAGER", permissions), false);
  assert.equal(canAccessAdminNavigation("/admin/settings", "CONTENT_MANAGER", permissions), false);
});

test("staff with no effective permissions has no administrative navigation", () => {
  const permissions = ROLE_DEFAULT_PERMISSION_KEYS.STAFF;
  for (const href of [
    "/admin",
    "/admin/students",
    "/admin/classes",
    "/admin/news",
    "/admin/videos",
    "/admin/users",
  ]) {
    assert.equal(canAccessAdminNavigation(href, "STAFF", permissions), false, href);
  }
});

test("school admin retains the complete configured navigation", () => {
  const permissions = ROLE_DEFAULT_PERMISSION_KEYS.SCHOOL_ADMIN;
  for (const href of [
    "/admin",
    "/admin/students",
    "/admin/classes",
    "/admin/grades",
    "/admin/news",
    "/admin/videos",
    "/admin/setup",
    "/admin/users",
    "/admin/settings",
  ]) {
    assert.equal(canAccessAdminNavigation(href, "SCHOOL_ADMIN", permissions), true, href);
  }
});

test("dashboard requests are guarded by the effective users.view permission", () => {
  const layout = read("src/components/admin/AdminLayout.tsx");
  const overview = read("src/components/admin/AdminOverview.tsx");

  assert.match(layout, /if \(!canViewDashboard \|\| !canViewMessages\) return;/);
  assert.match(overview, /if \(isLoading \|\| isTeacher \|\| !canViewDashboard\) return;/);
  assert.match(overview, /if \(!isLoading && !canViewDashboard\)/);
});
