import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

import type { Prisma } from "../src/generated/prisma/client";
import {
  buildAdminAccountProvisionPayload,
  buildAdminAccountUpdatePayload,
} from "../src/lib/auth/admin-account-payload";
import {
  provisionAdminAccountSchema,
  updateAdminAccountSchema,
} from "../src/lib/auth/admin-account-validation";
import {
  PERMISSIONS,
  ROLE_DEFAULT_PERMISSION_KEYS,
} from "../src/lib/auth/permissions";
import { syncUserPermissionOverrides } from "../src/lib/auth/user-permission-overrides";

const read = (path: string) => readFileSync(path, "utf8");

const commonValues = {
  name: "کاربر آزمایشی",
  email: null,
  role: "SCHOOL_ADMIN",
  isActive: true,
};

test("SCHOOL_ADMIN inherits the complete role permission catalog", () => {
  assert.deepEqual(
    new Set(ROLE_DEFAULT_PERMISSION_KEYS.SCHOOL_ADMIN),
    new Set(PERMISSIONS.map((permission) => permission.key)),
  );

  const creationRoute = read("src/app/api/admin/users/route.ts");
  const postStart = creationRoute.indexOf("export async function POST");
  const postSource = creationRoute.slice(postStart);
  const seedIndex = postSource.indexOf("seedPermissionCatalog(tx)");
  const createIndex = postSource.indexOf("tx.user.create");

  assert.ok(seedIndex >= 0 && seedIndex < createIndex);
  assert.match(postSource, /ROLE_DEFAULT_PERMISSION_KEYS\[data\.role\]/);
  assert.doesNotMatch(postSource, /userPermission\.(create|upsert|delete)/);
});

test("POST and PATCH account payloads have separate contracts", () => {
  const provisionPayload = buildAdminAccountProvisionPayload({
    ...commonValues,
    nationalId: "1234567891",
    staffId: "staff-id",
    temporaryPassword: "temporary-password",
  });
  const updatePayload = buildAdminAccountUpdatePayload({
    ...commonValues,
    permissions: [
      { key: "users.view", allowed: true },
      { key: "users.edit", allowed: false },
      { key: "users.create", allowed: null },
    ],
  });

  assert.equal("nationalId" in provisionPayload, true);
  assert.equal("staffId" in provisionPayload, true);
  assert.equal("nationalId" in updatePayload, false);
  assert.equal("staffId" in updatePayload, false);
  assert.equal(provisionAdminAccountSchema.safeParse(provisionPayload).success, true);
  assert.equal(updateAdminAccountSchema.safeParse(updatePayload).success, true);
});

test("PATCH validation rejects fields outside its strict contract", () => {
  const invalid = updateAdminAccountSchema.safeParse({
    ...buildAdminAccountUpdatePayload(commonValues),
    nationalId: "1234567891",
  });

  assert.equal(invalid.success, false);
  if (!invalid.success) {
    assert.equal(invalid.error.issues[0]?.code, "unrecognized_keys");
  }
});

test("positive, negative, and inherited permission overrides are persisted correctly", async () => {
  const upserts: unknown[] = [];
  const deletes: unknown[] = [];
  const tx = {
    permission: {
      findMany: async () => [
        { id: "permission-allow", key: "users.view" },
        { id: "permission-deny", key: "users.edit" },
        { id: "permission-inherit", key: "users.create" },
      ],
    },
    userPermission: {
      upsert: async (args: unknown) => {
        upserts.push(args);
        return {};
      },
      deleteMany: async (args: unknown) => {
        deletes.push(args);
        return { count: 1 };
      },
    },
  } as unknown as Prisma.TransactionClient;

  await syncUserPermissionOverrides(tx, "target-user", [
    { key: "users.view", allowed: true },
    { key: "users.edit", allowed: false },
    { key: "users.create", allowed: null },
  ]);

  assert.equal(upserts.length, 2);
  assert.deepEqual(
    upserts.map((value) => (value as { update: { allowed: boolean } }).update.allowed),
    [true, false],
  );
  assert.deepEqual(deletes, [
    { where: { userId: "target-user", permissionId: "permission-inherit" } },
  ]);
});

test("unknown permission keys are rejected before override writes", async () => {
  let writes = 0;
  const tx = {
    permission: { findMany: async () => [] },
    userPermission: {
      upsert: async () => { writes += 1; },
      deleteMany: async () => { writes += 1; },
    },
  } as unknown as Prisma.TransactionClient;

  await assert.rejects(
    syncUserPermissionOverrides(tx, "target-user", [
      { key: "unknown.permission", allowed: true },
    ]),
    /INVALID_PERMISSION/,
  );
  assert.equal(writes, 0);
});

test("permission-only PATCH does not change sessions or Staff connections", () => {
  const route = read("src/app/api/admin/users/[id]/route.ts");

  assert.match(route, /const staffConnectionChanged =/);
  assert.match(route, /isActive !== target\.isActive \|\| staffConnectionChanged/);
  assert.match(route, /if \(staffConnectionChanged && staffId !== undefined\)/);
});

test("permission management remains protected and validation errors are user-safe", () => {
  const route = read("src/app/api/admin/users/[id]/route.ts");

  assert.match(route, /hasPermission\(session\.user\.id, "users\.manage_permissions"\)/);
  assert.match(route, /اطلاعات ارسالی شامل فیلد نامعتبر است/);
  assert.doesNotMatch(route, /stack|parsed\.error\.issues/);
});

test("a single global Toaster exposes success and error notifications", () => {
  const layout = read("src/app/layout.tsx");
  const users = read("src/components/admin/AdminUsers.tsx");

  assert.equal((layout.match(/<Toaster\b/g) ?? []).length, 1);
  assert.match(users, /toast\.success/);
  assert.match(users, /toast\.error/);
});
