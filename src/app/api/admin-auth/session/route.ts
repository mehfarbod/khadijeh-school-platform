import { NextResponse } from "next/server";

import { getAuthenticatedAdmin } from "@/lib/auth/admin-session";
import { getEffectivePermissionKeys } from "@/lib/auth/authorization";

export async function GET() {
  const admin = await getAuthenticatedAdmin();
  if (!admin) {
    return NextResponse.json({ authenticated: false }, { status: 401 });
  }

  const permissions = admin.mustChangePassword
    ? []
    : await getEffectivePermissionKeys(admin.id);

  return NextResponse.json({
    authenticated: true,
    mustChangePassword: admin.mustChangePassword,
    user: {
      id: admin.id,
      name: admin.name,
      email: admin.email,
      role: admin.role,
      permissions,
    },
  });
}
