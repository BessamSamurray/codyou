import type { Role } from "@/lib/rbac";

export interface StoreRow {
  id: string;
  owner_id: string;
  name: string | null;
  wilaya: string | null;
  phone: string | null;
  onboarding_completed: boolean | null;
  onboarding_step: number | null;
}

export interface MembershipRow {
  store_id: string;
  role: string;
}

export interface ActiveStore {
  storeId: string | null;
  storeName: string | null;
  storeWilaya: string | null;
  storePhone: string | null;
  userRole: Role | null;
  isOwner: boolean;
  onboardingCompleted: boolean;
  onboardingStep: number;
}

const TEAM_ROLES: readonly Role[] = ["owner", "manager", "agent", "stock_keeper"];

function isRole(value: string): value is Role {
  return (TEAM_ROLES as readonly string[]).includes(value);
}

export function emptyActiveStore(): ActiveStore {
  return {
    storeId: null,
    storeName: null,
    storeWilaya: null,
    storePhone: null,
    userRole: null,
    isOwner: false,
    onboardingCompleted: false,
    onboardingStep: 0,
  };
}

/** Narrows the RefreshStore result, which test doubles may leave undefined. */
export function asActiveStore(value: ActiveStore | void | null | undefined): ActiveStore | null {
  return value && typeof value === "object" ? value : null;
}

function toActiveStore(store: StoreRow, userId: string, role: Role): ActiveStore {
  const isOwner = store.owner_id === userId;
  return {
    storeId: store.id,
    storeName: store.name,
    storeWilaya: store.wilaya,
    storePhone: store.phone,
    userRole: isOwner ? "owner" : role,
    isOwner,
    // Store onboarding belongs to the owner; team members go straight to the dashboard.
    onboardingCompleted: isOwner ? Boolean(store.onboarding_completed) : true,
    onboardingStep: isOwner ? (store.onboarding_step ?? 0) : 0,
  };
}

/**
 * Picks the store the signed-in user works in.
 *
 * Team members (rows in user_roles) are not store owners, so the active store
 * cannot be resolved by stores.owner_id alone. When a user owns a store that is
 * still waiting for onboarding and also holds a team membership, the invitation
 * wins: new invitees get an empty auto-created store from the signup trigger.
 */
export function pickActiveStore(input: {
  userId: string;
  ownedStore: StoreRow | null;
  memberships: MembershipRow[];
  memberStores: StoreRow[];
}): ActiveStore {
  const { userId, ownedStore, memberships, memberStores } = input;
  const storeById = new Map(memberStores.map((store) => [store.id, store]));

  let membership: { store: StoreRow; role: Role } | null = null;
  for (const row of memberships) {
    if (ownedStore && row.store_id === ownedStore.id) continue;
    const store = storeById.get(row.store_id);
    if (!store || !isRole(row.role)) continue;
    membership = { store, role: row.role };
    break;
  }

  if (ownedStore) {
    if (membership && !ownedStore.onboarding_completed) {
      return toActiveStore(membership.store, userId, membership.role);
    }
    return toActiveStore(ownedStore, userId, "owner");
  }

  if (membership) {
    return toActiveStore(membership.store, userId, membership.role);
  }

  return emptyActiveStore();
}
