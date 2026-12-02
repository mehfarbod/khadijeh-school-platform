import { getCurrentSession, hasPermission } from "@/lib/auth/authorization";
import { prisma } from "@/lib/prisma";

export async function getScientificGroupAccess() {
  const session = await getCurrentSession();
  if (!session?.user.id) throw new Error("UNAUTHORIZED");

  const canManage = await hasPermission(session.user.id, "programs.manage");
  const staff = await prisma.staff.findUnique({
    where: { userId: session.user.id },
    select: { id: true, isActive: true },
  });

  return {
    session,
    canManage,
    staffId: staff?.isActive ? staff.id : null,
  };
}

export async function assertCanSubmitScientificGroupMinute(groupId: string) {
  const access = await getScientificGroupAccess();
  if (access.canManage) return access;
  if (!access.staffId) throw new Error("FORBIDDEN");

  const membership = await prisma.scientificGroup.findFirst({
    where: {
      id: groupId,
      OR: [
        { leaderStaffId: access.staffId },
        { members: { some: { staffId: access.staffId } } },
      ],
    },
    select: { id: true },
  });
  if (!membership) throw new Error("FORBIDDEN");
  return access;
}
