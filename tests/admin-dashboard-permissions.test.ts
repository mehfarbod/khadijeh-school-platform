import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import { canAccessAdminNavigation } from "../src/lib/admin-navigation";
import { resolveEffectivePermissionKeys } from "../src/lib/auth/authorization";
import { ROLE_DEFAULT_PERMISSION_KEYS } from "../src/lib/auth/permissions";

const read = (path: string) => readFileSync(path, "utf8");

test("messages dashboard links follow the effective destination permissions", () => {
  const inherited = ROLE_DEFAULT_PERMISSION_KEYS.SCHOOL_ADMIN;
  const allowed = resolveEffectivePermissionKeys(inherited, []);
  const denied = resolveEffectivePermissionKeys(inherited, [
    { key: "messages.management.view", allowed: false },
    { key: "messages.deputy.view", allowed: false },
    { key: "messages.education.view", allowed: false },
  ]);

  assert.equal(canAccessAdminNavigation("/admin/messages", "SCHOOL_ADMIN", allowed), true);
  assert.equal(canAccessAdminNavigation("/admin/messages", "SCHOOL_ADMIN", denied), false);
});

test("all dashboard cards and shortcuts use the shared navigation access helper", () => {
  const overview = read("src/components/admin/AdminOverview.tsx");

  assert.match(overview, /statCards:[\s\S]*?\.filter\(\(card\) => canAccess\(card\.href\)\)/);
  assert.match(overview, /quickActions\.filter\(\(action\) =>[\s\S]*?canAccess\(action\.href\)/);
  assert.match(overview, /const canViewMessages = canAccess\("\/admin\/messages"\)/);
  assert.match(overview, /canViewMessages && <AttentionItem/);
  assert.match(overview, /canViewNews && <DashboardLink/);
  assert.match(overview, /canViewEvents && <DashboardLink/);
  assert.match(overview, /canViewAnnouncements && <DashboardLink/);
});

test("message statistics are not queried without effective access", () => {
  const layout = read("src/components/admin/AdminLayout.tsx");
  const overviewApi = read("src/app/api/admin/overview/route.ts");

  assert.match(layout, /if \(!canViewDashboard \|\| !canViewMessages\) return;/);
  assert.match(
    overviewApi,
    /canAccess\("\/admin\/messages"\) \? prisma\.contactMessage\.count/,
  );
});

test("direct message-page access is denied before fetching message data", () => {
  const messages = read("src/components/admin/AdminMessages.tsx");

  assert.match(messages, /if \(!canViewMessages\) return;/);
  assert.match(messages, /if \(isLoading \|\| !canViewMessages\) return;/);
  assert.match(messages, /if \(!isLoading && !canViewMessages\)/);
  assert.match(messages, /شما مجوز مشاهده پیام‌های دریافتی را ندارید/);
});

test("message API retains server-side destination enforcement and returns 403", () => {
  const api = read("src/app/api/contact-messages/route.ts");

  assert.match(api, /requireMessageDepartmentAccess\(\)/);
  assert.match(api, /error\.message === "FORBIDDEN"/);
  assert.match(api, /status: 403/);
});

test("non-message dashboard routes respect their own effective permissions", () => {
  const permissions = resolveEffectivePermissionKeys(
    ROLE_DEFAULT_PERMISSION_KEYS.SCHOOL_ADMIN,
    [
      { key: "staff.view", allowed: false },
      { key: "events.view", allowed: false },
    ],
  );

  assert.equal(canAccessAdminNavigation("/admin/students", "SCHOOL_ADMIN", permissions), true);
  assert.equal(canAccessAdminNavigation("/admin/staff", "SCHOOL_ADMIN", permissions), false);
  assert.equal(canAccessAdminNavigation("/admin/news", "SCHOOL_ADMIN", permissions), true);
  assert.equal(canAccessAdminNavigation("/admin/events", "SCHOOL_ADMIN", permissions), false);
});
