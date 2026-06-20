export type UserRole =
  | "owner"
  | "admin"
  | "finance"
  | "fiscal_approver"
  | "support"
  | "viewer"
  | "service_account";

export type TenantContext = {
  tenantId: string;
  tenantSlug?: string;
  tenantStatus?: string;
};

export type AuthContext = {
  userId: string;
  roles: UserRole[];
  tenantId: string;
};
