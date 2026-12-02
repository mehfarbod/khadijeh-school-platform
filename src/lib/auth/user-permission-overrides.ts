import type { Prisma } from "@/generated/prisma/client";

export type UserPermissionOverrideInput = {
  key: string;
  allowed: boolean | null;
};

export async function syncUserPermissionOverrides(
  tx: Prisma.TransactionClient,
  userId: string,
  permissionItems: readonly UserPermissionOverrideInput[],
) {
  const keys = Array.from(new Set(permissionItems.map((item) => item.key)));
  const permissions = await tx.permission.findMany({
    where: { key: { in: keys } },
    select: { id: true, key: true },
  });

  if (permissions.length !== keys.length) {
    throw new Error("INVALID_PERMISSION");
  }

  const permissionIds = new Map(
    permissions.map((permission) => [permission.key, permission.id]),
  );

  for (const item of permissionItems) {
    const permissionId = permissionIds.get(item.key);
    if (!permissionId) throw new Error("INVALID_PERMISSION");

    if (item.allowed === null) {
      await tx.userPermission.deleteMany({
        where: { userId, permissionId },
      });
      continue;
    }

    await tx.userPermission.upsert({
      where: {
        userId_permissionId: { userId, permissionId },
      },
      update: { allowed: item.allowed },
      create: { userId, permissionId, allowed: item.allowed },
    });
  }
}
