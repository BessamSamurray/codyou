export type Role = "owner" | "manager" | "agent" | "stock_keeper";

export type Permission =
  | "store.settings"
  | "store.team"
  | "store.billing"
  | "orders.create"
  | "orders.confirm"
  | "orders.edit"
  | "orders.delete"
  | "products.create"
  | "products.edit"
  | "products.delete"
  | "inventory.view"
  | "inventory.adjust"
  | "shipments.create"
  | "shipments.edit"
  | "integrations.manage"
  | "analytics.view"
  | "reports.view";

export const ROLE_LABELS: Record<Role, string> = {
  owner: "Owner",
  manager: "Manager",
  agent: "Agent",
  stock_keeper: "Stock Keeper",
};

export const ROLE_HIERARCHY: Record<Role, number> = {
  owner: 4,
  manager: 3,
  agent: 2,
  stock_keeper: 1,
};

export const ROLE_PERMISSIONS: Record<Role, Permission[]> = {
  owner: [
    "store.settings",
    "store.team",
    "store.billing",
    "orders.create",
    "orders.confirm",
    "orders.edit",
    "orders.delete",
    "products.create",
    "products.edit",
    "products.delete",
    "inventory.view",
    "inventory.adjust",
    "shipments.create",
    "shipments.edit",
    "integrations.manage",
    "analytics.view",
    "reports.view",
  ],
  manager: [
    "store.settings",
    "store.team",
    "store.billing",
    "orders.create",
    "orders.confirm",
    "orders.edit",
    "orders.delete",
    "products.create",
    "products.edit",
    "products.delete",
    "inventory.view",
    "inventory.adjust",
    "shipments.create",
    "shipments.edit",
    "integrations.manage",
    "analytics.view",
    "reports.view",
  ],
  agent: ["orders.create", "orders.confirm", "orders.edit", "analytics.view"],
  stock_keeper: [
    "products.create",
    "products.edit",
    "inventory.view",
    "inventory.adjust",
    "shipments.create",
    "shipments.edit",
  ],
};

export function hasPermission(role: Role | undefined | null, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function hasAnyPermission(
  role: Role | undefined | null,
  permissions: Permission[],
): boolean {
  if (!role) return false;
  const rolePermissions = ROLE_PERMISSIONS[role] ?? [];
  return permissions.some((p) => rolePermissions.includes(p));
}

export function hasAllPermissions(
  role: Role | undefined | null,
  permissions: Permission[],
): boolean {
  if (!role) return false;
  const rolePermissions = ROLE_PERMISSIONS[role] ?? [];
  return permissions.every((p) => rolePermissions.includes(p));
}

export function roleLevel(role: Role | undefined | null): number {
  if (!role) return 0;
  return ROLE_HIERARCHY[role] ?? 0;
}

export function canManageRole(actorRole: Role | undefined | null, targetRole: Role): boolean {
  if (!actorRole) return false;
  if (actorRole === "owner") return true;
  return roleLevel(actorRole) > roleLevel(targetRole);
}

export function canManageTeam(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "store.team");
}

export function canManageSettings(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "store.settings");
}

export function canManageBilling(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "store.billing");
}

export function canManageIntegrations(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "integrations.manage");
}

export function canCreateOrders(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "orders.create");
}

export function canConfirmOrders(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "orders.confirm");
}

export function canEditOrders(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "orders.edit");
}

export function canDeleteOrders(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "orders.delete");
}

export function canCreateProducts(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "products.create");
}

export function canEditProducts(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "products.edit");
}

export function canDeleteProducts(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "products.delete");
}

export function canAdjustInventory(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "inventory.adjust");
}

export function canCreateShipments(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "shipments.create");
}

export function canEditShipments(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "shipments.edit");
}

export function canViewAnalytics(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "analytics.view");
}

export function canViewReports(actorRole: Role | undefined | null): boolean {
  return hasPermission(actorRole, "reports.view");
}
