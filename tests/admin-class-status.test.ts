import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { ROLE_DEFAULT_PERMISSION_KEYS } from "../src/lib/auth/permissions";

const read = (path: string) => readFileSync(path, "utf8");

test("class status changes use the existing status-management permission", () => {
  const route = read("src/app/api/admin/classes/[id]/route.ts");

  assert.ok(ROLE_DEFAULT_PERMISSION_KEYS.SCHOOL_ADMIN.includes("students.manage_status"));
  assert.match(route, /parsed\.data\.isActive !== undefined/);
  assert.match(route, /requirePermission\("students\.manage_status"\)/);
  assert.match(route, /parsed\.data\.grade !== undefined \|\| parsed\.data\.name !== undefined/);
  assert.match(route, /requirePermission\("students\.edit"\)/);
});

test("class cards expose status and safely handle status updates", () => {
  const component = read("src/components/admin/AdminClasses.tsx");

  assert.match(component, /item\.isActive \? "فعال" : "غیرفعال"/);
  assert.match(component, /statusUpdatingIds/);
  assert.match(component, /title=\{`\$\{statusActionLabel\} کلاس`\}/);
  assert.match(component, /toast\.success\(nextStatus \? "کلاس فعال شد\." : "کلاس غیرفعال شد\."\)/);
  assert.match(component, /await loadClasses\(\)/);
  assert.match(component, /catch \(error\)/);
});
