import { getEffectivePermissionKeys, requireRole } from "@/lib/auth/authorization";

export const MESSAGE_DEPARTMENT_PERMISSION_KEYS = {
  management: "messages.management.view",
  deputy: "messages.deputy.view",
  education: "messages.education.view",
} as const;

export type MessageDepartment = keyof typeof MESSAGE_DEPARTMENT_PERMISSION_KEYS;

export const MESSAGE_DEPARTMENTS = Object.keys(
  MESSAGE_DEPARTMENT_PERMISSION_KEYS,
) as MessageDepartment[];

export function resolveMessageDepartmentAccess(
  effectivePermissions: readonly string[],
  role?: string,
) {
  const unrestricted = role === "SUPER_ADMIN";
  const permissionSet = new Set(effectivePermissions);
  const departments = unrestricted
    ? [...MESSAGE_DEPARTMENTS]
    : MESSAGE_DEPARTMENTS.filter((department) =>
        permissionSet.has(MESSAGE_DEPARTMENT_PERMISSION_KEYS[department]),
      );

  return { departments, unrestricted };
}

export async function requireMessageDepartmentAccess() {
  const session = await requireRole([
    "SUPER_ADMIN",
    "SCHOOL_ADMIN",
    "CONTENT_MANAGER",
    "TEACHER",
    "STAFF",
  ]);
  const effectivePermissions = await getEffectivePermissionKeys(session.user.id);
  const access = resolveMessageDepartmentAccess(
    effectivePermissions,
    session.user.role,
  );

  if (!access.unrestricted && access.departments.length === 0) {
    throw new Error("FORBIDDEN");
  }

  return { ...access, session };
}
