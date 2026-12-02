export type AdminPermissionSelection = {
  key: string;
  allowed: boolean | null;
};

type CommonAdminAccountPayload = {
  name: string;
  email: string | null;
  role: string;
  isActive: boolean;
};

export function buildAdminAccountProvisionPayload(
  values: CommonAdminAccountPayload & {
    nationalId: string;
    staffId: string;
    temporaryPassword: string;
  },
) {
  return { ...values };
}

export function buildAdminAccountUpdatePayload(
  values: CommonAdminAccountPayload & {
    permissions?: AdminPermissionSelection[];
  },
) {
  return { ...values };
}
