import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { canAccessAdminNavigation } from "../src/lib/admin-navigation";
import {
  MESSAGE_DEPARTMENT_PERMISSION_KEYS,
  resolveMessageDepartmentAccess,
} from "../src/lib/auth/message-permissions";
import { PERMISSIONS } from "../src/lib/auth/permissions";
import { formatStaffPosition } from "../src/lib/staff-position-labels";

const read = (path: string) => readFileSync(path, "utf8");

test("each message destination permission grants only its matching department", () => {
  for (const [department, permission] of Object.entries(
    MESSAGE_DEPARTMENT_PERMISSION_KEYS,
  )) {
    const access = resolveMessageDepartmentAccess([permission], "SCHOOL_ADMIN");
    assert.deepEqual(access.departments, [department]);
    assert.equal(access.unrestricted, false);
    assert.equal(
      canAccessAdminNavigation("/admin/messages", "SCHOOL_ADMIN", [permission]),
      true,
    );
  }

  const denied = resolveMessageDepartmentAccess([], "SCHOOL_ADMIN");
  assert.deepEqual(denied.departments, []);
  assert.equal(
    canAccessAdminNavigation("/admin/messages", "SCHOOL_ADMIN", []),
    false,
  );
});

test("multiple destination permissions combine and SUPER_ADMIN remains unrestricted", () => {
  const combined = resolveMessageDepartmentAccess(
    ["messages.management.view", "messages.education.view"],
    "CONTENT_MANAGER",
  );
  assert.deepEqual(combined.departments, ["management", "education"]);

  const allDestinations = resolveMessageDepartmentAccess(
    Object.values(MESSAGE_DEPARTMENT_PERMISSION_KEYS),
    "SCHOOL_ADMIN",
  );
  assert.deepEqual(allDestinations.departments, [
    "management",
    "deputy",
    "education",
  ]);
  assert.equal(allDestinations.unrestricted, false);

  const superAdmin = resolveMessageDepartmentAccess([], "SUPER_ADMIN");
  assert.deepEqual(superAdmin.departments, ["management", "deputy", "education"]);
  assert.equal(superAdmin.unrestricted, true);
});

test("permission catalog contains the three exact Persian destination permissions", () => {
  const expected = new Map([
    ["messages.management.view", "دسترسی به پیام‌های مدیریت"],
    ["messages.deputy.view", "دسترسی به پیام‌های معاونت"],
    ["messages.education.view", "دسترسی به پیام‌های کادر آموزشی"],
  ]);

  for (const [key, name] of expected) {
    assert.equal(PERMISSIONS.find((permission) => permission.key === key)?.name, name);
  }
});

test("message list, item mutations, overview and search are destination-scoped", () => {
  const listApi = read("src/app/api/contact-messages/route.ts");
  const itemApi = read("src/app/api/contact-messages/[id]/route.ts");
  const overviewApi = read("src/app/api/admin/overview/route.ts");
  const searchApi = read("src/app/api/admin/search/route.ts");

  assert.match(listApi, /requireMessageDepartmentAccess\(\)/);
  assert.match(listApi, /department: \{ in: departments \}/);
  assert.match(itemApi, /requirePermission\("messages\.manage"\)/);
  assert.match(itemApi, /contactMessage\.findFirst/);
  assert.match(itemApi, /department: \{ in: departments \}/);
  assert.match(overviewApi, /department: \{ in: messageAccess\.departments \}/);
  assert.match(searchApi, /department: \{ in: messageAccess\.departments \}/);
});

test("permission catalog seeding remains additive when user management loads", () => {
  const usersApi = read("src/app/api/admin/users/route.ts");
  const seeding = read("src/lib/auth/permission-seeding.ts");

  assert.match(usersApi, /seedPermissionCatalog\(transaction\)/);
  assert.match(usersApi, /key: \{ not: "messages\.view" \}/);
  assert.doesNotMatch(seeding, /rolePermission\.(delete|deleteMany)/);
  assert.doesNotMatch(seeding, /userPermission\.(delete|deleteMany|updateMany)/);
});

test("staff labels are presentation-only and meeting date has a specific placeholder", () => {
  assert.equal(formatStaffPosition("معاون"), "معاونت آموزشی");
  assert.equal(formatStaffPosition("مسئول آموزش"), "معاونت آموزشی");
  assert.equal(formatStaffPosition("مسئول اجرایی"), "معاونت اجرایی");
  assert.equal(formatStaffPosition("معاون پرورشی"), "معاونت پرورشی");
  assert.equal(formatStaffPosition("معلم"), "معلم");

  const staffUi = read("src/components/admin/AdminStaff.tsx");
  const groupsUi = read("src/components/admin/AdminScientificGroups.tsx");
  assert.match(staffUi, /value=\{position\}>\{formatStaffPosition\(position\)\}/);
  assert.match(groupsUi, /placeholder="تاریخ جلسه"/);
});
