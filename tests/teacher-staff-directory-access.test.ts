import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

const classesUi = readFileSync("src/components/admin/AdminClasses.tsx", "utf8");
const staffRoute = readFileSync("src/app/api/staff/route.ts", "utf8");

test("teacher class dashboard waits for its own auth state and never requests the staff directory", () => {
  assert.match(classesUi, /isLoading: authLoading/);
  assert.match(classesUi, /if \(authLoading \|\| !user\) return/);
  assert.match(classesUi, /user\?\.role === "SUPER_ADMIN" \|\| user\?\.role === "SCHOOL_ADMIN"/);
  assert.match(classesUi, /user\.permissions\.includes\("staff\.view"\)/);
  assert.match(classesUi, /if \(canLoadStaffDirectory\) \{[\s\S]*fetch\("\/api\/staff\?activeOnly=true"\)/);
});

test("staff directory remains protected by the existing effective permission", () => {
  assert.match(staffRoute, /await requirePermission\("staff\.view"\)/);
  assert.doesNotMatch(staffRoute, /requireRole\(\[[^\]]*"TEACHER"/);
});

test("staff directory reports unauthenticated and unauthorized access accurately", () => {
  const getSection = staffRoute.slice(
    staffRoute.indexOf("export async function GET"),
    staffRoute.indexOf("export async function POST"),
  );
  assert.match(getSection, /message === "UNAUTHORIZED" \? 401/);
  assert.match(getSection, /message === "FORBIDDEN" \? 403/);
  assert.match(getSection, /status === 401/);
  assert.match(getSection, /status === 403/);
});

test("teacher class data still comes from the assignment-scoped classes API", () => {
  assert.match(classesUi, /fetch\(`\/api\/admin\/classes\?\$\{qs\}`\)/);
  assert.match(classesUi, /isTeacher \? "true" : "false"/);
});
